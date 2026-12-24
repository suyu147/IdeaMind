package com.ideamind.dto;

import java.time.LocalDateTime;

public record SettingsDto(
        String tone,
        String style,
        String defaultView,
        boolean showSource,
        String visibility,
        boolean precheck,
        LocalDateTime updatedAt
) {
}
