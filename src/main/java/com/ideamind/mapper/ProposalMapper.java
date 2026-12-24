package com.ideamind.mapper;

import com.ideamind.entity.ProposalEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;

@Mapper
public interface ProposalMapper {
    @Insert("""
        INSERT INTO ideamind_proposal
        (id, workspace_id, kind, status, payload, created_at)
        VALUES (#{id}, #{workspaceId}, #{kind}, #{status}, #{payload}, CURRENT_TIMESTAMP)
        """)
    int insert(ProposalEntity entity);

    @Select("""
        SELECT * FROM ideamind_proposal
        WHERE workspace_id = #{workspaceId} AND status = 'PENDING'
        ORDER BY created_at DESC
        """)
    List<ProposalEntity> findPending(String workspaceId);

    @Select("""
        SELECT COUNT(*) FROM ideamind_proposal
        WHERE workspace_id = #{workspaceId} AND status = 'PENDING'
        """)
    int countPending(String workspaceId);

    @Select("SELECT * FROM ideamind_proposal WHERE id = #{id} AND workspace_id = #{workspaceId}")
    ProposalEntity findById(String id, String workspaceId);

    @Update("""
        UPDATE ideamind_proposal
        SET status = #{status}, resolved_at = CURRENT_TIMESTAMP,
            resolved_by_message_id = #{resolvedByMessageId}
        WHERE id = #{id} AND workspace_id = #{workspaceId}
        """)
    int resolve(ProposalEntity entity);

    @Update("""
        UPDATE ideamind_proposal
        SET payload = #{payload}
        WHERE id = #{id} AND workspace_id = #{workspaceId} AND status = 'PENDING'
        """)
    int updatePayload(ProposalEntity entity);
}
