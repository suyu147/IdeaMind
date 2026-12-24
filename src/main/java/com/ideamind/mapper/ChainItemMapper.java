package com.ideamind.mapper;

import com.ideamind.entity.ChainItemEntity;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;

@Mapper
public interface ChainItemMapper {
    @Insert("""
        INSERT INTO ideamind_chain_item
        (id, workspace_id, node_id, band, layer, order_index, locked,
         user_edited, user_note, insert_reason, created_at)
        VALUES (#{id}, #{workspaceId}, #{nodeId}, #{band}, #{layer}, #{orderIndex},
                #{locked}, #{userEdited}, #{userNote}, #{insertReason}, CURRENT_TIMESTAMP)
        """)
    int insert(ChainItemEntity entity);

    @Select("""
        SELECT * FROM ideamind_chain_item
        WHERE workspace_id = #{workspaceId}
        ORDER BY order_index ASC
        """)
    List<ChainItemEntity> findByWorkspace(String workspaceId);

    @Select("SELECT * FROM ideamind_chain_item WHERE node_id = #{nodeId} AND workspace_id = #{workspaceId}")
    ChainItemEntity findByNode(String nodeId, String workspaceId);

    @Update("""
        UPDATE ideamind_chain_item
        SET band = #{band}, layer = #{layer}, order_index = #{orderIndex},
            locked = #{locked}, user_edited = #{userEdited}, user_note = #{userNote},
            insert_reason = #{insertReason}
        WHERE id = #{id} AND workspace_id = #{workspaceId}
        """)
    int update(ChainItemEntity entity);

    @Delete("DELETE FROM ideamind_chain_item WHERE node_id = #{nodeId} AND workspace_id = #{workspaceId}")
    int deleteByNode(String nodeId, String workspaceId);
}
