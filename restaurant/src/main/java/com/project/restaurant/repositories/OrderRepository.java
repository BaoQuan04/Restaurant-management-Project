package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface OrderRepository extends JpaRepository<OrderEntity, UUID> {
    List<OrderEntity> findByUser_UserName(String userName);

    // Tất cả order của một reservation (kể cả PAID / CANCELLED)
    List<OrderEntity> findByReservation_ReservationId(UUID reservationId);

    // Order đang active (chưa kết thúc) của một reservation.
    // Dùng để tìm lại order khi FE reload trang mà không mất context.
    List<OrderEntity> findByReservation_ReservationIdAndOrderStatusNotIn(
            UUID reservationId, List<OrderStatus> terminalStatuses);

    @org.springframework.data.jpa.repository.Query(
        "SELECT DISTINCT o FROM OrderEntity o " +
        "LEFT JOIN o.user u " +
        "LEFT JOIN o.orderTables ot " +
        "LEFT JOIN ot.table t " +
        "WHERE (:status IS NULL OR o.orderStatus = :status) " +
        "AND (:keyword IS NULL OR :keyword = '' " +
        "OR LOWER(u.userName) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
        "OR LOWER(t.tableName) LIKE LOWER(CONCAT('%', :keyword, '%')))"
    )
    org.springframework.data.domain.Page<OrderEntity> searchOrders(
        @org.springframework.data.repository.query.Param("status") com.project.restaurant.domain.enumEntity.OrderStatus status,
        @org.springframework.data.repository.query.Param("keyword") String keyword,
        org.springframework.data.domain.Pageable pageable
    );
}
