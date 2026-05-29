package com.project.restaurant.domain.enumEntity;

public enum OrderStatus {
    PENDING,            // Chờ xác nhận
    PREPARE,            // Xác nhận đơn hàng, đang nấu ăn
    AWAITING_PAYMENT,   // Đã tạo link MoMo, chờ người dùng thanh toán
    CANCELLED,          // Hủy đơn hàng
    PAID,               // Đơn hàng đã được thanh toán
}
