package com.ideamind.mapper;

import com.ideamind.entity.CommunityIdeaEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;

@Mapper
public interface CommunityIdeaMapper {
    @Insert("""
        INSERT INTO ideamind_community_idea
        (id, workspace_id, title, summary, author, topic, tags, status,
         favorite_count, fork_count, created_at, updated_at)
        VALUES (#{id}, #{workspaceId}, #{title}, #{summary}, #{author}, #{topic}, #{tags}, #{status},
                #{favoriteCount}, #{forkCount}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        """)
    int insert(CommunityIdeaEntity entity);

    @Select("""
        SELECT * FROM ideamind_community_idea
        ORDER BY updated_at DESC, created_at DESC
        """)
    List<CommunityIdeaEntity> findAll();

    @Select("SELECT * FROM ideamind_community_idea WHERE id = #{id}")
    CommunityIdeaEntity findById(String id);

    @Select("SELECT COALESCE(SUM(fork_count), 0) FROM ideamind_community_idea")
    int sumForkCount();

    @Update("""
        UPDATE ideamind_community_idea
        SET favorite_count = #{favoriteCount}, fork_count = #{forkCount}, updated_at = CURRENT_TIMESTAMP
        WHERE id = #{id}
        """)
    int updateCounts(CommunityIdeaEntity entity);
}
