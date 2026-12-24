package com.ideamind.dto;

import java.util.List;

public record TurnRequest(String text, List<String> selectedChoices, String questionId) {
}
