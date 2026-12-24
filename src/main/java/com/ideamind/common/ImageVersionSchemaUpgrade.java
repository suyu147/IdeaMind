package com.ideamind.common;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
@DependsOnDatabaseInitialization
class ImageVersionSchemaUpgrade {
    private final JdbcTemplate jdbcTemplate;

    ImageVersionSchemaUpgrade(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostConstruct
    void widenSnapshotColumn() {
        jdbcTemplate.execute((ConnectionCallback<Void>) connection -> {
            var metadata = connection.getMetaData();
            if (!"MySQL".equals(metadata.getDatabaseProductName())) return null;

            boolean legacyColumn;
            try (var columns = metadata.getColumns(connection.getCatalog(), null,
                    "ideamind_image_version", "snapshot")) {
                legacyColumn = columns.next() && "TEXT".equalsIgnoreCase(columns.getString("TYPE_NAME"));
            }
            if (legacyColumn) {
                try (var statement = connection.createStatement()) {
                    statement.executeUpdate("ALTER TABLE ideamind_image_version MODIFY COLUMN snapshot LONGTEXT NOT NULL");
                }
            }
            return null;
        });
    }
}
