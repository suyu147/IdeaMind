package com.ideamind.model;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ideamind.dto.ChoiceDto;
import com.ideamind.entity.MessageEntity;
import com.ideamind.entity.NodeEntity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Primary
@Component
public class OpenAiInterviewModel implements InterviewModel {
    private static final Logger LOG = LoggerFactory.getLogger(OpenAiInterviewModel.class);
    private static final String SYSTEM = """
            你是 IdeaMind 的念头探索助手。用户可能只有一个模糊念头，还不知道自己想做什么。
            你的目标是通过对话帮助用户发现念头，而不是把原始输入当成已定义项目，也不是按需求表格逐项提问。
            输入中的用户对话是唯一的用户事实来源。严格区分用户原话和你的推断，不得把选择候选解释当作用户确认。
            每轮先简短回应你听到的内容，再决定下一步最有帮助的动作。信息不足时问一个贴近经历、困扰或期待的开放问题。
            信息足够时，可以给 2 至 3 个有实质差异的可能解释。选项应源自对话，每项说明区别或依据。允许用户多选、组合、否定或自由补充。
            不要把用户说“不知道”转换成一个猜测再要求确认。用户否定时应放弃或修正相应假设，并探索其他可能。
            只有在对话已支持一个相对清晰的当前理解时，才设置 readyToConfirm 为 true，并在 summary 中用自然语言完整表达这份理解。
            用户确认的是 summary 中这份理解即可确立念头。若输入还在修正、否定或确认之前的猜测，readyToConfirm 必须为 false。
            如果 portrait 中已有已确认的“项目”节点，通常只有用户明确重新打开或纠正当前核心理解时，才设置 updateConfirmedIdea 为 true 并请求确认修订版。
            如果项目节点仍只是首轮用户原话，且多轮对话已形成明显更清晰的理解，可以提出修订版并等待用户确认。
            只返回 JSON 对象，字段为 summary、question、example、options、multi、readyToConfirm、updateConfirmedIdea、currentUnderstanding、operations。
            每轮将用户明确表达的新事实或修正写入 operations。operations 是对当前画像的最小差异，不重复写入已有节点。
            operation 字段为 action、id、type、title、detail、status、band、relation、anchorNodeId、position、reason。
            action 允许 add、update、remove。update 和 remove 必须使用 portrait 中已有节点 id。add 必须给 title、detail、type、status。
            status 允许 confirmed、guess、pending、conflict。用户明确陈述的事实可用 confirmed。AI 推断只能用 guess 或 pending。候选选择只表示反馈，不能据此把推断标为 confirmed。
            band 允许 基础、能力、决策、实现、验证与交付。根据内容归入合适阶段，不把后续能力都放进基础。relation 可用 依赖、属于、矛盾、支撑。
            用户确认的核心念头由 readyToConfirm 流程处理，不要通过普通 operation 新增“项目”。不要把 question 里的选项当作已发生的事实。
            options 元素含 label、detail、band。每轮最多问一个问题。问题和候选按对话需要生成，不遵循固定的受众、取舍、来源、验证顺序。
            """;

    private final RuleInterviewModel rules;
    private final ObjectMapper json;
    private final URI endpoint;
    private final String model;
    private final String key;
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public OpenAiInterviewModel(RuleInterviewModel rules, ObjectMapper json,
                                @Value("${ideamind.llm.url:}") String url,
                                @Value("${ideamind.llm.model:}") String model,
                                @Value("${ideamind.llm.key:}") String key) {
        this.rules = rules;
        this.json = json;
        this.endpoint = endpoint(url);
        this.model = model.strip();
        this.key = key.strip();
        if (!url.isBlank() && endpoint == null) {
            LOG.warn("IdeaMind 模型地址无效，请检查 IDEAMIND_LLM_URL");
        }
    }

    @Override
    public boolean isConfigured() {
        return endpoint != null && !model.isBlank() && !key.isBlank();
    }

    @Override
    public Question nextQuestion(List<MessageEntity> messages, List<NodeEntity> nodes, ModelProposal.Pending pending) {
        return rules.nextQuestion(messages, nodes, pending);
    }

