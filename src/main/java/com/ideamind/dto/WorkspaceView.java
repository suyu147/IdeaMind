package com.ideamind.dto;

import java.util.List;

public record WorkspaceView(
        String id,
        String title,
        boolean automationReady,
        String focus,
        List<MessageDto> messages,
        List<NodeDto> nodes,
        List<EdgeDto> edges,
        List<ChainItemDto> chain,
        List<SourceDto> sources,
        ProposalDto pendingProposal
) {
}
