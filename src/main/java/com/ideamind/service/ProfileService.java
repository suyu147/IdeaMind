package com.ideamind.service;

import com.ideamind.common.ApiException;
import com.ideamind.dto.ProfileDto;
import com.ideamind.dto.ProfileUpdateRequest;
import com.ideamind.entity.ProfileEntity;
import com.ideamind.mapper.CommunityIdeaMapper;
import com.ideamind.mapper.FavoriteMapper;
import com.ideamind.mapper.ProfileMapper;
import com.ideamind.mapper.WorkspaceMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProfileService {
    private final ProfileMapper profileMapper;
    private final WorkspaceMapper workspaceMapper;
    private final FavoriteMapper favoriteMapper;
    private final CommunityIdeaMapper ideaMapper;

    public ProfileService(ProfileMapper profileMapper, WorkspaceMapper workspaceMapper,
                          FavoriteMapper favoriteMapper, CommunityIdeaMapper ideaMapper) {
        this.profileMapper = profileMapper;
        this.workspaceMapper = workspaceMapper;
        this.favoriteMapper = favoriteMapper;
        this.ideaMapper = ideaMapper;
    }

    @Transactional
    public ProfileDto get() {
        ProfileEntity profile = ensureProfile();
        return toDto(profile);
    }

    @Transactional
    public ProfileDto update(ProfileUpdateRequest request) {
        ProfileEntity profile = ensureProfile();
        String name = clean(request == null ? null : request.name());
        String bio = clean(request == null ? null : request.bio());
        if (name.isBlank() || name.length() > 120 || bio.length() > 500) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "个人资料无效");
        }
        profile.setName(name);
        profile.setBio(bio);
        profileMapper.update(profile);
        return toDto(profileMapper.findDefault());
    }

    private ProfileEntity ensureProfile() {
        ProfileEntity profile = profileMapper.findDefault();
        if (profile != null) return profile;
        profile = new ProfileEntity();
        profile.setId("default");
        profile.setName("我的工作区");
        profile.setBio("正在慢慢成形的创意");
        profileMapper.insert(profile);
        return profileMapper.findDefault();
    }

    private ProfileDto toDto(ProfileEntity profile) {
        return new ProfileDto(profile.getName(), profile.getBio(), profile.getUpdatedAt(),
                workspaceMapper.countAll(), favoriteMapper.countAll(), ideaMapper.sumForkCount());
    }

    private String clean(String value) {
        return value == null ? "" : value.trim().replaceAll("\\s+", " ");
    }
}
