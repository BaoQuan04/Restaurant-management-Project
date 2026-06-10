package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.TransactionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TransactionRepository extends JpaRepository<TransactionEntity, UUID> {

    /** Tìm tất cả giao dịch theo đơn hàng */
    List<TransactionEntity> findByOrder_OrderId(UUID orderId);

    /** Batch fetch tất cả giao dịch cho nhiều đơn hàng cùng lúc (tránh N+1) */
    List<TransactionEntity> findByOrder_OrderIdIn(List<UUID> orderIds);

    /** Tìm tất cả giao dịch theo user */
    List<TransactionEntity> findByUser_UserID(UUID userId);

    /**
     * [FIX BUG-5] Find the most recent PENDING transaction for an order.
     * Original derived-query sorted by paymentTime DESC, but paymentTime is NULL
     * for PENDING rows — causing some databases to return a FAILED transaction.
     * Using a JPQL query with explicit PENDING filter and sort by transactionId
     * ensures we always return the correct row regardless of DB null-sort behaviour.
     */
    @org.springframework.data.jpa.repository.Query(
            "SELECT t FROM TransactionEntity t " +
            "WHERE t.order.orderId = :orderId " +
            "AND t.transactionStatus = com.project.restaurant.domain.enumEntity.TransactionStatus.PENDING " +
            "ORDER BY t.transactionId DESC LIMIT 1")
    Optional<TransactionEntity> findFirstByOrder_OrderIdOrderByPaymentTimeDesc(
            @org.springframework.data.repository.query.Param("orderId") UUID orderId);
}
