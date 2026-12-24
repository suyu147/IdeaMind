package com.ideamind.entity;

import java.time.LocalDateTime;

public class WorkspaceEntity {
    private String id;
    private String title;
    private boolean automationReady;
    private String confirmedVersion;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public boolean isAutomationReady() { return automationReady; }
    public void setAutomationReady(boolean automationReady) { this.automationReady = automationReady; }
    public String getConfirmedVersion() { return confirmedVersion; }
    public void setConfirmedVersion(String confirmedVersion) { this.confirmedVersion = confirmedVersion; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
