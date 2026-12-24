package com.ideamind.dto;

import java.time.LocalDateTime;
import java.util.List;

public record CommunityIdeaDto(
        String id,
        String title,
        String summary,
        String author,
        String topic,
        List<String> tags,
        String status,
        int favoriteCount,
        int forkCount,
        boolean favorited,
        LocalDateTime updatedAt
) {
}
