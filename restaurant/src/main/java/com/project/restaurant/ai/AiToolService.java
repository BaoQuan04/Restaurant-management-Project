package com.project.restaurant.ai;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

@Service
public class AiToolService {

    @Autowired
    @Qualifier("aiJdbcTemplate")
    private JdbcTemplate jdbc;

    /**
     * Tool 1: tìm bàn còn trống theo ngày / giờ / số người tối thiểu.
     * Query trên ai_public.available_tables + ai_public.booked_slots.
     *
     * LƯU Ý kiểu dữ liệu: nếu start_time/end_time trong DB là TIME (không phải TIMESTAMP),
     * đổi LocalDateTime → LocalTime và cast ?::time thay vì ?::timestamp.
     */
    public List<Map<String, Object>> getAvailableSlots(String date, String time, Integer minSeats) {
        LocalDate safeDate = parseSafeDate(date);
        LocalTime safeTime = parseSafeTime(time);
        int safeSeats = parseSafeSeats(minSeats);

        LocalDateTime startDT = LocalDateTime.of(safeDate, safeTime);
        LocalDateTime endDT   = startDT.plusHours(2);

        String sql = """
            SELECT t.table_name, t.table_type, t.slot_count, t.additional_fee
            FROM ai_public.available_tables t
            WHERE t.slot_count >= ?
              AND NOT EXISTS (
                  SELECT 1
                  FROM ai_public.booked_slots b
                  WHERE b.table_name    = t.table_name
                    AND b.reserved_date = ?::date
                    AND b.start_time    < ?::timestamp
                    AND b.end_time      > ?::timestamp
              )
            ORDER BY t.slot_count ASC, t.additional_fee ASC, t.table_name ASC
            """;

        return jdbc.queryForList(sql, safeSeats, safeDate, endDT, startDT);
    }

    /** Tool 2: danh sách món ăn, lọc theo category và giới hạn số lượng */
    public List<Map<String, Object>> getMenuItems(String category, Integer limit) {
        String safeCategory = null;
        if (category != null && !category.isBlank()) {
            safeCategory = category.trim().toUpperCase();
            if (!List.of("FOOD", "DRINK", "DESSERT").contains(safeCategory))
                throw new IllegalArgumentException("Invalid category: " + safeCategory);
        }

        int safeLimit = (limit != null) ? Math.max(1, Math.min(limit, 50)) : 50;

        if (safeCategory != null) {
            return jdbc.queryForList(
                "SELECT * FROM ai_public.menu_items WHERE category_type = ? LIMIT ?",
                safeCategory, safeLimit);
        }
        return jdbc.queryForList("SELECT * FROM ai_public.menu_items LIMIT ?", safeLimit);
    }

    /** Tool 3: tổng quan bàn theo loại (STANDARD / SPECIAL / VIP) */
    public List<Map<String, Object>> getTableSummary(String tableType) {
        if (tableType != null && !tableType.isBlank()) {
            String safe = tableType.trim().toUpperCase();
            if (!List.of("STANDARD", "SPECIAL", "VIP").contains(safe))
                throw new IllegalArgumentException("Invalid table type: " + safe);
            return jdbc.queryForList(
                "SELECT * FROM ai_public.table_summary WHERE UPPER(table_type) = ?", safe);
        }
        return jdbc.queryForList("SELECT * FROM ai_public.table_summary");
    }

    /** Tool 4: top món phổ biến nhất */
    public List<Map<String, Object>> getPopularDishes(Integer limit) {
        int safeLimit = (limit != null) ? Math.max(1, Math.min(limit, 10)) : 5;
        return jdbc.queryForList("SELECT * FROM ai_public.popular_dishes LIMIT ?", safeLimit);
    }

    /** Tool 5: danh sách category */
    public List<Map<String, Object>> getFoodCategories() {
        return jdbc.queryForList("SELECT * FROM ai_public.food_categories");
    }

    // ── Validation helpers ───────────────────────────────────────────────────

    private LocalDate parseSafeDate(String date) {
        if (date == null || date.isBlank())
            throw new IllegalArgumentException("Date is required");
        LocalDate safeDate = LocalDate.parse(date.trim());
        LocalDate today   = LocalDate.now();
        if (safeDate.isBefore(today) || safeDate.isAfter(today.plusDays(14)))
            throw new IllegalArgumentException("Date must be within the next 14 days");
        return safeDate;
    }

    private LocalTime parseSafeTime(String time) {
        if (time == null || time.isBlank())
            throw new IllegalArgumentException("Time is required");
        return LocalTime.parse(time.trim());
    }

    private int parseSafeSeats(Integer minSeats) {
        if (minSeats == null || minSeats < 1 || minSeats > 20)
            throw new IllegalArgumentException("minSeats must be between 1 and 20");
        return minSeats;
    }
}