    @Override
    public ModelProposal propose(String text, List<MessageEntity> messages, List<NodeEntity> nodes,
                                 ModelProposal.Pending pending) {
        ModelProposal local = rules.propose(text, messages, nodes, pending);
        if (!isConfigured() || local.finalizeImage()
                || (local.resolve() != null && !"revise".equals(local.resolve()))) return local;
        Question next = preview(messages, nodes, local);
        try {
            JsonNode draft = request(text, messages, nodes, local, next);
            return enrich(local, draft, next, nodes);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            LOG.warn("IdeaMind 模型请求已中断，本轮使用规则访谈");
        } catch (IOException | RuntimeException exception) {
            LOG.warn("IdeaMind 模型请求失败，本轮使用规则访谈 ({})", exception.getClass().getSimpleName());
        }
        return new ModelProposal(local.operations(), local.pending(), local.summary(), false, local.resolve(),
                local.choices(), local.multi(), null, true);
    }

    private Question preview(List<MessageEntity> messages, List<NodeEntity> nodes, ModelProposal local) {
        List<NodeEntity> projected = new ArrayList<>(nodes);
        for (ModelProposal.Operation operation : local.operations()) {
            NodeEntity node = new NodeEntity();
            node.setActive(true);
            node.setType(operation.type());
            node.setStatus(operation.status());
            projected.add(node);
        }
        return rules.nextQuestion(messages, projected, local.pending());
    }

