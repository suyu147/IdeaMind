package com.ideamind.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ideamind.common.ApiException;
import com.ideamind.dto.*;
import com.ideamind.entity.*;
import com.ideamind.mapper.*;
import com.ideamind.model.InterviewModel;
import com.ideamind.model.ModelProposal;
import com.ideamind.model.Question;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class WorkspaceService {
    private static final List<String> BANDS = List.of("基础", "能力", "决策", "实现", "验证与交付");

    private final WorkspaceMapper workspaceMapper;
    private final MessageMapper messageMapper;
    private final NodeMapper nodeMapper;
    private final EdgeMapper edgeMapper;
    private final ChainItemMapper chainMapper;
    private final ProposalMapper proposalMapper;
    private final SourceMapper sourceMapper;
    private final ImageVersionMapper versionMapper;
    private final InterviewModel interviewModel;
    private final ObjectMapper objectMapper;

    public WorkspaceService(
            WorkspaceMapper workspaceMapper,
            MessageMapper messageMapper,
            NodeMapper nodeMapper,
            EdgeMapper edgeMapper,
            ChainItemMapper chainMapper,
            ProposalMapper proposalMapper,
            SourceMapper sourceMapper,
            ImageVersionMapper versionMapper,
            InterviewModel interviewModel,
            ObjectMapper objectMapper
    ) {
        this.workspaceMapper = workspaceMapper;
        this.messageMapper = messageMapper;
        this.nodeMapper = nodeMapper;
        this.edgeMapper = edgeMapper;
        this.chainMapper = chainMapper;
        this.proposalMapper = proposalMapper;
        this.sourceMapper = sourceMapper;
        this.versionMapper = versionMapper;
        this.interviewModel = interviewModel;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public WorkspaceView createWorkspace() {
        String id = UUID.randomUUID().toString();
        WorkspaceEntity workspace = new WorkspaceEntity();
        workspace.setId(id);
        workspace.setTitle("未命名创意");
        workspace.setAutomationReady(false);
        workspaceMapper.insert(workspace);

        MessageEntity greeting = message(id, 1, "assistant",
                "从一个模糊念头开始就好。你现在想到的是什么？不必先知道它要解决什么，我会和你一起慢慢弄清楚。",
                List.of(), false);
        messageMapper.insert(greeting);
        return view(id);
    }

    @Transactional
    public WorkspaceView createWorkspace(CreateWorkspaceRequest request) {
        WorkspaceView created = createWorkspace();
        if (request.title() != null && !normalize(request.title()).isBlank()) {
            renameWorkspace(created.id(), new WorkspaceRenameRequest(request.title()));
        }
        if (request.firstThought() == null || normalize(request.firstThought()).isBlank()) {
            return getWorkspace(created.id());
        }
        return processTurn(created.id(), new TurnRequest(request.firstThought(), List.of(), null));
    }

    @Transactional(readOnly = true)
    public WorkspaceView getWorkspace(String id) {
        requireWorkspace(id);
        return view(id);
    }

    @Transactional(readOnly = true)
    public List<WorkspaceSummaryDto> listWorkspaces() {
        return workspaceMapper.findAll().stream().map(this::workspaceSummary).toList();
    }

    @Transactional(readOnly = true)
    public List<SourceDto> getSources(String workspaceId) {
        requireWorkspace(workspaceId);
        return sourceMapper.findByWorkspace(workspaceId).stream()
                .map(source -> new SourceDto(source.getId(), source.getMessageId(), source.getKind(),
                        source.getLabel(), source.getContent(), source.getUri()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VersionSummaryDto> listVersions(String workspaceId) {
        requireWorkspace(workspaceId);
        return versionMapper.findByWorkspace(workspaceId).stream()
                .map(this::versionSummary)
                .toList();
    }

    @Transactional
    public VersionSummaryDto createVersionSnapshot(String workspaceId) {
        lockWorkspace(workspaceId);
        WorkspaceView snapshot = view(workspaceId);
        ImageVersionEntity latest = versionMapper.findLatest(workspaceId);
        ImageVersionEntity version = new ImageVersionEntity();
        version.setId(UUID.randomUUID().toString());
        version.setWorkspaceId(workspaceId);
        version.setVersionNo(latest == null ? 1 : latest.getVersionNo() + 1);
        version.setStatus("SNAPSHOT");
        version.setSnapshot(writeJson(snapshot));
        version.setConfirmedAt(null);
        versionMapper.insert(version);
        workspaceMapper.touch(workspaceId);
        return versionSummary(version);
    }

    @Transactional
    public WorkspaceSummaryDto renameWorkspace(String workspaceId, WorkspaceRenameRequest request) {
        WorkspaceEntity workspace = lockWorkspace(workspaceId);
        String title = normalize(request == null ? null : request.title());
        if (title.isBlank() || title.length() > 255) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "创意名称无效");
        }
        workspaceMapper.rename(workspaceId, title);
        nodeMapper.findByWorkspace(workspaceId).stream()
                .filter(node -> node.isActive() && "项目".equals(node.getType()))
                .findFirst()
                .ifPresent(root -> {
                    root.setTitle(title);
                    root.setEdited(true);
                    nodeMapper.update(root);
                });
        return workspaceSummary(workspaceMapper.findById(workspaceId));
    }

    @Transactional
    public WorkspaceView processTurn(String workspaceId, TurnRequest request) {
        WorkspaceEntity workspace = lockWorkspace(workspaceId);
        String text = turnText(workspaceId, request);
        if (text.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "text is required");
        }
        if (text.length() > 2000) throw new ApiException(HttpStatus.BAD_REQUEST, "回答最多 2000 字");

        List<MessageEntity> previousMessages = messageMapper.findByWorkspace(workspaceId);
        List<String> selectedLabels = selectedChoiceLabels(previousMessages, request);
        int turnNo = messageMapper.maxTurnNo(workspaceId) + 1;
        MessageEntity userMessage = message(workspaceId, turnNo, "user", text, List.of(), false);
        messageMapper.insert(userMessage);

        List<MessageEntity> messages = messageMapper.findByWorkspace(workspaceId);
        List<NodeEntity> nodes = nodeMapper.findByWorkspace(workspaceId);
        ProposalEntity pendingEntity = proposalMapper.findPending(workspaceId).stream().findFirst().orElse(null);
        ModelProposal.Pending pending = pendingEntity == null ? null : readPending(pendingEntity.getPayload());
        ModelProposal proposal = interviewModel.propose(text, messages, nodes, pending);
        boolean finalized = pending == null && isConfirm(text)
                && "final".equals(interviewModel.nextQuestion(messages, nodes, null).key());
        invalidateConfirmation(workspace);
        List<String> changes = new ArrayList<>();

        if (proposal.resolve() != null && pendingEntity != null) {
            resolvePending(workspaceId, pendingEntity, pending, proposal.resolve(), userMessage.getId(), changes);
        }

        if (proposal.pending() != null && pendingEntity != null
                && "CORE_CONFIRMATION".equals(pendingEntity.getKind())
                && proposal.resolve() == null) {
            updatePending(pendingEntity, proposal.pending());
        } else if (proposal.pending() != null && pendingEntity == null
                && !"CONFLICT".equals(proposal.pending().kind())) {
            createPending(workspaceId, proposal.pending(), null, changes);
        }

        for (ModelProposal.Operation operation : safeOperations(proposal.operations())) {
            applyOperation(workspaceId, userMessage.getId(), operation, proposal, changes);
        }

        if (proposal.pending() != null && "CONFLICT".equals(proposal.pending().kind())) {
            ProposalEntity conflict = proposalMapper.findPending(workspaceId).stream()
                    .filter(item -> "CONFLICT".equals(item.getKind()))
                    .findFirst().orElse(null);
            if (conflict == null) {
                createPending(workspaceId, proposal.pending(), null, changes);
            }
        }

        ProposalEntity activePending = proposalMapper.findPending(workspaceId).stream().findFirst().orElse(null);
        ModelProposal.Pending activePendingPayload = activePending == null ? null : readPending(activePending.getPayload());
        Question question = interviewModel.nextQuestion(
                messageMapper.findByWorkspace(workspaceId),
                nodeMapper.findByWorkspace(workspaceId),
                activePendingPayload
        );
        if ("CORE_CONFIRMATION".equals(pending == null ? "" : pending.kind())
                && "confirm".equals(proposal.resolve())) {
            question = new Question(null, "", "", List.of(), false);
        }
        if (proposal.question() != null && question.key() != null
                && question.key().equals(proposal.question().key()) && activePending == null) {
            question = proposal.question();
        }
        String summary = proposal.summary();
        if (proposal.finalizeImage() && !finalized) summary = "请明确确认整张画像表达了你的想法。";
        if (activePendingPayload != null && !"CONFLICT".equals(activePendingPayload.kind())) {
            if ("CORE_CONFIRMATION".equals(activePendingPayload.kind())) {
                summary = normalize(summary) + "\n\n当前理解：" + activePendingPayload.detail()
                        + "\n\n" + activePendingPayload.scenario();
            } else {
                summary = normalize(summary) + "\n\n" + activePendingPayload.scenario();
            }
            if ("MERGE".equals(activePendingPayload.kind())) {
                question = new Question(question.key(), "", question.example(), question.choices(), question.multi());
            }
        } else if (activePendingPayload != null) {
            summary = normalize(summary) + "\n\n" + activePendingPayload.detail();
        }
        if (proposal.modelFallback()) summary = "本轮模型暂不可用，已使用规则访谈。\n\n" + normalize(summary);
        String assistantText = buildAssistantText(summary, changes, question, finalized);
        MessageEntity assistant = message(workspaceId, turnNo + 1, "assistant", assistantText,
                finalized ? List.of() : question.choices(), !finalized && question.multi());
        messageMapper.insert(assistant);
        syncExplorationNodes(workspaceId, assistant, question, activePendingPayload,
                selectedLabels, text);

        if (finalized) {
            saveVersion(workspaceId);
        }
        workspaceMapper.touch(workspaceId);
        return view(workspaceId);
    }

    @Transactional
    public WorkspaceView editNode(String workspaceId, String nodeId, NodeEditRequest request) {
        WorkspaceEntity workspace = lockWorkspace(workspaceId);
        NodeEntity node = requireNode(workspaceId, nodeId);
        if (request.title() != null) {
            String title = normalize(request.title());
            if (title.isBlank() || title.length() > 255) throw new ApiException(HttpStatus.BAD_REQUEST, "节点名称无效");
            node.setTitle(title);
        }
        if (request.detail() != null) node.setDetail(normalize(request.detail()));
        if (request.status() != null && !request.status().isBlank()) {
            if (!List.of("confirmed", "guess", "pending", "conflict").contains(request.status())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "节点状态无效");
            }
            node.setStatus(request.status());
        }
        ChainItemEntity chain = chainMapper.findByNode(nodeId, workspaceId);
        if (request.active() != null) {
            if (!request.active() && ("项目".equals(node.getType()) || (chain != null && chain.isLocked()))) {
                throw new ApiException(HttpStatus.CONFLICT, "该节点无法移出画像");
            }
            node.setActive(request.active());
        }
        node.setEdited(true);
        nodeMapper.update(node);
        if ("项目".equals(node.getType())) {
            workspace.setTitle(node.getTitle());
            workspaceMapper.update(workspace);
        }

        if (chain != null && !node.isActive()) {
            chainMapper.deleteByNode(nodeId, workspaceId);
        } else if (chain != null) {
            if (!chain.isLocked() && request.band() != null && BANDS.contains(request.band())) chain.setBand(request.band());
            chain.setUserEdited(true);
            if (request.userNote() != null) chain.setUserNote(normalize(request.userNote()));
            chainMapper.update(chain);
        } else if (node.isActive() && !"项目".equals(node.getType())) {
            ChainItemEntity restored = new ChainItemEntity();
            restored.setId(UUID.randomUUID().toString());
            restored.setWorkspaceId(workspaceId);
            restored.setNodeId(nodeId);
            restored.setBand(request.band() != null && BANDS.contains(request.band()) ? request.band() : bandFor(node.getType()));
            restored.setLayer(layerFor(node.getType()));
            restored.setOrderIndex(nextOrderIndex(workspaceId));
            restored.setUserEdited(true);
            restored.setInsertReason("由用户放回画像");
            chainMapper.insert(restored);
        }
        invalidateConfirmation(workspace);
        workspaceMapper.touch(workspaceId);
        return view(workspaceId);
    }

    @Transactional
    public WorkspaceView moveChain(String workspaceId, String nodeId, ChainMoveRequest request) {
        WorkspaceEntity workspace = lockWorkspace(workspaceId);
        ChainItemEntity chain = chainMapper.findByNode(nodeId, workspaceId);
        if (chain == null) throw new ApiException(HttpStatus.NOT_FOUND, "Chain item not found");
        if (request.locked() != null) {
            chain.setLocked(request.locked());
            chainMapper.update(chain);
        } else {
            if (chain.isLocked()) throw new ApiException(HttpStatus.CONFLICT, "Locked chain item");
            String band = request.band() == null ? chain.getBand() : request.band();
            if (!BANDS.contains(band)) throw new ApiException(HttpStatus.BAD_REQUEST, "阶段无效");
            var ordered = new ArrayList<>(chainMapper.findByWorkspace(workspaceId));
            ordered.removeIf(item -> item.getNodeId().equals(nodeId));
            int index = ordered.size();
            if (request.anchorNodeId() != null) {
                for (int i = 0; i < ordered.size(); i++) {
                    ChainItemEntity item = ordered.get(i);
                    if (item.getNodeId().equals(request.anchorNodeId()) && band.equals(item.getBand())) {
                        index = i + ("after".equals(request.position()) ? 1 : 0);
                        break;
                    }
                }
            } else {
                for (int i = 0; i < ordered.size(); i++) {
                    if (BANDS.indexOf(ordered.get(i).getBand()) > BANDS.indexOf(band)) {
                        index = i;
                        break;
                    }
                }
            }
            chain.setBand(band);
            chain.setUserEdited(true);
            ordered.add(index, chain);
            for (int i = 0; i < ordered.size(); i++) {
                ordered.get(i).setOrderIndex(i);
                chainMapper.update(ordered.get(i));
            }
            invalidateConfirmation(workspace);
        }
        workspaceMapper.touch(workspaceId);
        return view(workspaceId);
    }

    @Transactional
    public WorkspaceView confirmImage(String workspaceId, ConfirmationRequest request) {
        WorkspaceEntity workspace = lockWorkspace(workspaceId);
        if (!isConfirm(normalize(request == null ? null : request.decision()))
                && !isConfirm(normalize(request == null ? null : request.text()))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The image requires explicit confirmation");
        }
        if (nodeMapper.findByWorkspace(workspaceId).stream().noneMatch(NodeEntity::isActive)
                || !proposalMapper.findPending(workspaceId).isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "请先补充创意并处理待确认提案");
        }
        if (!workspace.isAutomationReady()) saveVersion(workspaceId);
        workspaceMapper.touch(workspaceId);
        return view(workspaceId);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> generatePlan(String workspaceId) {
        WorkspaceEntity workspace = requireWorkspace(workspaceId);
        if (!workspace.isAutomationReady() || workspace.getConfirmedVersion() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "The image has not been confirmed");
        }
        ImageVersionEntity version = versionMapper.findConfirmed(workspaceId, workspace.getConfirmedVersion());
        if (version == null) throw new ApiException(HttpStatus.CONFLICT, "已确认的画像版本不存在");
        try {
            return PortraitPlan.from(objectMapper.readValue(version.getSnapshot(), WorkspaceView.class), version.getVersionNo());
        } catch (JsonProcessingException exception) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "画像快照无法读取");
        }
    }

    private void applyOperation(String workspaceId, String sourceMessageId,
                                ModelProposal.Operation operation, ModelProposal proposal,
                                List<String> changes) {
        if ("update".equals(operation.action())) {
            NodeEntity existing = nodeMapper.findById(operation.id(), workspaceId);
            if (existing == null || existing.isEdited() || "项目".equals(existing.getType())) return;
            ChainItemEntity chain = chainMapper.findByNode(existing.getId(), workspaceId);
            if (chain != null && chain.isLocked()) return;
            if (!operation.title().isBlank()) existing.setTitle(operation.title());
            if (operation.detail() != null) existing.setDetail(operation.detail());
            if (!operation.type().isBlank()) existing.setType(operation.type());
            if (!operation.status().isBlank()) existing.setStatus(operation.status());
            existing.setSourceMessageId(sourceMessageId);
            existing.setSourceKind(sourceKind(operation));
            nodeMapper.update(existing);
            addSourceForOperation(workspaceId, sourceMessageId, existing.getTitle(), existing.getDetail(), existing.getSourceKind());
            if (chain != null && !chain.isUserEdited()) {
                chain.setBand(bandFor(operation.band(), existing.getType()));
                chainMapper.update(chain);
            }
            changes.add("更新了「" + existing.getTitle() + "」");
            return;
        }
        if ("remove".equals(operation.action())) {
            NodeEntity existing = nodeMapper.findById(operation.id(), workspaceId);
            if (existing == null || existing.isEdited() || "项目".equals(existing.getType())) return;
            ChainItemEntity chain = chainMapper.findByNode(existing.getId(), workspaceId);
            if (chain != null && chain.isLocked()) return;
            existing.setActive(false);
            existing.setSourceMessageId(sourceMessageId);
            nodeMapper.update(existing);
            chainMapper.deleteByNode(existing.getId(), workspaceId);
            changes.add("将「" + existing.getTitle() + "」移至未采用区");
            return;
        }
        if (!"add".equals(operation.action())) return;

        NodeEntity similar = findSimilar(workspaceId, operation.type(), operation.title());
        if (similar != null && !"项目".equals(operation.type())) {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("existingId", similar.getId());
            payload.put("type", operation.type());
            payload.put("title", operation.title());
            payload.put("detail", operation.detail());
            payload.put("status", operation.status());
            payload.put("sourceKind", operation.sourceKind());
            payload.put("band", operation.band());
            payload.put("reason", operation.reason());
            createPending(workspaceId, new ModelProposal.Pending(
                    "MERGE", operation.type(), operation.title(), operation.detail(),
                    "我发现这条信息和「" + similar.getTitle() + "」很接近，先合并还是保留为两条？"
            ), payload, changes);
            return;
        }

        NodeEntity node = new NodeEntity();
        node.setId(UUID.randomUUID().toString());
        node.setWorkspaceId(workspaceId);
        node.setType(operation.type());
        node.setTitle(operation.title());
        node.setDetail(operation.detail());
        node.setStatus(operation.status());
        node.setSourceMessageId(sourceMessageId);
        node.setSourceKind(sourceKind(operation));
        node.setActive(true);
        node.setEdited(false);
        nodeMapper.insert(node);
        SourceEntity source = new SourceEntity();
        source.setId(UUID.randomUUID().toString());
        source.setWorkspaceId(workspaceId);
        source.setMessageId(sourceMessageId);
        source.setKind(node.getSourceKind());
        source.setLabel(node.getTitle());
        source.setContent(node.getDetail());
        sourceMapper.insert(source);
        changes.add("加入了「" + node.getTitle() + "」");

        if ("项目".equals(node.getType())) {
            WorkspaceEntity workspace = requireWorkspace(workspaceId);
            workspace.setTitle(node.getTitle());
            workspaceMapper.update(workspace);
            ensureCoreIdeaChain(workspaceId, node.getId());
            return;
        }
        NodeEntity root = nodeMapper.findByWorkspace(workspaceId).stream()
                .filter(item -> item.isActive() && "项目".equals(item.getType())).findFirst().orElse(null);
        if (root != null) {
            EdgeEntity edge = new EdgeEntity();
            edge.setId(UUID.randomUUID().toString());
            edge.setWorkspaceId(workspaceId);
            edge.setFromNodeId(root.getId());
            edge.setToNodeId(node.getId());
            edge.setRelation(operation.relation() == null ? "属于" : operation.relation());
            edgeMapper.insert(edge);
        }
        ChainItemEntity chain = new ChainItemEntity();
        chain.setId(UUID.randomUUID().toString());
        chain.setWorkspaceId(workspaceId);
        chain.setNodeId(node.getId());
        chain.setBand(bandFor(operation.band(), node.getType()));
        chain.setLayer(layerFor(node.getType()));
        chain.setOrderIndex(nextOrderIndex(workspaceId));
        chain.setLocked(false);
        chain.setUserEdited(false);
        chain.setInsertReason(operation.reason() == null || operation.reason().isBlank()
                ? "随对话逐步形成" : operation.reason());
        chainMapper.insert(chain);
        if (operation.anchorNodeId() != null && !operation.anchorNodeId().isBlank()) {
            ChainItemEntity anchor = chainMapper.findByNode(operation.anchorNodeId(), workspaceId);
            if (anchor != null && !anchor.getNodeId().equals(node.getId())) {
                reorderChain(workspaceId, chain, anchor, operation.position());
            }
        }
    }

    private void resolvePending(String workspaceId, ProposalEntity proposal,
                                ModelProposal.Pending pending, String decision,
                                String sourceMessageId, List<String> changes) {
        if ("CORE_CONFIRMATION".equals(proposal.getKind()) && "confirm".equals(decision)) {
            ModelProposal.Pending confirmed = pending;
            NodeEntity existingIdea = nodeMapper.findByWorkspace(workspaceId).stream()
                    .filter(node -> node.isActive() && "项目".equals(node.getType()))
                    .findFirst().orElse(null);
            if (existingIdea == null) {
                existingIdea = nodeMapper.findByWorkspace(workspaceId).stream()
                        .filter(node -> node.isActive() && "可能理解".equals(node.getType())
                                && node.getTitle().equals(confirmed.title()))
                        .findFirst().orElse(null);
            }
            if (existingIdea != null) {
                existingIdea.setType("项目");
                existingIdea.setTitle(confirmed.title());
                existingIdea.setDetail(confirmed.detail());
                existingIdea.setStatus("confirmed");
                existingIdea.setSourceMessageId(sourceMessageId);
                existingIdea.setSourceKind("user");
                nodeMapper.update(existingIdea);
                ensureCoreIdeaChain(workspaceId, existingIdea.getId());
                MessageEntity sourceMessage = messageMapper.findByWorkspace(workspaceId).stream()
                        .filter(message -> message.getId().equals(sourceMessageId)).findFirst().orElse(null);
                if (sourceMessage != null) {
                    addSource(workspaceId, sourceMessage, existingIdea.getTitle(), existingIdea.getDetail(), "user");
                }
                archiveExplorationGuesses(workspaceId);
                WorkspaceEntity workspace = requireWorkspace(workspaceId);
                workspace.setTitle(confirmed.title());
                workspaceMapper.update(workspace);
                changes.add("已按你的确认更新核心念头");
                resolveProposal(proposal, sourceMessageId);
                return;
            }
            ModelProposal.Operation operation = new ModelProposal.Operation(
                    "add", confirmed.type(), confirmed.title(), confirmed.detail(),
                    "confirmed", "user", null);
            applyOperation(workspaceId, sourceMessageId, operation,
                    new ModelProposal(List.of(operation), null, "", false, null, List.of(), false), changes);
            archiveExplorationGuesses(workspaceId);
            resolveProposal(proposal, sourceMessageId);
            return;
        }
        if ("CORE_CONFIRMATION".equals(proposal.getKind()) && "revise".equals(decision)) {
            archiveExplorationGuesses(workspaceId);
            changes.add("收到你对当前理解的修正，继续探索这个念头");
            resolveProposal(proposal, sourceMessageId);
            return;
        }
        if ("CONFLICT".equals(proposal.getKind())) {
            List<NodeEntity> conflictNodes = nodeMapper.findByWorkspace(workspaceId).stream()
                    .filter(node -> node.isActive() && "冲突".equals(node.getType())
                            && node.getTitle().equals(pending.title())).toList();
            for (NodeEntity node : conflictNodes) {
                node.setStatus("both".equals(decision) ? "pending" : "confirmed");
                node.setDetail(node.getDetail() + "；用户判断：" + decision);
                node.setSourceMessageId(sourceMessageId);
                nodeMapper.update(node);
            }
            resolveProposal(proposal, sourceMessageId);
            return;
        }
        if ("MERGE".equals(proposal.getKind())) {
            try {
                JsonNode payload = objectMapper.readTree(proposal.getPayload());
                String existingId = payload.path("existingId").asText();
                NodeEntity existing = nodeMapper.findById(existingId, workspaceId);
                if (existing != null && "merge".equals(decision)) {
                    ChainItemEntity chain = chainMapper.findByNode(existingId, workspaceId);
                    if (existing.isEdited() || (chain != null && chain.isLocked())) {
                        resolveProposal(proposal, sourceMessageId);
                        return;
                    }
                    existing.setDetail(normalize(existing.getDetail() + "；" + payload.path("detail").asText()));
                    existing.setSourceMessageId(sourceMessageId);
                    String incomingStatus = payload.path("status").asText(existing.getStatus());
                    if (List.of("guess", "pending").contains(existing.getStatus())
                            && "confirmed".equals(incomingStatus)) {
                        existing.setStatus("confirmed");
                        existing.setSourceKind("user");
                    }
                    nodeMapper.update(existing);
                    addSourceForOperation(workspaceId, sourceMessageId, existing.getTitle(),
                            payload.path("detail").asText(), existing.getSourceKind());
                    if (chain != null && !chain.isUserEdited()) {
                        chain.setBand(bandFor(payload.path("band").asText(null), existing.getType()));
                        chainMapper.update(chain);
                    }
                    changes.add("合并了「" + existing.getTitle() + "」的补充");
                } else if (existing != null && "keep".equals(decision)) {
                    ModelProposal.Operation operation = new ModelProposal.Operation(
                            "add", null, payload.path("type").asText(),
                            payload.path("title").asText() + "（另一角度）",
                            payload.path("detail").asText(), payload.path("status").asText(),
                            payload.path("sourceKind").asText("user"), null,
                            payload.path("band").asText(null), null, null,
                            payload.path("reason").asText(null));
                    applyOperation(workspaceId, sourceMessageId, operation,
                            new ModelProposal(List.of(operation), null, "", false, null, List.of(), false), changes);
                }
                resolveProposal(proposal, sourceMessageId);
            } catch (JsonProcessingException exception) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Invalid proposal");
            }
        }
    }

    private List<String> selectedChoiceLabels(List<MessageEntity> messages, TurnRequest request) {
        if (request == null) return List.of();
        MessageEntity question = messages.stream().filter(message -> message.getId().equals(request.questionId()))
                .filter(message -> "assistant".equals(message.getRole())).findFirst().orElse(null);
        if (question == null) return List.of();
        Set<String> selected = new LinkedHashSet<>(request.selectedChoices() == null ? List.of() : request.selectedChoices());
        String freeText = normalize(request.text());
        return readChoices(question.getChoices()).stream()
                .filter(choice -> selected.contains(choice.id()) || (!freeText.isBlank() && freeText.contains(choice.label())))
                .map(ChoiceDto::label).toList();
    }

    private void syncExplorationNodes(String workspaceId, MessageEntity assistant, Question question,
                                      ModelProposal.Pending pending, List<String> selectedLabels, String answer) {
        if (pending != null && !"CORE_CONFIRMATION".equals(pending.kind())) return;
        boolean rejectedAll = answer.matches("(?is).*(都不对|都不是|都不太像|完全不对|完全不是|都不符合|不是这个方向|不是我想的).*")
                || answer.strip().matches("(?is)^(不对|不是|不太像|不符合).*");
        List<String> nextTitles = pending != null && "CORE_CONFIRMATION".equals(pending.kind())
                ? List.of(pending.title())
                : question.choices().stream().map(ChoiceDto::label).toList();
        for (NodeEntity node : nodeMapper.findByWorkspace(workspaceId)) {
            if (!node.isActive() || !"可能理解".equals(node.getType())) continue;
            boolean selected = selectedLabels.contains(node.getTitle());
            if (rejectedAll || (!nextTitles.isEmpty() && !nextTitles.contains(node.getTitle()) && !selected)) {
                node.setActive(false);
                nodeMapper.update(node);
                chainMapper.deleteByNode(node.getId(), workspaceId);
            }
        }
        if (pending != null && "CORE_CONFIRMATION".equals(pending.kind())) {
            addExplorationNode(workspaceId, assistant, pending.title(), pending.detail(), "基础");
        } else {
            for (ChoiceDto choice : question.choices()) {
                addExplorationNode(workspaceId, assistant, choice.label(), choice.detail(), choice.band());
            }
        }
    }

    private void addExplorationNode(String workspaceId, MessageEntity assistant,
                                    String title, String detail, String requestedBand) {
        NodeEntity existing = nodeMapper.findByWorkspace(workspaceId).stream()
                .filter(node -> node.isActive() && "可能理解".equals(node.getType()))
                .filter(node -> node.getTitle().equals(title)).findFirst().orElse(null);
        if (title.isBlank()) return;
        if (existing != null) {
            if (!existing.isEdited()) {
                existing.setDetail(normalize(detail));
                existing.setSourceMessageId(assistant.getId());
                nodeMapper.update(existing);
                addSource(workspaceId, assistant, existing.getTitle(), existing.getDetail(), "ai");
                ChainItemEntity chain = chainMapper.findByNode(existing.getId(), workspaceId);
                if (chain != null && !chain.isLocked() && !chain.isUserEdited()) {
                    chain.setBand(BANDS.contains(requestedBand) ? requestedBand : candidateBand(title, detail));
                    chainMapper.update(chain);
                }
            }
            return;
        }
        NodeEntity node = new NodeEntity();
        node.setId(UUID.randomUUID().toString());
        node.setWorkspaceId(workspaceId);
        node.setType("可能理解");
        node.setTitle(title);
        node.setDetail(normalize(detail));
        node.setStatus("guess");
        node.setSourceMessageId(assistant.getId());
        node.setSourceKind("ai");
        node.setActive(true);
        node.setEdited(false);
        nodeMapper.insert(node);
        addSource(workspaceId, assistant, node.getTitle(), node.getDetail(), "ai");

        ChainItemEntity chain = new ChainItemEntity();
        chain.setId(UUID.randomUUID().toString());
        chain.setWorkspaceId(workspaceId);
        chain.setNodeId(node.getId());
        chain.setBand(BANDS.contains(requestedBand) ? requestedBand : candidateBand(title, detail));
        chain.setLayer(1);
        chain.setOrderIndex(nextOrderIndex(workspaceId));
        chain.setLocked(false);
        chain.setUserEdited(false);
        chain.setInsertReason("对话中的 AI 探索假设");
        chainMapper.insert(chain);
    }

    private String candidateBand(String title, String detail) {
        String text = (Objects.toString(title, "") + " " + Objects.toString(detail, "")).toLowerCase(Locale.ROOT);
        if (text.matches("(?s).*(用户|受众|新手|团队|人群|给谁|服务对象).*")) return "基础";
        if (text.matches("(?s).*(取舍|优先|权衡|冲突|代价|选择).*")) return "决策";
        if (text.matches("(?s).*(来源|数据|实现|技术|依赖|接口|风险|约束).*")) return "实现";
        if (text.matches("(?s).*(验证|成功|指标|交付|完成标准|效果).*")) return "验证与交付";
        if (text.matches("(?s).*(功能|能力|工具|支持|记录|提醒|反馈|流程).*")) return "能力";
        return "基础";
    }

    private void ensureCoreIdeaChain(String workspaceId, String nodeId) {
        List<ChainItemEntity> ordered = new ArrayList<>(chainMapper.findByWorkspace(workspaceId));
        ChainItemEntity coreIdea = ordered.stream()
                .filter(item -> item.getNodeId().equals(nodeId)).findFirst().orElse(null);
        if (coreIdea == null) {
            coreIdea = new ChainItemEntity();
            coreIdea.setId(UUID.randomUUID().toString());
            coreIdea.setWorkspaceId(workspaceId);
            coreIdea.setNodeId(nodeId);
            coreIdea.setOrderIndex(ordered.size());
            coreIdea.setLocked(false);
            coreIdea.setUserEdited(false);
            coreIdea.setUserNote("");
            coreIdea.setInsertReason("用户确认的核心念头");
            chainMapper.insert(coreIdea);
            ordered.add(coreIdea);
        }
        ordered.removeIf(item -> item.getNodeId().equals(nodeId));
        coreIdea.setBand("基础");
        coreIdea.setLayer(0);
        ordered.add(0, coreIdea);
        for (int i = 0; i < ordered.size(); i++) {
            ChainItemEntity item = ordered.get(i);
            item.setOrderIndex(i);
            chainMapper.update(item);
        }
    }

    private void archiveExplorationGuesses(String workspaceId) {
        for (NodeEntity node : nodeMapper.findByWorkspace(workspaceId)) {
            if (node.isActive() && "可能理解".equals(node.getType())) {
                node.setActive(false);
                nodeMapper.update(node);
                chainMapper.deleteByNode(node.getId(), workspaceId);
            }
        }
    }

    private void addSource(String workspaceId, MessageEntity message, String title, String content, String kind) {
        SourceEntity source = new SourceEntity();
        source.setId(UUID.randomUUID().toString());
        source.setWorkspaceId(workspaceId);
        source.setMessageId(message.getId());
        source.setKind(kind);
        source.setLabel(title);
        source.setContent(content);
        sourceMapper.insert(source);
    }

    private void addSourceForOperation(String workspaceId, String sourceMessageId,
                                       String title, String content, String kind) {
        MessageEntity sourceMessage = messageMapper.findByWorkspace(workspaceId).stream()
                .filter(message -> message.getId().equals(sourceMessageId)).findFirst().orElse(null);
        if (sourceMessage != null) addSource(workspaceId, sourceMessage, title, content, kind);
    }

    private String sourceKind(ModelProposal.Operation operation) {
        if ("conflict".equals(operation.status())) return "reference";
        return "confirmed".equals(operation.status()) ? "user" : "ai";
    }

    private void reorderChain(String workspaceId, ChainItemEntity moving,
                              ChainItemEntity anchor, String position) {
        if (!moving.getBand().equals(anchor.getBand())) return;
        List<ChainItemEntity> ordered = new ArrayList<>(chainMapper.findByWorkspace(workspaceId));
        ordered.removeIf(item -> item.getNodeId().equals(moving.getNodeId()));
        int anchorIndex = -1;
        for (int i = 0; i < ordered.size(); i++) {
            if (ordered.get(i).getNodeId().equals(anchor.getNodeId())) {
                anchorIndex = i;
                break;
            }
        }
        if (anchorIndex < 0) return;
        int index = anchorIndex + ("after".equals(position) ? 1 : 0);
        ordered.add(index, moving);
        for (int i = 0; i < ordered.size(); i++) {
            ordered.get(i).setOrderIndex(i);
            chainMapper.update(ordered.get(i));
        }
    }

    private void createPending(String workspaceId, ModelProposal.Pending pending,
                               Map<String, Object> extra, List<String> changes) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("kind", pending.kind());
        payload.put("type", pending.type());
        payload.put("title", pending.title());
        payload.put("detail", pending.detail());
        payload.put("scenario", pending.scenario());
        if (extra != null) payload.putAll(extra);
        ProposalEntity proposal = new ProposalEntity();
        proposal.setId(UUID.randomUUID().toString());
        proposal.setWorkspaceId(workspaceId);
        proposal.setKind(pending.kind());
        proposal.setStatus("PENDING");
        proposal.setPayload(writeJson(payload));
        proposalMapper.insert(proposal);
        changes.add("等待确认「" + pending.title() + "」");
    }

    private void updatePending(ProposalEntity proposal, ModelProposal.Pending pending) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("kind", pending.kind());
        payload.put("type", pending.type());
        payload.put("title", pending.title());
        payload.put("detail", pending.detail());
        payload.put("scenario", pending.scenario());
        proposal.setPayload(writeJson(payload));
        proposalMapper.updatePayload(proposal);
    }

    private void resolveProposal(ProposalEntity proposal, String sourceMessageId) {
        proposal.setStatus("RESOLVED");
        proposal.setResolvedByMessageId(sourceMessageId);
        proposalMapper.resolve(proposal);
    }

    private void saveVersion(String workspaceId) {
        WorkspaceView snapshot = view(workspaceId);
        ImageVersionEntity version = new ImageVersionEntity();
        version.setId(UUID.randomUUID().toString());
        version.setWorkspaceId(workspaceId);
        ImageVersionEntity latest = versionMapper.findLatest(workspaceId);
        version.setVersionNo(latest == null ? 1 : latest.getVersionNo() + 1);
        version.setStatus("CONFIRMED");
        version.setSnapshot(writeJson(snapshot));
        version.setConfirmedAt(LocalDateTime.now());
        versionMapper.insert(version);
        WorkspaceEntity workspace = requireWorkspace(workspaceId);
        workspace.setAutomationReady(true);
        workspace.setConfirmedVersion(version.getId());
        workspaceMapper.update(workspace);
    }

    private WorkspaceView view(String workspaceId) {
        WorkspaceEntity workspace = requireWorkspace(workspaceId);
        List<MessageDto> messages = messageMapper.findByWorkspace(workspaceId).stream()
                .map(this::messageDto).toList();
        List<NodeDto> nodes = nodeMapper.findByWorkspace(workspaceId).stream()
                .map(node -> new NodeDto(node.getId(), node.getType(), node.getTitle(), node.getDetail(),
                        node.getStatus(), node.getSourceMessageId(), node.getSourceKind(),
                        node.isActive(), node.isEdited())).toList();
        List<EdgeDto> edges = edgeMapper.findByWorkspace(workspaceId).stream()
                .map(edge -> new EdgeDto(edge.getId(), edge.getFromNodeId(), edge.getToNodeId(), edge.getRelation())).toList();
        List<ChainItemDto> chain = chainMapper.findByWorkspace(workspaceId).stream()
                .map(item -> new ChainItemDto(item.getId(), item.getNodeId(), item.getBand(), item.getLayer(),
                        item.getOrderIndex(), item.isLocked(), item.isUserEdited(), item.getUserNote(), item.getInsertReason())).toList();
        List<SourceDto> sources = sourceMapper.findByWorkspace(workspaceId).stream()
                .map(source -> new SourceDto(source.getId(), source.getMessageId(), source.getKind(),
                        source.getLabel(), source.getContent(), source.getUri())).toList();
        ProposalEntity pending = proposalMapper.findPending(workspaceId).stream().findFirst().orElse(null);
        ProposalDto pendingDto = pending == null ? null : proposalDto(pending);
        String focus = pending == null
                ? interviewModel.nextQuestion(messageMapper.findByWorkspace(workspaceId),
                nodeMapper.findByWorkspace(workspaceId), null).key()
                : pending.getKind().toLowerCase(Locale.ROOT);
        return new WorkspaceView(workspace.getId(), workspace.getTitle(), workspace.isAutomationReady(), focus,
                messages, nodes, edges, chain, sources, pendingDto);
    }

    private MessageDto messageDto(MessageEntity message) {
        return new MessageDto(message.getId(), message.getRole(), message.getContent(),
                readChoices(message.getChoices()), message.isMulti(), message.getCreatedAt());
    }

    private ProposalDto proposalDto(ProposalEntity entity) {
        try {
            JsonNode payload = objectMapper.readTree(entity.getPayload());
            return new ProposalDto(entity.getId(), entity.getKind(), entity.getStatus(),
                    payload.path("type").asText(), payload.path("title").asText(),
                    payload.path("detail").asText(), payload.path("scenario").asText());
        } catch (JsonProcessingException exception) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Invalid proposal payload");
        }
    }

    private MessageEntity message(String workspaceId, int turnNo, String role, String content,
                                  List<ChoiceDto> choices, boolean multi) {
        MessageEntity entity = new MessageEntity();
        entity.setId(UUID.randomUUID().toString());
        entity.setWorkspaceId(workspaceId);
        entity.setTurnNo(turnNo);
        entity.setRole(role);
        entity.setContent(content);
        entity.setChoices(writeJson(choices));
        entity.setMulti(multi);
        return entity;
    }

    private List<ChoiceDto> readChoices(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readerForListOf(ChoiceDto.class).readValue(json);
        } catch (JsonProcessingException exception) {
            return List.of();
        }
    }

    private ModelProposal.Pending readPending(String json) {
        try {
            JsonNode payload = objectMapper.readTree(json);
            return new ModelProposal.Pending(
                    payload.path("kind").asText(),
                    payload.path("type").asText(),
                    payload.path("title").asText(),
                    payload.path("detail").asText(),
                    payload.path("scenario").asText()
            );
        } catch (JsonProcessingException exception) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Invalid pending proposal");
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not serialize data");
        }
    }

    private String buildAssistantText(String summary, List<String> changes,
                                      Question question, boolean finalized) {
        String base = normalize(summary);
        if (base.isBlank()) base = changes.isEmpty() ? "我记录了这轮补充。" : String.join("，", changes) + "。";
        if (finalized) return base;
        if (question == null || question.key() == null) return base;
        return base + "\n\n" + question.text()
                + (question.example().isBlank() ? "" : "\n" + question.example());
    }

    private List<ModelProposal.Operation> safeOperations(List<ModelProposal.Operation> operations) {
        return operations == null ? List.of() : operations;
    }

    private NodeEntity findSimilar(String workspaceId, String type, String title) {
        String normalized = normalize(title).toLowerCase(Locale.ROOT);
        return nodeMapper.findByWorkspace(workspaceId).stream()
                .filter(NodeEntity::isActive)
                .filter(node -> !("项目".equals(node.getType())))
                .filter(node -> Objects.equals(type, node.getType()))
                .filter(node -> {
                    String candidate = normalize(node.getTitle()).toLowerCase(Locale.ROOT);
                    return candidate.equals(normalized) || candidate.contains(normalized)
                            || normalized.contains(candidate);
                })
                .findFirst().orElse(null);
    }

    private String bandFor(String requestedBand, String type) {
        if (requestedBand != null && BANDS.contains(requestedBand)) return requestedBand;
        return bandFor(type);
    }

    private String bandFor(String type) {
        if (type == null) return "能力";
        if ("项目".equals(type) || type.contains("目标") || type.contains("问题")
                || type.contains("用户") || type.contains("约束") || type.contains("背景")) return "基础";
        if (type.contains("取舍") || type.contains("决策") || type.contains("冲突")) return "决策";
        if (type.contains("来源") || type.contains("实现") || type.contains("风险")) return "实现";
        if (type.contains("验证") || type.contains("交付")) return "验证与交付";
        return "能力";
    }

    private int layerFor(String type) {
        return "核心目标".equals(type) || "关键取舍".equals(type) ? 0 : 1;
    }

    private WorkspaceEntity requireWorkspace(String id) {
        WorkspaceEntity workspace = workspaceMapper.findById(id);
        if (workspace == null) throw new ApiException(HttpStatus.NOT_FOUND, "Workspace not found");
        return workspace;
    }

    private WorkspaceSummaryDto workspaceSummary(WorkspaceEntity workspace) {
        String summary = nodeMapper.findRootDetail(workspace.getId());
        if (summary == null || summary.isBlank()) {
            summary = Objects.toString(messageMapper.findLatestUserContent(workspace.getId()), "");
        }
        int pendingCount = proposalMapper.countPending(workspace.getId());
        int nodeCount = nodeMapper.countActiveByWorkspace(workspace.getId());
        String status = workspace.isAutomationReady() ? "ready" : "exploring";
        return new WorkspaceSummaryDto(workspace.getId(), workspace.getTitle(), status, summary,
                workspace.getUpdatedAt(), pendingCount, nodeCount, workspace.isAutomationReady());
    }

    private VersionSummaryDto versionSummary(ImageVersionEntity version) {
        try {
            WorkspaceView snapshot = objectMapper.readValue(version.getSnapshot(), WorkspaceView.class);
            List<NodeDto> activeNodes = snapshot.nodes().stream().filter(NodeDto::active).toList();
            int confirmedCount = (int) activeNodes.stream()
                    .filter(node -> "confirmed".equals(node.status())).count();
            String summary = activeNodes.stream()
                    .filter(node -> "项目".equals(node.type()))
                    .map(NodeDto::detail)
                    .filter(Objects::nonNull)
                    .findFirst()
                    .orElseGet(() -> activeNodes.stream().map(NodeDto::detail)
                            .filter(Objects::nonNull).findFirst().orElse(""));
            return new VersionSummaryDto(version.getVersionNo(), version.getStatus(), version.getCreatedAt(),
                    version.getConfirmedAt(), activeNodes.size(), confirmedCount, summary);
        } catch (JsonProcessingException exception) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "画像版本快照无法读取");
        }
    }

    private WorkspaceEntity lockWorkspace(String id) {
        WorkspaceEntity workspace = workspaceMapper.lockById(id);
        if (workspace == null) throw new ApiException(HttpStatus.NOT_FOUND, "Workspace not found");
        return workspace;
    }

    private void invalidateConfirmation(WorkspaceEntity workspace) {
        if (!workspace.isAutomationReady()) return;
        workspace.setAutomationReady(false);
        workspace.setConfirmedVersion(null);
        workspaceMapper.update(workspace);
    }

    private int nextOrderIndex(String workspaceId) {
        return chainMapper.findByWorkspace(workspaceId).stream().mapToInt(ChainItemEntity::getOrderIndex)
                .max().orElse(-1) + 1;
    }

    private String turnText(String workspaceId, TurnRequest request) {
        if (request == null) return "";
        String text = normalize(request.text());
        List<String> selected = request.selectedChoices();
        if (selected == null || selected.isEmpty()) return text;
        var messages = messageMapper.findByWorkspace(workspaceId);
        var message = messages.get(messages.size() - 1);
        if (!message.getId().equals(request.questionId()) || !"assistant".equals(message.getRole())) {
            throw new ApiException(HttpStatus.CONFLICT, "该问题已更新，请刷新后重新选择");
        }
        Set<String> ids = new LinkedHashSet<>(selected);
        var options = readChoices(message.getChoices());
        var labels = options.stream().filter(option -> ids.contains(option.id())).map(ChoiceDto::label).toList();
        if (labels.size() != ids.size() || (!message.isMulti() && labels.size() != 1)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "选项无效");
        }
        return String.join("；", labels) + (text.isBlank() ? "" : "；" + text);
    }

    private NodeEntity requireNode(String workspaceId, String nodeId) {
        NodeEntity node = nodeMapper.findById(nodeId, workspaceId);
        if (node == null) throw new ApiException(HttpStatus.NOT_FOUND, "Node not found");
        return node;
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim();
    }

    private boolean isConfirm(String value) {
        return value.matches("^(?:是的?[，, ]*)?(?:这表达的就是我的想法|这就是我的想法)[。！!]?$");
    }
}
