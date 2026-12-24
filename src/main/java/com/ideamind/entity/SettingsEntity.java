package com.ideamind.entity;

import java.time.LocalDateTime;

public class SettingsEntity {
    private String id;
    private String tone;
    private String style;
    private String defaultView;
    private boolean showSource;
    private String visibility;
    private boolean precheck;
    private LocalDateTime updatedAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getTone() { return tone; }
    public void setTone(String tone) { this.tone = tone; }
    public String getStyle() { return style; }
    public void setStyle(String style) { this.style = style; }
    public String getDefaultView() { return defaultView; }
    public void setDefaultView(String defaultView) { this.defaultView = defaultView; }
    public boolean isShowSource() { return showSource; }
    public void setShowSource(boolean showSource) { this.showSource = showSource; }
    public String getVisibility() { return visibility; }
    public void setVisibility(String visibility) { this.visibility = visibility; }
    public boolean isPrecheck() { return precheck; }
    public void setPrecheck(boolean precheck) { this.precheck = precheck; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
