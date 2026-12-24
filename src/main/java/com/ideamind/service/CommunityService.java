package com.ideamind.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ideamind.common.ApiException;
import com.ideamind.dto.*;
import com.ideamind.entity.CommunityIdeaEntity;
import com.ideamind.entity.FavoriteEntity;
import com.ideamind.entity.SourceEntity;
import com.ideamind.mapper.CommunityIdeaMapper;
import com.ideamind.mapper.FavoriteMapper;
import com.ideamind.mapper.SourceMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class CommunityService {
    private final CommunityIdeaMapper ideaMapper;
    private final FavoriteMapper favoriteMapper;
    private final SourceMapper sourceMapper;
    private final WorkspaceService workspaceService;
    private final ProfileService profileService;
    private final ObjectMapper objectMapper;

    public CommunityService(CommunityIdeaMapper ideaMapper,
                            FavoriteMapper favoriteMapper,
                            SourceMapper sourceMapper,
                            WorkspaceService workspaceService,
                            ProfileService profileService,
                            ObjectMapper objectMapper) {
        this.ideaMapper = ideaMapper;
        this.favoriteMapper = favoriteMapper;
        this.sourceMapper = sourceMapper;
        this.workspaceService = workspaceService;
        this.profileService = profileService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<CommunityIdeaDto> list(String topic, String query, String sort) {
        String wantedTopic = clean(topic);
        String wantedQuery = clean(query).toLowerCase(Locale.ROOT);
        Comparator<CommunityIdeaEntity> comparator = "favorites".equalsIgnoreCase(sort)
                ? Comparator.comparingInt(CommunityIdeaEntity::getFavoriteCount).reversed()
                : Comparator.comparing(CommunityIdeaEntity::getUpdatedAt,
                Comparator.nullsLast(Comparator.reverseOrder()));
        return ideaMapper.findAll().stream()
                .filter(idea -> wantedTopic.isBlank() || wantedTopic.equals(idea.getTopic()))
                .filter(idea -> wantedQuery.isBlank()
                        || (idea.getTitle() + " " + Objects.toString(idea.getSummary(), "") + " "
                        + idea.getAuthor()).toLowerCase(Locale.ROOT).contains(wantedQuery))
                .sorted(comparator)
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public CommunityIdeaDto publish(CommunityIdeaCreateRequest request) {
        if (request == null || clean(request.workspaceId()).isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "workspaceId is required");
        }
        WorkspaceView workspace = workspaceService.getWorkspace(request.workspaceId());
        String title = clean(request.title()).isBlank() ? clean(workspace.title()) : clean(request.title());
        if (title.isBlank() || title.length() > 255) throw new ApiException(HttpStatus.BAD_REQUEST, "点子标题无效");
        String summary = clean(request.summary());
        if (summary.isBlank()) summary = workspace.nodes().stream()
                .filter(node -> node.active() && "项目".equals(node.type()))
                .map(NodeDto::detail).filter(Objects::nonNull).findFirst()
                .orElseGet(() -> workspace.messages().stream().filter(message -> "user".equals(message.role()))
                        .map(MessageDto::text).reduce((first, second) -> second).orElse(""));
        String topic = clean(request.topic()).isBlank() ? "生活" : clean(request.topic());
        CommunityIdeaEntity entity = new CommunityIdeaEntity();
        entity.setId(UUID.randomUUID().toString());
        entity.setWorkspaceId(workspace.id());
        entity.setTitle(title);
        entity.setSummary(summary);
        entity.setAuthor(profileService.get().name());
        entity.setTopic(topic);
        entity.setTags(writeTags(request.tags()));
        entity.setStatus(workspace.automationReady() ? "ready" : "exploring");
        ideaMapper.insert(entity);
        return toDto(ideaMapper.findById(entity.getId()));
    }

    @Transactional
    public FavoriteResultDto toggleFavorite(String ideaId) {
        CommunityIdeaEntity idea = requireIdea(ideaId);
        FavoriteEntity existing = favoriteMapper.findByIdea(ideaId);
        boolean favorited;
        if (existing == null) {
            FavoriteEntity favorite = new FavoriteEntity();
            favorite.setId(UUID.randomUUID().toString());
            favorite.setIdeaId(ideaId);
            favoriteMapper.insert(favorite);
            favorited = true;
        } else {
            favoriteMapper.deleteByIdea(ideaId);
            favorited = false;
        }
        idea.setFavoriteCount(favoriteMapper.countByIdea(ideaId));
        ideaMapper.updateCounts(idea);
        return new FavoriteResultDto(favorited, idea.getFavoriteCount());
    }

    @Transactional
    public WorkspaceView fork(String ideaId) {
        CommunityIdeaEntity idea = requireIdea(ideaId);
        String firstThought = clean(idea.getSummary()).isBlank() ? idea.getTitle() : idea.getSummary();
        String title = "来自社区 · " + idea.getTitle();
        WorkspaceView forked = workspaceService.createWorkspace(new CreateWorkspaceRequest(title, firstThought));
        String sourceMessageId = forked.messages().stream().filter(message -> "user".equals(message.role()))
                .map(MessageDto::id).reduce((first, second) -> second).orElse(null);
        if (sourceMessageId != null) {
            SourceEntity source = new SourceEntity();
            source.setId(UUID.randomUUID().toString());
            source.setWorkspaceId(forked.id());
            source.setMessageId(sourceMessageId);
            source.setKind("community");
            source.setLabel("来自社区点子");
            source.setContent(firstThought);
            sourceMapper.insert(source);
        }
        idea.setForkCount(idea.getForkCount() + 1);
        ideaMapper.updateCounts(idea);
        return workspaceService.getWorkspace(forked.id());
    }

    private CommunityIdeaEntity requireIdea(String id) {
        CommunityIdeaEntity idea = ideaMapper.findById(id);
        if (idea == null) throw new ApiException(HttpStatus.NOT_FOUND, "Community idea not found");
        return idea;
    }

    private CommunityIdeaDto toDto(CommunityIdeaEntity entity) {
        return new CommunityIdeaDto(entity.getId(), entity.getTitle(), entity.getSummary(), entity.getAuthor(),
                entity.getTopic(), readTags(entity.getTags()), entity.getStatus(), entity.getFavoriteCount(),
                entity.getForkCount(), favoriteMapper.findByIdea(entity.getId()) != null, entity.getUpdatedAt());
    }

    private String writeTags(List<String> tags) {
        if (tags == null) return "";
        return tags.stream().map(this::clean).filter(tag -> !tag.isBlank()).distinct().limit(8)
                .map(tag -> tag.replace(',', ' ')).reduce((first, second) -> first + "," + second).orElse("");
    }

    private List<String> readTags(String tags) {
        if (tags == null || tags.isBlank()) return List.of();
        return Arrays.stream(tags.split(",")).map(String::trim).filter(tag -> !tag.isBlank()).toList();
    }

    private String clean(String value) {
        return value == null ? "" : value.trim().replaceAll("\\s+", " ");
    }
}
