package com.ideamind.mapper;

import com.ideamind.entity.NodeEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;

@Mapper
public interface NodeMapper {
    @Insert("""
        INSERT INTO ideamind_node
        (id, workspace_id, type, title, detail, status, source_message_id, source_kind,
         active, edited, created_at, updated_at)
        VALUES (#{id}, #{workspaceId}, #{type}, #{title}, #{detail}, #{status},
                #{sourceMessageId}, #{sourceKind}, #{active}, #{edited},
                CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        """)
    int insert(NodeEntity entity);

    @Select("""
        SELECT * FROM ideamind_node
        WHERE workspace_id = #{workspaceId}
        ORDER BY created_at ASC
        """)
    List<NodeEntity> findByWorkspace(String workspaceId);

    @Select("""
        SELECT COUNT(*) FROM ideamind_node
        WHERE workspace_id = #{workspaceId} AND active = TRUE
        """)
    int countActiveByWorkspace(String workspaceId);

    @Select("""
        SELECT detail FROM ideamind_node
        WHERE workspace_id = #{workspaceId} AND active = TRUE AND type = '项目'
        ORDER BY created_at ASC
        LIMIT 1
        """)
    String findRootDetail(String workspaceId);

    @Select("SELECT * FROM ideamind_node WHERE id = #{id} AND workspace_id = #{workspaceId}")
    NodeEntity findById(String id, String workspaceId);

    @Update("""
        UPDATE ideamind_node
        SET type = #{type}, title = #{title}, detail = #{detail}, status = #{status},
            source_message_id = #{sourceMessageId}, source_kind = #{sourceKind},
            active = #{active}, edited = #{edited}, updated_at = CURRENT_TIMESTAMP
        WHERE id = #{id} AND workspace_id = #{workspaceId}
        """)
    int update(NodeEntity entity);
}
