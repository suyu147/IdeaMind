package com.ideamind.entity;

import java.time.LocalDateTime;

public class ChainItemEntity {
    private String id;
    private String workspaceId;
    private String nodeId;
    private String band;
    private int layer;
    private int orderIndex;
    private boolean locked;
    private boolean userEdited;
    private String userNote;
    private String insertReason;
    private LocalDateTime createdAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(String workspaceId) { this.workspaceId = workspaceId; }
    public String getNodeId() { return nodeId; }
    public void setNodeId(String nodeId) { this.nodeId = nodeId; }
    public String getBand() { return band; }
    public void setBand(String band) { this.band = band; }
    public int getLayer() { return layer; }
    public void setLayer(int layer) { this.layer = layer; }
    public int getOrderIndex() { return orderIndex; }
    public void setOrderIndex(int orderIndex) { this.orderIndex = orderIndex; }
    public boolean isLocked() { return locked; }
    public void setLocked(boolean locked) { this.locked = locked; }
    public boolean isUserEdited() { return userEdited; }
    public void setUserEdited(boolean userEdited) { this.userEdited = userEdited; }
    public String getUserNote() { return userNote; }
    public void setUserNote(String userNote) { this.userNote = userNote; }
    public String getInsertReason() { return insertReason; }
    public void setInsertReason(String insertReason) { this.insertReason = insertReason; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
