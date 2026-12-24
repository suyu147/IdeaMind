package com.ideamind.controller;

import com.ideamind.dto.ProfileDto;
import com.ideamind.dto.ProfileUpdateRequest;
import com.ideamind.service.ProfileService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {
    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping
    public ProfileDto get() {
        return profileService.get();
    }

    @PatchMapping
    public ProfileDto update(@RequestBody ProfileUpdateRequest request) {
        return profileService.update(request);
    }
}
