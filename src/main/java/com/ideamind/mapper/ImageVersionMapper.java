package com.ideamind.mapper;

import com.ideamind.entity.ImageVersionEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface ImageVersionMapper {
    @Insert("""
        INSERT INTO ideamind_image_version
        (id, workspace_id, version_no, status, snapshot, confirmed_at, created_at)
        VALUES (#{id}, #{workspaceId}, #{versionNo}, #{status}, #{snapshot},
                #{confirmedAt}, CURRENT_TIMESTAMP)
        """)
    int insert(ImageVersionEntity entity);

    @Select("""
        SELECT * FROM ideamind_image_version
        WHERE workspace_id = #{workspaceId}
        ORDER BY version_no DESC
        LIMIT 1
        """)
    ImageVersionEntity findLatest(String workspaceId);

    @Select("""
        SELECT * FROM ideamind_image_version
        WHERE workspace_id = #{workspaceId}
        ORDER BY version_no DESC
        """)
    List<ImageVersionEntity> findByWorkspace(String workspaceId);

    @Select("""
        SELECT * FROM ideamind_image_version
        WHERE workspace_id = #{workspaceId} AND id = #{id} AND status = 'CONFIRMED'
        """)
    ImageVersionEntity findConfirmed(@Param("workspaceId") String workspaceId, @Param("id") String id);
}
