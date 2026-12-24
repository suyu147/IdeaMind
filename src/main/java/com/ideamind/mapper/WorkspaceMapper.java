package com.ideamind.mapper;

import com.ideamind.entity.WorkspaceEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface WorkspaceMapper {
    @Insert("""
        INSERT INTO ideamind_workspace
        (id, title, automation_ready, confirmed_version, created_at, updated_at)
        VALUES (#{id}, #{title}, #{automationReady}, #{confirmedVersion}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        """)
    int insert(WorkspaceEntity entity);

    @Select("SELECT * FROM ideamind_workspace WHERE id = #{id}")
    WorkspaceEntity findById(String id);

    @Select("SELECT * FROM ideamind_workspace WHERE id = #{id} FOR UPDATE")
    WorkspaceEntity lockById(String id);

    @Update("""
        UPDATE ideamind_workspace
        SET title = #{title}, automation_ready = #{automationReady},
            confirmed_version = #{confirmedVersion}, updated_at = CURRENT_TIMESTAMP
        WHERE id = #{id}
        """)
    int update(WorkspaceEntity entity);
}
