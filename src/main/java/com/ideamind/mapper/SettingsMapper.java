package com.ideamind.mapper;

import com.ideamind.entity.SettingsEntity;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface SettingsMapper {
    @Insert("""
        INSERT INTO ideamind_settings
        (id, tone, style, default_view, show_source, visibility, precheck, updated_at)
        VALUES (#{id}, #{tone}, #{style}, #{defaultView}, #{showSource}, #{visibility}, #{precheck}, CURRENT_TIMESTAMP)
        """)
    int insert(SettingsEntity entity);

    @Select("SELECT * FROM ideamind_settings WHERE id = 'default'")
    SettingsEntity findDefault();

    @Update("""
        UPDATE ideamind_settings
        SET tone = #{tone}, style = #{style}, default_view = #{defaultView}, show_source = #{showSource},
            visibility = #{visibility}, precheck = #{precheck}, updated_at = CURRENT_TIMESTAMP
        WHERE id = 'default'
        """)
    int update(SettingsEntity entity);
}
