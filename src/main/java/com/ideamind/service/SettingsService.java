package com.ideamind.service;

import com.ideamind.common.ApiException;
import com.ideamind.dto.SettingsDto;
import com.ideamind.dto.SettingsUpdateRequest;
import com.ideamind.entity.SettingsEntity;
import com.ideamind.mapper.SettingsMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class SettingsService {
    private static final List<String> TONES = List.of("温和直接", "简洁清晰", "开放引导");
    private static final List<String> STYLES = List.of("先理解再补充", "开放发散", "偏结构化");
    private static final List<String> VIEWS = List.of("map", "chain");
    private static final List<String> VISIBILITY = List.of("private", "link", "public");

    private final SettingsMapper settingsMapper;

    public SettingsService(SettingsMapper settingsMapper) {
        this.settingsMapper = settingsMapper;
    }

    @Transactional
    public SettingsDto get() {
        return toDto(ensureSettings());
    }

    @Transactional
    public SettingsDto update(SettingsUpdateRequest request) {
        SettingsEntity settings = ensureSettings();
        if (request != null) {
            if (request.tone() != null) settings.setTone(valid(request.tone(), TONES, "对话语气"));
            if (request.style() != null) settings.setStyle(valid(request.style(), STYLES, "探索风格"));
            if (request.defaultView() != null) settings.setDefaultView(valid(request.defaultView(), VIEWS, "默认视图"));
            if (request.showSource() != null) settings.setShowSource(request.showSource());
            if (request.visibility() != null) settings.setVisibility(valid(request.visibility(), VISIBILITY, "可见范围"));
            if (request.precheck() != null) settings.setPrecheck(request.precheck());
        }
        settingsMapper.update(settings);
        return toDto(settingsMapper.findDefault());
    }

    private SettingsEntity ensureSettings() {
        SettingsEntity settings = settingsMapper.findDefault();
        if (settings != null) return settings;
        settings = new SettingsEntity();
        settings.setId("default");
        settings.setTone("温和直接");
        settings.setStyle("先理解再补充");
        settings.setDefaultView("map");
        settings.setShowSource(true);
        settings.setVisibility("private");
        settings.setPrecheck(true);
        settingsMapper.insert(settings);
        return settingsMapper.findDefault();
    }

    private SettingsDto toDto(SettingsEntity settings) {
        return new SettingsDto(settings.getTone(), settings.getStyle(), settings.getDefaultView(),
                settings.isShowSource(), settings.getVisibility(), settings.isPrecheck(), settings.getUpdatedAt());
    }

    private String valid(String value, List<String> allowed, String label) {
        if (!allowed.contains(value)) throw new ApiException(HttpStatus.BAD_REQUEST, label + "无效");
        return value;
    }
}
