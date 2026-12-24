package com.ideamind.mapper;

import com.ideamind.entity.WorkspaceEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;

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

    @Select("""
        SELECT * FROM ideamind_workspace
        ORDER BY updated_at DESC, created_at DESC
        """)
    List<WorkspaceEntity> findAll();

    @Select("SELECT COUNT(*) FROM ideamind_workspace")
    int countAll();

    @Select("SELECT * FROM ideamind_workspace WHERE id = #{id} FOR UPDATE")
    WorkspaceEntity lockById(String id);

    @Update("""
        UPDATE ideamind_workspace
        SET title = #{title}, automation_ready = #{automationReady},
            confirmed_version = #{confirmedVersion}, updated_at = CURRENT_TIMESTAMP
        WHERE id = #{id}
        """)
    int update(WorkspaceEntity entity);

    @Update("""
        UPDATE ideamind_workspace
        SET title = #{title}, updated_at = CURRENT_TIMESTAMP
        WHERE id = #{id}
        """)
    int rename(@Param("id") String id, @Param("title") String title);

    @Update("UPDATE ideamind_workspace SET updated_at = CURRENT_TIMESTAMP WHERE id = #{id}")
    int touch(String id);
}
