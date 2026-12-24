package com.ideamind.dto;

public record ChainMoveRequest(String anchorNodeId, String position, String band, Integer orderIndex, Boolean locked) {
}
