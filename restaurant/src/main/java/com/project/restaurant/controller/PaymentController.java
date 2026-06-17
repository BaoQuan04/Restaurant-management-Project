package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.request.MomoBulkPaymentRequest;
import com.project.restaurant.domain.dto.request.MomoIpnRequest;
import com.project.restaurant.domain.dto.request.MomoPaymentRequest;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.dto.response.MomoPaymentResponse;
import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.services.MomoPaymentService;
import com.project.restaurant.services.OrderService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.UUID;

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
    private final OrderService orderService;

    @Value("${frontend.url}")
    private String frontendUrl;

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
        String currentUserName = SecurityContextHolder.getContext().getAuthentication().getName();
        OrderEntity order = orderService.findOne(request.getOrderId());

        boolean isMultiTable = order.getReservation() != null
                && order.getReservation().getReservationTables() != null
                && order.getReservation().getReservationTables().size() > 1;
        if (isMultiTable) {
            // Reservation nhiều bàn: phải thanh toán toàn bộ đơn qua bulk-checkout (CASH).
            throw new AppException(ErrorCode.MULTI_TABLE_ORDER_MUST_PAY_ALL);
        }
        if (!order.getUser().getUserName().equals(currentUserName)) {
            throw new AppException(ErrorCode.UNAUTHORIZED);
        }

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
    // TẠO LINK THANH TOÁN MOMO CHO BILL TỔNG (NHIỀU BÀN)
    // =====================================================================

    /**
     * Khởi tạo giao dịch MoMo cho TOÀN BỘ đơn của một reservation nhiều bàn
     * (thanh toán bill tổng qua MoMo, thay cho việc chỉ hỗ trợ CASH trước đây).
     * Mọi order trong danh sách phải đang PREPARE; chỉ chủ reservation (hoặc admin)
     * mới được gọi — dùng chung rule với /orders/bulk-checkout.
     */
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @PostMapping("/initiate-bulk")
    public ResponseEntity<ApiResponse<MomoPaymentResponse>> initiateBulkPayment(
            @RequestBody MomoBulkPaymentRequest request
    ) {
        MomoPaymentResponse momoResponse = momoPaymentService.initBulkPayment(request.getOrderIds());

        return new ResponseEntity<>(
                ApiResponse.<MomoPaymentResponse>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message("MoMo bulk payment link created successfully")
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
    public ResponseEntity<Void> handleMomoReturn(
            @RequestParam(required = false) String orderId,
            @RequestParam(required = false) Integer resultCode,
            @RequestParam(required = false) String message
    ) {
        log.info("MoMo return - orderId: {}, resultCode: {}, message: {}", orderId, resultCode, message);

        String redirectUrl = frontendUrl;
        try {
            // momoOrderId có dạng "uuid_timestamp" → tách lấy UUID gốc
            String uuidPart = (orderId != null && orderId.contains("_"))
                    ? orderId.substring(0, orderId.lastIndexOf("_"))
                    : orderId;
            UUID originalOrderId = UUID.fromString(uuidPart);

            OrderEntity order = orderService.findOne(originalOrderId);
            // [FIX EDGE-5] Guard against empty orderTables to prevent IndexOutOfBoundsException
            if (order.getOrderTables() != null && !order.getOrderTables().isEmpty()) {
                String tableName = order.getOrderTables().get(0).getTable().getTableName();
                redirectUrl = frontendUrl + "/table/" + tableName;
            } else {
                log.warn("MoMo return: order {} has no associated tables, redirecting to home.", originalOrderId);
            }
        } catch (Exception e) {
            log.warn("Cannot resolve tableName from momoOrderId '{}', redirecting to home: {}", orderId, e.getMessage());
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setLocation(URI.create(redirectUrl));
        return new ResponseEntity<>(headers, HttpStatus.FOUND);
    }
}
