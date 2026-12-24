package com.ideamind.dto;

import java.time.LocalDateTime;

public record VersionSummaryDto(
        int versionNo,
        String status,
        LocalDateTime createdAt,
        LocalDateTime confirmedAt,
        int nodeCount,
        int confirmedCount,
        String summary
) {
}
