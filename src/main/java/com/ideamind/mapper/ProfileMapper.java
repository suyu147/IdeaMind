package com.ideamind.mapper;

import com.ideamind.entity.ProfileEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface ProfileMapper {
    @Insert("""
        INSERT INTO ideamind_profile (id, name, bio, updated_at)
        VALUES (#{id}, #{name}, #{bio}, CURRENT_TIMESTAMP)
        """)
    int insert(ProfileEntity entity);

    @Select("SELECT * FROM ideamind_profile WHERE id = 'default'")
    ProfileEntity findDefault();

    @Update("""
        UPDATE ideamind_profile SET name = #{name}, bio = #{bio}, updated_at = CURRENT_TIMESTAMP
        WHERE id = 'default'
        """)
    int update(ProfileEntity entity);
}
