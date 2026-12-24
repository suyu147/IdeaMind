package com.ideamind.dto;

import java.util.List;

public record CommunityIdeaCreateRequest(
        String workspaceId,
        String title,
        String summary,
        String topic,
        List<String> tags
) {
}
