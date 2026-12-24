package com.ideamind.dto;

import java.time.LocalDateTime;
import java.util.List;

public record MessageDto(
        String id,
        String role,
        String text,
        List<ChoiceDto> choices,
        boolean multi,
        LocalDateTime createdAt
) {
}
