package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.project.restaurant.domain.enumEntity.PaymentMethod;
import com.project.restaurant.domain.enumEntity.TransactionStatus;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "transactions")
@SQLDelete(sql = "UPDATE transactions SET is_deleted = extract(epoch from now()) * 1000 WHERE transaction_id = ?")
@SQLRestriction("is_deleted = 0")
public class TransactionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "transaction_id")
    private UUID transactionId;

    @Column(name = "amount")
    private Double amount;

    @Column(name = "payment_method")
    @Enumerated(EnumType.STRING)
    private PaymentMethod paymentMethod;

    @Column(name = "payment_time")
    private LocalDateTime paymentTime;

    @Column(name = "transaction_status")
    @Enumerated(EnumType.STRING)
    private TransactionStatus transactionStatus;

    /** ID giao dịch do MoMo cấp sau khi thanh toán thành công (nullable với CASH) */
    @Column(name = "momo_transaction_id")
    private String momoTransactionId;

    /** RequestId / momoOrderId đã gửi sang MoMo lúc khởi tạo (nullable với CASH) */
    @Column(name = "momo_request_id")
    private String momoRequestId;

    // ====================== Relationships ======================

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", nullable = false)
    @JsonBackReference("order-transactions")
    private OrderEntity order;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    @JsonBackReference("user-transactions")
    private UserEntity user;

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;
}
