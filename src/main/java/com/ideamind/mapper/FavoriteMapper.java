package com.ideamind.mapper;

import com.ideamind.entity.FavoriteEntity;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface FavoriteMapper {
    @Insert("""
        INSERT INTO ideamind_favorite (id, idea_id, created_at)
        VALUES (#{id}, #{ideaId}, CURRENT_TIMESTAMP)
        """)
    int insert(FavoriteEntity entity);

    @Delete("DELETE FROM ideamind_favorite WHERE idea_id = #{ideaId}")
    int deleteByIdea(String ideaId);

    @Select("SELECT * FROM ideamind_favorite WHERE idea_id = #{ideaId}")
    FavoriteEntity findByIdea(String ideaId);

    @Select("SELECT COUNT(*) FROM ideamind_favorite")
    int countAll();

    @Select("SELECT COUNT(*) FROM ideamind_favorite WHERE idea_id = #{ideaId}")
    int countByIdea(String ideaId);
}
