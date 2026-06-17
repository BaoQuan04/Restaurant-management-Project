package com.project.restaurant.services;

import com.project.restaurant.domain.dto.request.MomoIpnRequest;
import com.project.restaurant.domain.dto.response.MomoPaymentResponse;

import java.util.List;
import java.util.UUID;

public interface MomoPaymentService {

    /**
     * Khởi tạo link thanh toán MoMo cho đơn hàng.
     * Đơn hàng phải có paymentMethod = MOMO và đang ở trạng thái PENDING hoặc PREPARE.
     * Sau khi tạo thành công, trạng thái đơn hàng chuyển sang AWAITING_PAYMENT.
     *
     * @param orderId ID đơn hàng cần thanh toán
     * @return Response chứa payUrl, deeplink, qrCodeUrl từ MoMo
     */
    MomoPaymentResponse initPayment(UUID orderId);

    /**
     * Khởi tạo link thanh toán MoMo cho TOÀN BỘ đơn của một reservation nhiều bàn
     * (thanh toán bill tổng). Tất cả order phải đang PREPARE, và người gọi phải là
     * chủ reservation (hoặc admin) — dùng chung rule với bulkCheckout (CASH).
     * Amount = tổng totalPrice của tất cả order trong nhóm.
     *
     * @param orderIds danh sách order cần thanh toán cùng lúc
     * @return Response chứa payUrl, deeplink, qrCodeUrl từ MoMo
     */
    MomoPaymentResponse initBulkPayment(List<UUID> orderIds);

    /**
     * Xử lý IPN callback từ MoMo sau khi người dùng thanh toán.
     * Xác minh chữ ký signature, sau đó cập nhật trạng thái đơn hàng:
     * - resultCode == 0 → PAID
     * - resultCode != 0 → Hoàn tác về PREPARE
     *
     * @param ipnRequest Dữ liệu callback từ MoMo
     */
    void handleIpnCallback(MomoIpnRequest ipnRequest);
}
