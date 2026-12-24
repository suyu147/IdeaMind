package com.ideamind.controller;

import com.ideamind.dto.*;
import com.ideamind.service.CommunityService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/community")
public class CommunityController {
    private final CommunityService communityService;

    public CommunityController(CommunityService communityService) {
        this.communityService = communityService;
    }

    @GetMapping("/ideas")
    public List<CommunityIdeaDto> listIdeas(
            @RequestParam(required = false) String topic,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) String sort) {
        return communityService.list(topic, query, sort);
    }

    @PostMapping("/ideas")
    @ResponseStatus(HttpStatus.CREATED)
    public CommunityIdeaDto publish(@RequestBody CommunityIdeaCreateRequest request) {
        return communityService.publish(request);
    }

    @PostMapping("/ideas/{ideaId}/favorite")
    public FavoriteResultDto toggleFavorite(@PathVariable String ideaId) {
        return communityService.toggleFavorite(ideaId);
    }

    @PostMapping("/ideas/{ideaId}/fork")
    public WorkspaceView fork(@PathVariable String ideaId) {
        return communityService.fork(ideaId);
    }
}
