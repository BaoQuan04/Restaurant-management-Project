package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.request.MomoIpnRequest;
import com.project.restaurant.domain.dto.request.MomoPaymentRequest;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.dto.response.MomoPaymentResponse;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.services.MomoPaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Controller xử lý các API liên quan đến thanh toán MoMo.
 *
 * POST /payment/momo/initiate  → Tạo link thanh toán (ADMIN, CUSTOMER)
 * POST /payment/momo/ipn       → Webhook MoMo gọi vào sau khi user thanh toán (public)
 * GET  /payment/momo/return    → Redirect user về sau khi hoàn tất trên trang MoMo (public)
 */
@Slf4j
@RestController
@RequestMapping("/payment/momo")
@RequiredArgsConstructor
public class PaymentController {

    private final MomoPaymentService momoPaymentService;

    // =====================================================================
    // TẠO LINK THANH TOÁN MOMO
    // =====================================================================

    /**
     * Khởi tạo giao dịch MoMo cho đơn hàng.
     * Đơn hàng phải có paymentMethod = MOMO và status = PENDING hoặc PREPARE.
     * Trả về payUrl để redirect user sang trang thanh toán MoMo.
     */
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @PostMapping("/initiate")
    public ResponseEntity<ApiResponse<MomoPaymentResponse>> initiatePayment(
            @RequestBody MomoPaymentRequest request
    ) {
        MomoPaymentResponse momoResponse = momoPaymentService.initPayment(request.getOrderId());

        return new ResponseEntity<>(
                ApiResponse.<MomoPaymentResponse>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message("MoMo payment link created successfully")
                        .result(momoResponse)
                        .build(),
                HttpStatus.OK
        );
    }

    // =====================================================================
    // IPN CALLBACK TỪ MOMO (WEBHOOK)
    // =====================================================================

    /**
     * Endpoint nhận IPN (Instant Payment Notification) từ MoMo sau khi user thanh toán.
     * Endpoint này KHÔNG yêu cầu xác thực JWT vì MoMo gọi trực tiếp server-to-server.
     * Bảo mật được đảm bảo qua việc xác minh chữ ký HMAC-SHA256 trong service.
     *
     * MoMo yêu cầu response trả về HTTP 204 No Content để xác nhận nhận được.
     */
    @PostMapping("/ipn")
    public ResponseEntity<Void> handleMomoIpn(
            @RequestBody MomoIpnRequest ipnRequest
    ) {
        log.info("Received MoMo IPN - orderId: {}, resultCode: {}",
                ipnRequest.getOrderId(), ipnRequest.getResultCode());

        momoPaymentService.handleIpnCallback(ipnRequest);

        // Trả về 204 No Content theo yêu cầu của MoMo
        return ResponseEntity.noContent().build();
    }

    // =====================================================================
    // RETURN URL SAU KHI USER HOÀN TẤT TRÊN TRANG MOMO
    // =====================================================================

    /**
     * Người dùng được redirect về đây sau khi hoàn tất (hoặc hủy) thanh toán trên MoMo.
     * Endpoint này chỉ là landing page — trạng thái thực sự đã được cập nhật qua IPN callback.
     * Frontend nên gọi GET /orders/{orderId} để lấy trạng thái mới nhất.
     */
    @GetMapping("/return")
    public ResponseEntity<ApiResponse<String>> handleMomoReturn(
            @RequestParam(required = false) String orderId,
            @RequestParam(required = false) Integer resultCode,
            @RequestParam(required = false) String message
    ) {
        log.info("MoMo return - orderId: {}, resultCode: {}, message: {}", orderId, resultCode, message);

        String statusMessage = (resultCode != null && resultCode == 0)
                ? "Thanh toan MoMo thanh cong. Vui long kiem tra trang thai don hang."
                : "Thanh toan MoMo that bai hoac bi huy. Vui long thu lai.";

        return new ResponseEntity<>(
                ApiResponse.<String>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message(statusMessage)
                        .result(orderId)
                        .build(),
                HttpStatus.OK
        );
    }
}
