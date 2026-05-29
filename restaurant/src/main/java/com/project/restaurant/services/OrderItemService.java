package com.project.restaurant.services;

import com.project.restaurant.domain.entities.OrderItemEntity;

import java.util.UUID;

public interface OrderItemService {
    OrderItemEntity createOrderItem(OrderItemEntity orderItemEntity, UUID orderId, UUID productId);
}
