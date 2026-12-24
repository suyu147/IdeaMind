package com.ideamind.model;

import com.ideamind.dto.ChoiceDto;
import com.ideamind.entity.MessageEntity;
import com.ideamind.entity.NodeEntity;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class RuleInterviewModel implements InterviewModel {
    @Override
    public ModelProposal propose(String text, List<MessageEntity> messages, List<NodeEntity> nodes,
                                 ModelProposal.Pending pending) {
        String clean = clean(text);
        if (pending != null) {
            return resolvePending(clean, pending);
        }
        if (containsReferenceConflict(clean)) {
            return new ModelProposal(
                    List.of(new ModelProposal.Operation(
                            "add", "冲突", "用户说法与参考资料的差异", clean,
                            "conflict", "reference", "矛盾")),
                    new ModelProposal.Pending("CONFLICT", "冲突",
                            "用户说法与参考资料的差异", clean,
                            "这两种说法发生了冲突，你希望画像采用哪一种？"),
                    "我把用户说法和参考资料的差异单独列出来，请你判断哪一条适用于这个想法。",
                    false, null, List.of(), false
            );
        }
        return new ModelProposal(List.of(), null,
                "我先把这段原话留在对话里，不把它当成已经确定的目标。",
                false, null, List.of(), false);
    }

    @Override
    public Question nextQuestion(List<MessageEntity> messages, List<NodeEntity> nodes,
                                ModelProposal.Pending pending) {
        if (pending != null) {
            if ("CORE_CONFIRMATION".equals(pending.kind())) {
                return new Question("scenario",
                        "这份总结接近你的念头吗？",
                        "可以确认，也可以说哪里不对或继续补充。",
                        List.of(
                                new ChoiceDto("confirm", "是的，这表达的就是我的想法", ""),
                                new ChoiceDto("adjust", "不完全是，我来补充", "")
                        ), false);
            }
            if ("CONFLICT".equals(pending.kind())) {
                return new Question("conflict",
                        "这两种说法发生了冲突，你希望画像采用哪一种？",
                        "可以按你的实际经验，也可以按参考资料，或者保留为两个不同条件下的结论。",
                        List.of(
                                new ChoiceDto("user", "按我的实际说法", ""),
                                new ChoiceDto("reference", "按参考资料", ""),
                                new ChoiceDto("both", "保留两种情况，之后再区分", "")
                        ), false);
            }
            return new Question("merge",
                    "我发现这条信息和画像里的内容很接近，先怎么处理？",
                    "合并会保留两处对话来源，保留两条则让它们分别表达不同角度。",
                    List.of(
                            new ChoiceDto("merge", "合并，并保留两处来源", ""),
                            new ChoiceDto("keep", "先保留为两条", ""),
                            new ChoiceDto("edit", "我来说明区别", "")
                    ), false);
        }
        return new Question("exploration",
                "你可以继续说说这个念头和什么经历、困扰或期待有关。也可以告诉我刚才的理解哪里不对。",
                "规则访谈模式会保留你的原话，但无法可靠推断出多个不同方向。",
                List.of(), false);
    }

    private ModelProposal resolvePending(String text, ModelProposal.Pending pending) {
        if ("CORE_CONFIRMATION".equals(pending.kind())) {
            if (isConfirm(text)) {
                return new ModelProposal(List.of(), null,
                        "已确认「" + pending.title() + "」，我把它正式加入画像。",
                        false, "confirm", List.of(), false);
            }
            return new ModelProposal(List.of(), null,
                    "我把这次补充作为修正线索，之前那种说法还没有确认。",
                    false, "revise", List.of(), false);
        }
        if ("CONFLICT".equals(pending.kind())) {
            if (text.contains("参考") || text.contains("资料") || text.contains("文档")) {
                return new ModelProposal(List.of(), null,
                        "我会按参考资料保留这条内容，并把你的原说法留在来源记录里。",
                        false, "reference", List.of(), false);
            }
            if (text.contains("我的") || text.contains("用户") || text.contains("实际")) {
                return new ModelProposal(List.of(), null,
                        "我会按你的实际说法保留这条内容，并把资料差异留在来源记录里。",
                        false, "user", List.of(), false);
            }
            return new ModelProposal(List.of(), null,
                    "我先保留两种情况，后面需要用不同条件区分它们。",
                    false, "both", List.of(), false);
        }
        String decision = text.contains("保留") || text.contains("两条") ? "keep" : "merge";
        return new ModelProposal(List.of(), null,
                "merge".equals(decision)
                        ? "我会合并这两条内容，并保留它们各自的对话来源。"
                        : "我会先保留两条内容，让它们分别表达不同角度。",
                false, decision, List.of(), false);
    }

    private boolean containsReferenceConflict(String text) {
        return text.matches(".*(参考资料|参考文档|文档显示|资料显示|冲突|矛盾).*");
    }

    private String clean(String text) {
        return text == null ? "" : text.trim().replaceAll("\\s+", " ");
    }

    private boolean isConfirm(String text) {
        return text.matches("^(是的?[，, ]?这表达的就是我的想法|是的?[。！!]?|对|没错|正确|确认|可以|同意|就是|这表达的就是我的想法|这就是我的想法)[。！!]?$");
    }


}