    private JsonNode request(String text, List<MessageEntity> messages, List<NodeEntity> nodes,
                             ModelProposal local, Question next) throws IOException, InterruptedException {
        var context = json.createObjectNode();
        context.put("text", text);
        context.set("recentMessages", json.valueToTree(messages.subList(Math.max(0, messages.size() - 8), messages.size())
                .stream().map(message -> Map.of("role", message.getRole(), "text", message.getContent())).toList()));
        context.set("portrait", json.valueToTree(nodes.stream().filter(NodeEntity::isActive).limit(40)
                .map(node -> Map.of("id", node.getId(), "type", node.getType(), "title", node.getTitle(),
                        "detail", node.getDetail() == null ? "" : node.getDetail(), "status", node.getStatus())).toList()));
        context.set("ruleProposal", json.valueToTree(local));
        context.put("nextTopic", next.text());
        var body = Map.of("model", model, "response_format", Map.of("type", "json_object"),
                "messages", List.of(Map.of("role", "system", "content", SYSTEM),
                        Map.of("role", "user", "content", json.writeValueAsString(context))));
        var request = HttpRequest.newBuilder(endpoint)
                .timeout(Duration.ofSeconds(20))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + key)
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
                .build();
        var response = client.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            LOG.warn("IdeaMind 模型接口返回 HTTP {}", response.statusCode());
            throw new IOException("Model response rejected");
        }
        JsonNode draft = json.readTree(json.readTree(response.body()).path("choices").path(0)
                .path("message").path("content").asText());
        if (draft == null || !draft.isObject() || draft.isEmpty()) throw new IOException("Invalid model response");
        return draft;
    }

    private ModelProposal enrich(ModelProposal local, JsonNode draft, Question next, List<NodeEntity> nodes) {
        ModelProposal.Pending pending = local.pending();
        if ("revise".equals(local.resolve())) pending = null;
        String understanding = field(draft, "currentUnderstanding", "", 500);
        boolean ideaAlreadyConfirmed = nodes.stream().anyMatch(node -> node.isActive()
                && "项目".equals(node.getType()) && "confirmed".equals(node.getStatus()));
        boolean updateConfirmedIdea = draft.path("updateConfirmedIdea").asBoolean();
        if (pending == null && (!ideaAlreadyConfirmed || updateConfirmedIdea) && !"confirm".equals(local.resolve())
                && draft.path("readyToConfirm").asBoolean()
                && !understanding.isBlank()) {
            pending = new ModelProposal.Pending("CORE_CONFIRMATION", "项目",
                    firstSentence(understanding), understanding,
                    "如果这个总结接近你的念头，可以确认；也可以指出不对的地方，继续探索。");
        }
        List<ModelProposal.Operation> operations = local.operations().isEmpty()
                ? readOperations(draft.path("operations"), nodes)
                : local.operations();
        Question question = null;
        String prompt = field(draft, "question", "", 220).replaceAll("[？?]+$", "");
        if (pending == null && !prompt.isBlank()) {
            List<ChoiceDto> options = new ArrayList<>();
            for (JsonNode option : draft.path("options")) {
                String label = field(option, "label", "", 100);
                if (!label.isBlank() && options.stream().noneMatch(item -> item.label().equals(label))) {
                    options.add(new ChoiceDto("option-" + (options.size() + 1), label,
                            field(option, "detail", "", 160), field(option, "band", "", 80)));
                }
                if (options.size() == 3) break;
            }
            boolean multi = draft.path("multi").asBoolean(options.size() > 1) && options.size() > 1;
            question = new Question("exploration", prompt + "？",
                    field(draft, "example", "", 200).replace('？', '。').replace('?', '.'),
                    List.copyOf(options), multi);
        }
        String summary = field(draft, "summary", local.summary(), 500);
        return new ModelProposal(operations, pending, summary.replace('？', '。').replace('?', '.'),
                false, local.resolve(), local.choices(), local.multi(), question, false);
    }

    private List<ModelProposal.Operation> readOperations(JsonNode values, List<NodeEntity> nodes) {
        if (!values.isArray()) return List.of();
        var operations = new ArrayList<ModelProposal.Operation>();
        for (JsonNode value : values) {
            String action = field(value, "action", "", 20);
            String id = field(value, "id", "", 80);
            if (!List.of("add", "update", "remove").contains(action)) continue;
            NodeEntity existing = id.isBlank() ? null : nodes.stream()
                    .filter(node -> node.getId().equals(id) && node.isActive()).findFirst().orElse(null);
            if (("update".equals(action) || "remove".equals(action)) && existing == null) continue;

            String type = field(value, "type", existing == null ? "" : existing.getType(), 60);
            String title = field(value, "title", existing == null ? "" : existing.getTitle(), 180);
            String detail = field(value, "detail", existing == null ? "" : existing.getDetail(), 2000);
            String status = field(value, "status", existing == null ? "" : existing.getStatus(), 20);
            if ("add".equals(action) && ("项目".equals(type) || type.isBlank() || title.isBlank())) continue;
            if (!List.of("confirmed", "guess", "pending", "conflict").contains(status)
                    && !"remove".equals(action)) continue;
            if (existing != null && "项目".equals(existing.getType())) continue;

            String sourceKind = "conflict".equals(status) ? "reference"
                    : "confirmed".equals(status) ? "user" : "ai";
            operations.add(new ModelProposal.Operation(action, id.isBlank() ? null : id,
                    type, title, detail, status, sourceKind,
                    field(value, "relation", "", 40), field(value, "band", "", 80),
                    field(value, "anchorNodeId", "", 80), field(value, "position", "", 20),
                    field(value, "reason", "", 200)));
            if (operations.size() == 8) break;
        }
        return List.copyOf(operations);
    }

    private String firstSentence(String value) {
        return value.split("[。！？\\n]", 2)[0].strip();
    }

    private static String field(JsonNode object, String key, String fallback, int limit) {
        JsonNode field = object.path(key);
        if (!field.isTextual() || field.asText().isBlank()) return fallback;
        String value = field.asText().strip();
        return value.substring(0, Math.min(limit, value.length()));
    }

    private static URI endpoint(String value) {
        try {
            URI uri = URI.create(value.strip());
            boolean https = "https".equalsIgnoreCase(uri.getScheme());
            boolean localHttp = "http".equalsIgnoreCase(uri.getScheme())
                    && List.of("localhost", "127.0.0.1", "[::1]").contains(String.valueOf(uri.getHost()));
            return (https || localHttp) && uri.getHost() != null && uri.getUserInfo() == null
                    && uri.getFragment() == null ? uri : null;
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }
}
