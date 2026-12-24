package com.ideamind.dto;

public record NodeDto(
        String id,
        String type,
        String title,
        String detail,
        String status,
        String source,
        String sourceKind,
        boolean active,
        boolean edited
) {
}
