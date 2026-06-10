package com.project.restaurant.domain.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import com.project.restaurant.domain.enumEntity.PaymentMethod;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class OrderDto {

    private UUID orderId;

    private Double totalPrice;

    private OrderStatus orderStatus;

    private LocalDateTime createdAt;

    // Convenience fields populated in list view (từ transaction gần nhất)
    private PaymentMethod paymentMethod;
    private LocalDateTime paymentTime;

    // ===============FK====================
    private List<OrderItemDto> items;

    @JsonIgnoreProperties({"password", "userId"})
    private UserDto user;

    private List<OrderTableDto> orderTables;

    private List<TransactionDto> transactions;

    // null với walk-in order; có giá trị khi order được tạo từ reservation
    private UUID reservationId;
}
