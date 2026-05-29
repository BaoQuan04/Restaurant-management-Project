package com.project.restaurant.domain.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO nhận IPN (Instant Payment Notification) callback từ MoMo.
 * MoMo sẽ gọi POST đến endpoint /payment/momo/ipn sau khi người dùng thanh toán xong.
 * resultCode == 0 → thanh toán thành công.
 * resultCode != 0 → thanh toán thất bại hoặc bị hủy.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class MomoIpnRequest {

    private String partnerCode;
    private String orderId;         // momoOrderId đã gửi lên (UUID_timestamp)
    private String requestId;
    private Long amount;
    private String orderInfo;
    private String orderType;
    private Long transId;           // ID giao dịch phía MoMo
    private Integer resultCode;     // 0 = thành công
    private String message;
    private String payType;
    private Long responseTime;
    private String extraData;
    private String signature;       // HMAC-SHA256 để xác minh tính toàn vẹn
}
