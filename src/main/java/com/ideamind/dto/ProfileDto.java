package com.ideamind.dto;

import java.time.LocalDateTime;

public record ProfileDto(String name, String bio, LocalDateTime updatedAt,
                         int ideaCount, int favoriteCount, int forkCount) {
}
