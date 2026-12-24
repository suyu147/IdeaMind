package com.ideamind.model;

import com.ideamind.dto.ChoiceDto;

import java.util.List;

public record Question(String key, String text, String example, List<ChoiceDto> choices, boolean multi) {
}
