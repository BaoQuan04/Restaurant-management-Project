package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.ReservationEntity;
import com.project.restaurant.domain.enumEntity.ReservationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface ReservationRepository extends JpaRepository<ReservationEntity, UUID> {

        @Query("SELECT COUNT(rt) FROM ReservationTableEntity rt " +
                        "JOIN rt.reservation r " +
                        "WHERE rt.table.tableId IN :tableIds " +
                        "AND r.reservationStatus IN :activeStatuses " +
                        "AND :startTime < r.endTime " +
                        "AND :endTime > r.startTime")
        Long countOverlappingReservation(
                        @Param("tableIds") List<UUID> tableIds,
                        @Param("startTime") LocalDateTime startTime,
                        @Param("endTime") LocalDateTime endTime,
                        @Param("activeStatuses") List<ReservationStatus> activeStatuses);

        List<ReservationEntity> findAllByReservationStatusAndStartTimeBefore(
                ReservationStatus status, LocalDateTime startTime
        );

        List<ReservationEntity> findByUser_UserName(String userName);

        @Query("SELECT DISTINCT r FROM ReservationEntity r " +
                "JOIN r.reservationTables rt " +
                "WHERE rt.table.tableName = :tableName " +
                "AND r.startTime >= :startOfDay " +
                "AND r.startTime < :endOfDay " +
                "AND r.reservationStatus NOT IN :excludedStatuses")
        List<ReservationEntity> findByTableNameAndDate(
                @Param("tableName") String tableName,
                @Param("startOfDay") LocalDateTime startOfDay,
                @Param("endOfDay") LocalDateTime endOfDay,
                @Param("excludedStatuses") List<ReservationStatus> excludedStatuses);

        @Query("SELECT DISTINCT r FROM ReservationEntity r " +
                "JOIN r.reservationTables rt " +
                "WHERE rt.table.tableId IN :tableIds " +
                "AND r.reservationStatus = :status")
        List<ReservationEntity> findByTableIdsAndStatus(
                @Param("tableIds") List<UUID> tableIds,
                @Param("status") ReservationStatus status);

        /**
         * Lấy reservation của user có phân trang, sắp xếp mới nhất trước.
         * Nếu startOfDay/endOfDay null → không lọc theo ngày (lấy tất cả).
         * Dùng cho GET /reservations/my?page=&size=&date= của customer.
         */
        /**
         * Không có ORDER BY cứng — thứ tự do Pageable.sort quyết định.
         * Gọi với PageRequest.of(page, size, Sort.by(direction, "startTime")).
         */
        @Query("SELECT r FROM ReservationEntity r " +
                "WHERE r.user.userName = :userName " +
                "AND (:startOfDay IS NULL OR r.startTime >= :startOfDay) " +
                "AND (:endOfDay IS NULL OR r.startTime < :endOfDay)")
        Page<ReservationEntity> findByUserNamePaged(
                @Param("userName") String userName,
                @Param("startOfDay") LocalDateTime startOfDay,
                @Param("endOfDay") LocalDateTime endOfDay,
                Pageable pageable);
}
