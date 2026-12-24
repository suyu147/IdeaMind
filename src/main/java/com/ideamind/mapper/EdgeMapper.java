package com.ideamind.mapper;

import com.ideamind.entity.EdgeEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface EdgeMapper {
    @Insert("""
        INSERT INTO ideamind_edge
        (id, workspace_id, from_node_id, to_node_id, relation, created_at)
        VALUES (#{id}, #{workspaceId}, #{fromNodeId}, #{toNodeId}, #{relation}, CURRENT_TIMESTAMP)
        """)
    int insert(EdgeEntity entity);

    @Select("""
        SELECT * FROM ideamind_edge
        WHERE workspace_id = #{workspaceId}
        ORDER BY created_at ASC
        """)
    List<EdgeEntity> findByWorkspace(String workspaceId);
}
