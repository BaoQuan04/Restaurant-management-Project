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

    /** Tìm tất cả giao dịch theo user */
    List<TransactionEntity> findByUser_UserID(UUID userId);

    /** Tìm giao dịch PENDING gần nhất của một đơn hàng */
    Optional<TransactionEntity> findFirstByOrder_OrderIdOrderByPaymentTimeDesc(UUID orderId);
}
