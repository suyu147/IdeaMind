package com.ideamind.dto;

public record ChainItemDto(
        String id,
        String nodeId,
        String band,
        int layer,
        int orderIndex,
        boolean locked,
        boolean userEdited,
        String userNote,
        String insertReason
) {
}
