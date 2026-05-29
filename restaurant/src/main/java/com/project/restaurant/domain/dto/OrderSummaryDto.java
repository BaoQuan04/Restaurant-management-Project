package com.project.restaurant.domain.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;
import java.util.List;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class OrderSummaryDto {

    private UUID orderId;

    private Double totalPrice;

    private OrderStatus orderStatus;

    @JsonIgnoreProperties({"password", "userId"})
    private UserDto user;
    
    // Minimal fields to prevent heavy loading while still displaying on the UI
    private List<OrderTableDto> orderTables;
}
