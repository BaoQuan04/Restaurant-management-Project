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

    @org.springframework.data.jpa.repository.Query(
        "SELECT o FROM OrderEntity o " +
        "WHERE o.user.userName = :userName " +
        "AND (:status IS NULL OR o.orderStatus = :status) " +
        "AND (:useFrom = false OR o.createdAt >= :fromDate) " +
        "AND (:useTo   = false OR o.createdAt <= :toDate)"
    )
    org.springframework.data.domain.Page<OrderEntity> findMyOrdersPaged(
        @org.springframework.data.repository.query.Param("userName") String userName,
        @org.springframework.data.repository.query.Param("status")   com.project.restaurant.domain.enumEntity.OrderStatus status,
        @org.springframework.data.repository.query.Param("useFrom")  boolean useFrom,
        @org.springframework.data.repository.query.Param("fromDate") java.time.LocalDateTime fromDate,
        @org.springframework.data.repository.query.Param("useTo")    boolean useTo,
        @org.springframework.data.repository.query.Param("toDate")   java.time.LocalDateTime toDate,
        org.springframework.data.domain.Pageable pageable);

    // Tất cả order của một reservation (kể cả PAID / CANCELLED)
    List<OrderEntity> findByReservation_ReservationId(UUID reservationId);

    // Order đang active (chưa kết thúc) của một reservation.
    // Dùng để tìm lại order khi FE reload trang mà không mất context.
    List<OrderEntity> findByReservation_ReservationIdAndOrderStatusNotIn(
            UUID reservationId, List<OrderStatus> terminalStatuses);

    // Kiểm tra bàn có đơn hàng đang active không (để block tạo đơn mới trên bàn đó).
    boolean existsByOrderTables_Table_TableIdAndOrderStatusIn(UUID tableId, List<OrderStatus> statuses);

    // Lấy order active đầu tiên của một bàn (bất kể ai tạo) — dùng để tránh tạo duplicate.
    @org.springframework.data.jpa.repository.Query(
        "SELECT DISTINCT o FROM OrderEntity o " +
        "JOIN o.orderTables ot " +
        "WHERE ot.table.tableName = :tableName " +
        "AND o.orderStatus IN :statuses"
    )
    java.util.Optional<OrderEntity> findFirstActiveByTableName(
        @org.springframework.data.repository.query.Param("tableName") String tableName,
        @org.springframework.data.repository.query.Param("statuses") List<OrderStatus> statuses);

    @org.springframework.data.jpa.repository.Query(
        "SELECT DISTINCT o FROM OrderEntity o " +
        "LEFT JOIN o.user u " +
        "LEFT JOIN o.orderTables ot " +
        "LEFT JOIN ot.table t " +
        "WHERE (:status IS NULL OR o.orderStatus = :status) " +
        "AND (:keyword IS NULL OR :keyword = '' " +
        "OR LOWER(u.userName) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
        "OR LOWER(t.tableName) LIKE LOWER(CONCAT('%', :keyword, '%'))) " +
        "AND (:usePayFrom = false OR EXISTS (" +
        "  SELECT 1 FROM TransactionEntity tx WHERE tx.order = o AND tx.paymentTime >= :payFrom)) " +
        "AND (:usePayTo = false OR EXISTS (" +
        "  SELECT 1 FROM TransactionEntity tx WHERE tx.order = o AND tx.paymentTime <= :payTo))"
    )
    org.springframework.data.domain.Page<OrderEntity> searchOrders(
        @org.springframework.data.repository.query.Param("status") com.project.restaurant.domain.enumEntity.OrderStatus status,
        @org.springframework.data.repository.query.Param("keyword") String keyword,
        @org.springframework.data.repository.query.Param("usePayFrom") boolean usePayFrom,
        @org.springframework.data.repository.query.Param("payFrom") java.time.LocalDateTime payFrom,
        @org.springframework.data.repository.query.Param("usePayTo") boolean usePayTo,
        @org.springframework.data.repository.query.Param("payTo") java.time.LocalDateTime payTo,
        org.springframework.data.domain.Pageable pageable
    );
}
