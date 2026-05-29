package com.project.restaurant.domain.dto.request;


import com.project.restaurant.domain.enumEntity.OrderStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class OrderStatusChangeRequest {

    private OrderStatus orderStatus;

}
