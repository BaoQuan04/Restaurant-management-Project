package com.project.restaurant.configuration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Chạy các lệnh migration SQL cần thiết khi ứng dụng khởi động.
 *
 * Lý do cần class này:
 *   Hibernate's ddl-auto=update KHÔNG tự động thay đổi kiểu cột đã tồn tại
 *   (ví dụ: VARCHAR(255) → TEXT). Class này thực hiện ALTER TABLE trực tiếp
 *   qua JdbcTemplate để đảm bảo cột image_url có kiểu TEXT, cho phép lưu
 *   ảnh dạng Base64 (thường dài hàng trăm ký tự, vượt quá giới hạn 255).
 */
@Component
public class DatabaseMigration implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DatabaseMigration.class);

    private final JdbcTemplate jdbcTemplate;

    public DatabaseMigration(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        migrateImageUrlColumn();
        migrateAvatarUrlColumn();
    }

    /**
     * Đổi kiểu cột image_url trong bảng products từ VARCHAR(255) sang TEXT.
     * Lệnh này an toàn để chạy nhiều lần vì PostgreSQL sẽ bỏ qua nếu
     * cột đã có kiểu TEXT.
     */
    private void migrateImageUrlColumn() {
        try {
            // Kiểm tra kiểu cột hiện tại trong information_schema
            String currentType = jdbcTemplate.queryForObject(
                "SELECT data_type FROM information_schema.columns " +
                "WHERE table_name = 'products' AND column_name = 'image_url'",
                String.class
            );

            if (currentType != null && currentType.toLowerCase().contains("character")) {
                // Cột đang là VARCHAR → đổi sang TEXT
                jdbcTemplate.execute(
                    "ALTER TABLE products ALTER COLUMN image_url TYPE TEXT"
                );
                log.info("[DatabaseMigration] Đã chuyển đổi cột image_url từ {} sang TEXT thành công.", currentType);
            } else {
                log.info("[DatabaseMigration] Cột image_url đã có kiểu '{}', không cần migration.", currentType);
            }
        } catch (Exception e) {
            log.warn("[DatabaseMigration] Không thể thực hiện migration cột image_url: {}", e.getMessage());
        }
    }

    /**
     * Đổi kiểu cột avatar_url trong bảng users từ VARCHAR(255) sang TEXT.
     */
    private void migrateAvatarUrlColumn() {
        try {
            // Kiểm tra kiểu cột hiện tại trong information_schema
            String currentType = jdbcTemplate.queryForObject(
                "SELECT data_type FROM information_schema.columns " +
                "WHERE table_name = 'users' AND column_name = 'avatar_url'",
                String.class
            );

            if (currentType != null && currentType.toLowerCase().contains("character")) {
                // Cột đang là VARCHAR → đổi sang TEXT
                jdbcTemplate.execute(
                    "ALTER TABLE users ALTER COLUMN avatar_url TYPE TEXT"
                );
                log.info("[DatabaseMigration] Đã chuyển đổi cột avatar_url từ {} sang TEXT thành công.", currentType);
            } else {
                log.info("[DatabaseMigration] Cột avatar_url đã có kiểu '{}', không cần migration.", currentType);
            }
        } catch (Exception e) {
            log.warn("[DatabaseMigration] Không thể thực hiện migration cột avatar_url: {}", e.getMessage());
        }
    }
}
