package com.project.restaurant.domain.dto.response;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO chứa response trả về từ MoMo API khi tạo link thanh toán.
 * payUrl: link để redirect user sang trang thanh toán MoMo.
 * deeplink: link mở app MoMo trực tiếp.
 * qrCodeUrl: link ảnh QR code để quét thanh toán.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class MomoPaymentResponse {

    private String partnerCode;
    private String requestId;
    private String orderId;
    private Long amount;
    private Long responseTime;
    private String message;
    private Integer resultCode;
    private String payUrl;
    private String deeplink;
    private String qrCodeUrl;
}
