package com.ideamind.controller;

import com.ideamind.dto.SettingsDto;
import com.ideamind.dto.SettingsUpdateRequest;
import com.ideamind.service.SettingsService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {
    private final SettingsService settingsService;

    public SettingsController(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    @GetMapping
    public SettingsDto get() {
        return settingsService.get();
    }

    @PatchMapping
    public SettingsDto update(@RequestBody SettingsUpdateRequest request) {
        return settingsService.update(request);
    }
}
