package com.ideamind.entity;

import java.time.LocalDateTime;

public class MessageEntity {
    private String id;
    private String workspaceId;
    private int turnNo;
    private String role;
    private String content;
    private String choices;
    private boolean multi;
    private LocalDateTime createdAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(String workspaceId) { this.workspaceId = workspaceId; }
    public int getTurnNo() { return turnNo; }
    public void setTurnNo(int turnNo) { this.turnNo = turnNo; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    public String getChoices() { return choices; }
    public void setChoices(String choices) { this.choices = choices; }
    public boolean isMulti() { return multi; }
    public void setMulti(boolean multi) { this.multi = multi; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
