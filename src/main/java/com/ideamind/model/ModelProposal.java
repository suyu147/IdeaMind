package com.ideamind.model;

import com.ideamind.dto.ChoiceDto;

import java.util.List;

public record ModelProposal(
        List<Operation> operations,
        Pending pending,
        String summary,
        boolean finalizeImage,
        String resolve,
        List<ChoiceDto> choices,
        boolean multi,
        Question question,
        boolean modelFallback
) {
    public ModelProposal(List<Operation> operations, Pending pending, String summary, boolean finalizeImage,
                         String resolve, List<ChoiceDto> choices, boolean multi) {
        this(operations, pending, summary, finalizeImage, resolve, choices, multi, null, false);
    }

    public record Operation(
            String action,
            String id,
            String type,
            String title,
            String detail,
            String status,
            String sourceKind,
            String relation,
            String band,
            String anchorNodeId,
            String position,
            String reason
    ) {
        public Operation(String action, String type, String title, String detail,
                         String status, String sourceKind, String relation) {
            this(action, null, type, title, detail, status, sourceKind, relation,
                    null, null, null, null);
        }
    }

    public record Pending(
            String kind,
            String type,
            String title,
            String detail,
            String scenario
    ) {
    }
}
