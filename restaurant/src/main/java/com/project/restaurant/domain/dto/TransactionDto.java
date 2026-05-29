package com.project.restaurant.domain.dto;

import com.project.restaurant.domain.enumEntity.PaymentMethod;
import com.project.restaurant.domain.enumEntity.TransactionStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class TransactionDto {

    private UUID transactionId;

    private Double amount;

    private PaymentMethod paymentMethod;

    private LocalDateTime paymentTime;

    private TransactionStatus transactionStatus;

    private String momoTransactionId;

    private String momoRequestId;

    // FK ids (không nhúng toàn bộ entity để tránh circular)
    private UUID orderId;

    private UUID userId;

    private String userName;
}
