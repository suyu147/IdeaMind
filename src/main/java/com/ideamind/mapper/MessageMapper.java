package com.ideamind.mapper;

import com.ideamind.entity.MessageEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface MessageMapper {
    @Insert("""
        INSERT INTO ideamind_message
        (id, workspace_id, turn_no, role, content, choices, multi, created_at)
        VALUES (#{id}, #{workspaceId}, #{turnNo}, #{role}, #{content}, #{choices}, #{multi}, CURRENT_TIMESTAMP)
        """)
    int insert(MessageEntity entity);

    @Select("""
        SELECT * FROM ideamind_message
        WHERE workspace_id = #{workspaceId}
        ORDER BY turn_no ASC, created_at ASC
        """)
    List<MessageEntity> findByWorkspace(String workspaceId);

    @Select("SELECT COALESCE(MAX(turn_no), 0) FROM ideamind_message WHERE workspace_id = #{workspaceId}")
    int maxTurnNo(String workspaceId);

    @Select("""
        SELECT content FROM ideamind_message
        WHERE workspace_id = #{workspaceId} AND role = 'user'
        ORDER BY turn_no DESC, created_at DESC
        LIMIT 1
        """)
    String findLatestUserContent(String workspaceId);
}
