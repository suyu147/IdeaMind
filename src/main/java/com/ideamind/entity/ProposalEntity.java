package com.ideamind.entity;

import java.time.LocalDateTime;

public class ProposalEntity {
    private String id;
    private String workspaceId;
    private String kind;
    private String status;
    private String payload;
    private LocalDateTime createdAt;
    private LocalDateTime resolvedAt;
    private String resolvedByMessageId;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(String workspaceId) { this.workspaceId = workspaceId; }
    public String getKind() { return kind; }
    public void setKind(String kind) { this.kind = kind; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getPayload() { return payload; }
    public void setPayload(String payload) { this.payload = payload; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(LocalDateTime resolvedAt) { this.resolvedAt = resolvedAt; }
    public String getResolvedByMessageId() { return resolvedByMessageId; }
    public void setResolvedByMessageId(String resolvedByMessageId) { this.resolvedByMessageId = resolvedByMessageId; }
}
