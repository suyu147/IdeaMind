package com.ideamind.dto;

public record ChoiceDto(String id, String label, String detail, String band) {
    public ChoiceDto(String id, String label, String detail) {
        this(id, label, detail, null);
    }
}
