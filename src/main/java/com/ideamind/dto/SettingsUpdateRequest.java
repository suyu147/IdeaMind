package com.ideamind.dto;

public record SettingsUpdateRequest(
        String tone,
        String style,
        String defaultView,
        Boolean showSource,
        String visibility,
        Boolean precheck
) {
}
