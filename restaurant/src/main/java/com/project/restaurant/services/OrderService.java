package com.project.restaurant.services;

import com.project.restaurant.domain.dto.request.OrderStatusChangeRequest;
import com.project.restaurant.domain.entities.OrderEntity;
import org.springframework.data.domain.Page;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface OrderService {

    OrderEntity createOrder(OrderEntity orderEntity);

    List<OrderEntity> findAll();

    Page<OrderEntity> findAllPaged(int page, int size);
    Page<OrderEntity> searchOrders(com.project.restaurant.domain.enumEntity.OrderStatus status, String keyword, java.time.LocalDateTime payFrom, java.time.LocalDateTime payTo, int page, int size);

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

    Page<OrderEntity> getMyOrdersPaged(int page, int size, String sortDir,
                                        String fromDate, String toDate,
                                        com.project.restaurant.domain.enumEntity.OrderStatus status);

    /**
     * Lấy tất cả order gắn với một reservation.
     * Dùng để hiển thị lịch sử đặt món trong ProfilePage và AdminTableDetailModal.
     */
    List<OrderEntity> getOrdersByReservation(UUID reservationId);

    /**
     * Lấy order active đầu tiên của một bàn (bất kể ai tạo).
     * Dùng để FE detect order hiện có trước khi tạo mới, tránh TABLE_IS_OCCUPIED.
     */
    java.util.Optional<OrderEntity> getActiveOrderByTableName(String tableName);

    /**
     * Thanh toán CASH cho nhiều đơn hàng cùng lúc (multi-table checkout).
     * Tất cả order phải ở trạng thái PREPARE.
     * @return Map { paidCount, totalAmount, message }
     */
    Map<String, Object> bulkCheckout(List<UUID> orderIds);

    /**
     * [ADMIN] Xóa vĩnh viễn một order.
     * Nếu order đang active (PENDING / PREPARE / AWAITING_PAYMENT):
     *   hoàn nguyên ingredients, giải phóng bàn, reset validToOrder trước khi xóa.
     */
    void deleteOrder(UUID orderId);
}
