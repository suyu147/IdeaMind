package com.ideamind.dto;

import java.time.LocalDateTime;

public record WorkspaceSummaryDto(
        String id,
        String title,
        String status,
        String summary,
        LocalDateTime updatedAt,
        int pendingCount,
        int nodeCount,
        boolean automationReady
) {
}
