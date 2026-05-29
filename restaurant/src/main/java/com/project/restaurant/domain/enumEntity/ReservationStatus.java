package com.project.restaurant.domain.enumEntity;

public enum ReservationStatus {
    PENDING,    // Chờ nhà hàng xác nhận đơn đặt bàn
    CONFIRMED,  // Nhà hàng đã xác nhận giữ chỗ
    ARRIVED,    // Khách đã đến nhận bàn (Đang ngồi dùng bữa)
    COMPLETED,  // Khách đã dùng xong và rời đi
    CANCELLED,  // Khách chủ động hủy hoặc nhà hàng hủy
    NO_SHOW,    // Khách không đến mà không báo trước
    EXPIRED     // Quá giờ giữ chỗ mà khách chưa check-in
}
