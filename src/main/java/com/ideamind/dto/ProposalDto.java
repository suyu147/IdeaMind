package com.ideamind.dto;

public record ProposalDto(
        String id,
        String kind,
        String status,
        String type,
        String title,
        String detail,
        String scenario
) {
}
