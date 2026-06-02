package com.project.restaurant.services;

import com.project.restaurant.domain.dto.request.OrderStatusChangeRequest;
import com.project.restaurant.domain.entities.OrderEntity;
import org.springframework.data.domain.Page;

import java.util.List;
import java.util.UUID;

public interface OrderService {

    OrderEntity createOrder(OrderEntity orderEntity);

    List<OrderEntity> findAll();

    Page<OrderEntity> findAllPaged(int page, int size);
    Page<OrderEntity> searchOrders(com.project.restaurant.domain.enumEntity.OrderStatus status, String keyword, int page, int size);

    OrderEntity findOne(UUID orderId);


    OrderEntity changeStatus(UUID orderId, OrderStatusChangeRequest request);

    /**
     * Xử lý khi MoMo xác nhận thanh toán thành công (gọi từ MomoPaymentService).
     * Giải phóng bàn, cập nhật reservation, cho phép user đặt hàng tiếp.
     */
    OrderEntity processMomoPaymentSuccess(UUID orderId, String momoTransId);

    /**
     * Hoàn tác khi MoMo thông báo thanh toán thất bại.
     * Chuyển trạng thái đơn hàng về PREPARE để có thể thử lại.
     */
    void processMomoPaymentFailed(UUID orderId);

    List<OrderEntity> getMyOrders();

    /**
     * Lấy tất cả order gắn với một reservation.
     * Dùng để hiển thị lịch sử đặt món trong ProfilePage và AdminTableDetailModal.
     */
    List<OrderEntity> getOrdersByReservation(UUID reservationId);
}
