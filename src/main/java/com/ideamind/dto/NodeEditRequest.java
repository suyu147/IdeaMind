package com.ideamind.dto;

public record NodeEditRequest(String title, String detail, String status, String band, String userNote, Boolean active) {
}
