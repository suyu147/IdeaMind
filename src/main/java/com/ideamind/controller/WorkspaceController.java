package com.ideamind.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ideamind.common.ApiException;
import com.ideamind.dto.*;
import com.ideamind.model.InterviewModel;
import com.ideamind.service.WorkspaceService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.Map;
import java.util.List;

@RestController
@RequestMapping("/api")
public class WorkspaceController {
    private final WorkspaceService workspaceService;

    private final InterviewModel interviewModel;

    private final ObjectMapper objectMapper;

    public WorkspaceController(WorkspaceService workspaceService,
                               InterviewModel interviewModel,
                               ObjectMapper objectMapper) {
        this.workspaceService = workspaceService;
        this.interviewModel = interviewModel;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/config")
    public Map<String, Object> config() {
        return Map.of("online", interviewModel.isConfigured(), "backend", true);
    }

    @GetMapping("/workspaces")
    public List<WorkspaceSummaryDto> listWorkspaces() {
        return workspaceService.listWorkspaces();
    }

    @PostMapping("/workspaces")
    @ResponseStatus(HttpStatus.CREATED)
    public WorkspaceView createWorkspace(HttpServletRequest servletRequest) {
        CreateWorkspaceRequest request = readCreateWorkspaceRequest(servletRequest);
        return request == null ? workspaceService.createWorkspace() : workspaceService.createWorkspace(request);
    }

    @GetMapping("/workspaces/{workspaceId}")
    public WorkspaceView getWorkspace(@PathVariable String workspaceId) {
        return workspaceService.getWorkspace(workspaceId);
    }

    @GetMapping("/workspaces/{workspaceId}/sources")
    public List<SourceDto> getSources(@PathVariable String workspaceId) {
        return workspaceService.getSources(workspaceId);
    }

    @GetMapping("/workspaces/{workspaceId}/versions")
    public List<VersionSummaryDto> getVersions(@PathVariable String workspaceId) {
        return workspaceService.listVersions(workspaceId);
    }

    @PostMapping("/workspaces/{workspaceId}/versions")
    @ResponseStatus(HttpStatus.CREATED)
    public VersionSummaryDto createVersion(@PathVariable String workspaceId) {
        return workspaceService.createVersionSnapshot(workspaceId);
    }

    @PatchMapping("/workspaces/{workspaceId}")
    public WorkspaceSummaryDto renameWorkspace(
            @PathVariable String workspaceId,
            @RequestBody WorkspaceRenameRequest request
    ) {
        return workspaceService.renameWorkspace(workspaceId, request);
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

    private CreateWorkspaceRequest readCreateWorkspaceRequest(HttpServletRequest request) {
        try {
            byte[] body = request.getInputStream().readNBytes(16_385);
            if (body.length == 0 || new String(body, java.nio.charset.StandardCharsets.UTF_8).isBlank()) {
                return null;
            }
            if (body.length > 16_384) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Workspace request is too large");
            }
            return objectMapper.readValue(body, CreateWorkspaceRequest.class);
        } catch (IOException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid workspace request");
        }
    }
}
