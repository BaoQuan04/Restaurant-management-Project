package com.project.restaurant.services;

import com.project.restaurant.domain.dto.request.MomoIpnRequest;
import com.project.restaurant.domain.dto.response.MomoPaymentResponse;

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
     * Xử lý IPN callback từ MoMo sau khi người dùng thanh toán.
     * Xác minh chữ ký signature, sau đó cập nhật trạng thái đơn hàng:
     * - resultCode == 0 → PAID
     * - resultCode != 0 → Hoàn tác về PREPARE
     *
     * @param ipnRequest Dữ liệu callback từ MoMo
     */
    void handleIpnCallback(MomoIpnRequest ipnRequest);
}
