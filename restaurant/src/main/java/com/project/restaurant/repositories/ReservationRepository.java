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
                "WHERE rt.table.tableName = :tableName " +
                "AND r.reservationStatus = com.project.restaurant.domain.enumEntity.ReservationStatus.ARRIVED")
        java.util.Optional<ReservationEntity> findArrivedByTableName(
                @Param("tableName") String tableName);

        @Query("SELECT DISTINCT r FROM ReservationEntity r " +
                "JOIN r.reservationTables rt " +
                "WHERE rt.table.tableId IN :tableIds " +
                "AND r.reservationStatus = :status")
        List<ReservationEntity> findByTableIdsAndStatus(
                @Param("tableIds") List<UUID> tableIds,
                @Param("status") ReservationStatus status);

        @Query("SELECT DISTINCT r FROM ReservationEntity r " +
                "JOIN r.reservationTables rt " +
                "WHERE rt.table.tableId IN :tableIds " +
                "AND r.reservationStatus IN :statuses")
        List<ReservationEntity> findByTableIdsAndStatusIn(
                @Param("tableIds") List<UUID> tableIds,
                @Param("statuses") List<ReservationStatus> statuses);

        @Query("SELECT r FROM ReservationEntity r " +
                "WHERE r.user.userName = :userName " +
                "AND (:status IS NULL OR r.reservationStatus = :status) " +
                "AND (:useFrom = false OR r.startTime >= :fromDate) " +
                "AND (:useTo   = false OR r.startTime <= :toDate)")
        Page<ReservationEntity> findByUserNamePaged(
                @Param("userName") String userName,
                @Param("status")   ReservationStatus status,
                @Param("useFrom")  boolean useFrom,
                @Param("fromDate") LocalDateTime fromDate,
                @Param("useTo")    boolean useTo,
                @Param("toDate")   LocalDateTime toDate,
                Pageable pageable);
}
