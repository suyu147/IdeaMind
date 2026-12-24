package com.ideamind.controller;

import com.ideamind.dto.*;
import com.ideamind.model.InterviewModel;
import com.ideamind.service.WorkspaceService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class WorkspaceController {
    private final WorkspaceService workspaceService;

    private final InterviewModel interviewModel;

    public WorkspaceController(WorkspaceService workspaceService, InterviewModel interviewModel) {
        this.workspaceService = workspaceService;
        this.interviewModel = interviewModel;
    }

    @GetMapping("/config")
    public Map<String, Object> config() {
        return Map.of("online", interviewModel.isConfigured(), "backend", true);
    }

    @PostMapping("/workspaces")
    @ResponseStatus(HttpStatus.CREATED)
    public WorkspaceView createWorkspace() {
        return workspaceService.createWorkspace();
    }

    @GetMapping("/workspaces/{workspaceId}")
    public WorkspaceView getWorkspace(@PathVariable String workspaceId) {
        return workspaceService.getWorkspace(workspaceId);
    }

    @PostMapping("/workspaces/{workspaceId}/turns")
    public WorkspaceView processTurn(
            @PathVariable String workspaceId,
            @RequestBody TurnRequest request
    ) {
        return workspaceService.processTurn(workspaceId, request);
    }

    @PatchMapping("/workspaces/{workspaceId}/nodes/{nodeId}")
    public WorkspaceView editNode(
            @PathVariable String workspaceId,
            @PathVariable String nodeId,
            @RequestBody NodeEditRequest request
    ) {
        return workspaceService.editNode(workspaceId, nodeId, request);
    }

    @PutMapping("/workspaces/{workspaceId}/chain/{nodeId}")
    public WorkspaceView moveChain(
            @PathVariable String workspaceId,
            @PathVariable String nodeId,
            @RequestBody ChainMoveRequest request
    ) {
        return workspaceService.moveChain(workspaceId, nodeId, request);
    }

    @PostMapping("/workspaces/{workspaceId}/confirm-image")
    public WorkspaceView confirmImage(
            @PathVariable String workspaceId,
            @RequestBody ConfirmationRequest request
    ) {
        return workspaceService.confirmImage(workspaceId, request);
    }

    @GetMapping("/workspaces/{workspaceId}/plan")
    public Map<String, Object> generatePlan(@PathVariable String workspaceId) {
        return workspaceService.generatePlan(workspaceId);
    }
}
