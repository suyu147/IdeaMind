package com.ideamind.mapper;

import com.ideamind.entity.SourceEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface SourceMapper {
    @Insert("""
        INSERT INTO ideamind_source
        (id, workspace_id, message_id, kind, label, content, uri, created_at)
        VALUES (#{id}, #{workspaceId}, #{messageId}, #{kind}, #{label}, #{content}, #{uri}, CURRENT_TIMESTAMP)
        """)
    int insert(SourceEntity entity);

    @Select("""
        SELECT * FROM ideamind_source
        WHERE workspace_id = #{workspaceId}
        ORDER BY created_at ASC
        """)
    List<SourceEntity> findByWorkspace(String workspaceId);
}
