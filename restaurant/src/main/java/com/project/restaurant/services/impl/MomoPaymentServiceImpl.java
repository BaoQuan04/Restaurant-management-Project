package com.project.restaurant.services.impl;

import com.project.restaurant.config.MomoConfig;
import com.project.restaurant.domain.dto.request.MomoIpnRequest;
import com.project.restaurant.domain.dto.response.MomoPaymentResponse;
import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.domain.entities.TransactionEntity;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import com.project.restaurant.domain.enumEntity.PaymentMethod;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.OrderRepository;
import com.project.restaurant.repositories.TransactionRepository;
import com.project.restaurant.services.MomoPaymentService;
import com.project.restaurant.services.OrderService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class MomoPaymentServiceImpl implements MomoPaymentService {

    /**
     * Tiền tố đánh dấu momoOrderId thuộc một lượt thanh toán gộp nhiều bàn
     * (bill tổng cho reservation nhiều bàn), để IPN callback biết cách xử lý
     * khác với thanh toán đơn lẻ (1 momoOrderId ↔ nhiều order thật).
     */
    private static final String BULK_PREFIX = "BULK_";

    private final MomoConfig momoConfig;
    private final OrderRepository orderRepository;
    private final TransactionRepository transactionRepository;
    private final OrderService orderService;
    private final RestTemplate restTemplate;

    @Override
    @Transactional
    public MomoPaymentResponse initPayment(UUID orderId) {

        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));

        TransactionEntity pendingTransaction = transactionRepository
                .findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.TRANSACTION_NOT_EXISTED));

        if (pendingTransaction.getPaymentMethod() != PaymentMethod.MOMO) {
            pendingTransaction.setPaymentMethod(PaymentMethod.MOMO);
        }

        OrderStatus status = order.getOrderStatus();
        if (status == OrderStatus.PAID
                || status == OrderStatus.CANCELLED
                || status == OrderStatus.AWAITING_PAYMENT) {
            throw new AppException(ErrorCode.MOMO_ORDER_NOT_PAYABLE);
        }

        String requestId = UUID.randomUUID().toString();
        String momoOrderId = orderId + "_" + System.currentTimeMillis();
        long amount = order.getTotalPrice().longValue();
        String orderInfo = "Thanh toan don hang #" + orderId;

        MomoPaymentResponse momoResponse = callMomoApi(momoOrderId, amount, orderInfo, requestId, "");

        pendingTransaction.setMomoRequestId(momoOrderId);
        transactionRepository.save(pendingTransaction);

        order.setOrderStatus(OrderStatus.AWAITING_PAYMENT);
        orderRepository.save(order);

        log.info("MoMo payment initiated - orderId: {}, payUrl: {}", orderId, momoResponse.getPayUrl());
        return momoResponse;
    }

    @Override
    @Transactional
    public MomoPaymentResponse initBulkPayment(List<UUID> orderIds) {

        // Dùng chung rule xác thực với bulkCheckout (CASH): order phải PREPARE,
        // và người gọi phải là chủ reservation nhiều bàn (hoặc admin).
        List<OrderEntity> orders = orderService.validateBulkPayable(orderIds);

        long amount = orders.stream()
                .mapToLong(o -> o.getTotalPrice().longValue())
                .sum();

        String requestId = UUID.randomUUID().toString();
        String momoOrderId = BULK_PREFIX + UUID.randomUUID() + "_" + System.currentTimeMillis();
        String orderInfo = "Thanh toan tong " + orders.size() + " ban";
        // extraData mang theo danh sách orderId thật — MoMo echo lại nguyên vẹn trong IPN,
        // dùng để map momoOrderId (chỉ là 1 id ảo) về đúng các order cần đánh PAID.
        String extraData = orderIds.stream().map(UUID::toString).collect(Collectors.joining(","));

        MomoPaymentResponse momoResponse = callMomoApi(momoOrderId, amount, orderInfo, requestId, extraData);

        for (OrderEntity order : orders) {
            TransactionEntity tx = transactionRepository
                    .findFirstByOrder_OrderIdOrderByPaymentTimeDesc(order.getOrderId())
                    .orElseThrow(() -> new AppException(ErrorCode.TRANSACTION_NOT_EXISTED));
            tx.setPaymentMethod(PaymentMethod.MOMO);
            tx.setMomoRequestId(momoOrderId);
            transactionRepository.save(tx);

            order.setOrderStatus(OrderStatus.AWAITING_PAYMENT);
            orderRepository.save(order);
        }

        log.info("MoMo bulk payment initiated - orderIds: {}, payUrl: {}", orderIds, momoResponse.getPayUrl());
        return momoResponse;
    }

    /**
     * Gọi API tạo giao dịch MoMo — logic dùng chung cho cả thanh toán đơn lẻ
     * (initPayment) và thanh toán gộp nhiều bàn (initBulkPayment).
     */
    private MomoPaymentResponse callMomoApi(String momoOrderId, long amount, String orderInfo,
                                              String requestId, String extraData) {
        String rawSignature = "accessKey=" + momoConfig.getAccessKey()
                + "&amount=" + amount
                + "&extraData=" + extraData
                + "&ipnUrl=" + momoConfig.getIpnUrl()
                + "&orderId=" + momoOrderId
                + "&orderInfo=" + orderInfo
                + "&partnerCode=" + momoConfig.getPartnerCode()
                + "&redirectUrl=" + momoConfig.getRedirectUrl()
                + "&requestId=" + requestId
                + "&requestType=" + momoConfig.getRequestType();

        String signature = hmacSha256(momoConfig.getSecretKey(), rawSignature);
        log.debug("MoMo API call - momoOrderId: {}", momoOrderId);

        Map<String, Object> requestBody = new LinkedHashMap<>();
        requestBody.put("partnerCode", momoConfig.getPartnerCode());
        requestBody.put("requestType", momoConfig.getRequestType());
        requestBody.put("ipnUrl", momoConfig.getIpnUrl());
        requestBody.put("redirectUrl", momoConfig.getRedirectUrl());
        requestBody.put("orderId", momoOrderId);
        requestBody.put("amount", amount);
        requestBody.put("lang", "vi");
        requestBody.put("autoCapture", true);
        requestBody.put("orderInfo", orderInfo);
        requestBody.put("requestId", requestId);
        requestBody.put("extraData", extraData);
        requestBody.put("signature", signature);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestBody, headers);

        MomoPaymentResponse momoResponse;
        try {
            ResponseEntity<MomoPaymentResponse> response = restTemplate.postForEntity(
                    momoConfig.getEndpoint(), entity, MomoPaymentResponse.class);
            momoResponse = response.getBody();
        } catch (Exception e) {
            log.error("MoMo API call failed: {}", e.getMessage());
            throw new AppException(ErrorCode.MOMO_PAYMENT_INIT_FAILED);
        }

        if (momoResponse == null || momoResponse.getResultCode() == null) {
            throw new AppException(ErrorCode.MOMO_PAYMENT_INIT_FAILED);
        }

        if (momoResponse.getResultCode() != 0) {
            log.error("MoMo returned error - resultCode: {}, message: {}",
                    momoResponse.getResultCode(), momoResponse.getMessage());
            throw new AppException(ErrorCode.MOMO_PAYMENT_INIT_FAILED);
        }

        return momoResponse;
    }

    @Override
    @Transactional
    public void handleIpnCallback(MomoIpnRequest ipnRequest) {

        // 1. Xác minh chữ ký để đảm bảo request thật sự từ MoMo
        verifyIpnSignature(ipnRequest);

        String momoOrderId = ipnRequest.getOrderId();
        log.info("MoMo IPN received - momoOrderId: {}, resultCode: {}, transId: {}",
                momoOrderId, ipnRequest.getResultCode(), ipnRequest.getTransId());

        // 2a. Thanh toán gộp nhiều bàn: momoOrderId chỉ là id ảo, danh sách order
        // thật nằm trong extraData (do chính initBulkPayment gửi lên và được MoMo echo lại).
        if (momoOrderId != null && momoOrderId.startsWith(BULK_PREFIX)) {
            List<UUID> orderIds = parseBulkOrderIds(ipnRequest.getExtraData());
            if (ipnRequest.getResultCode() == 0) {
                orderService.processMomoBulkPaymentSuccess(orderIds, String.valueOf(ipnRequest.getTransId()));
                log.info("MoMo bulk payment SUCCESS - orderIds: {}", orderIds);
            } else {
                orderService.processMomoBulkPaymentFailed(orderIds);
                log.warn("MoMo bulk payment FAILED - orderIds: {}, message: {}", orderIds, ipnRequest.getMessage());
            }
            return;
        }

        // 2b. Thanh toán đơn lẻ — format cũ "uuid_timestamp"
        UUID orderId = extractOriginalOrderId(momoOrderId);
        if (ipnRequest.getResultCode() == 0) {
            orderService.processMomoPaymentSuccess(orderId, String.valueOf(ipnRequest.getTransId()));
            log.info("MoMo payment SUCCESS - orderId: {}", orderId);
        } else {
            orderService.processMomoPaymentFailed(orderId);
            log.warn("MoMo payment FAILED - orderId: {}, message: {}", orderId, ipnRequest.getMessage());
        }
    }

    private List<UUID> parseBulkOrderIds(String extraData) {
        if (extraData == null || extraData.isBlank()) {
            log.error("MoMo bulk IPN missing extraData — cannot resolve order group");
            throw new AppException(ErrorCode.ORDER_NOT_EXISTED);
        }
        try {
            return Arrays.stream(extraData.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .map(UUID::fromString)
                    .collect(Collectors.toList());
        } catch (IllegalArgumentException e) {
            log.error("Cannot parse bulk order ids from extraData: {}", extraData);
            throw new AppException(ErrorCode.ORDER_NOT_EXISTED);
        }
    }

    // =====================================================================
    // PRIVATE HELPERS
    // =====================================================================

    private void verifyIpnSignature(MomoIpnRequest req) {
        String rawSignature = "accessKey=" + momoConfig.getAccessKey()
                + "&amount=" + req.getAmount()
                + "&extraData=" + req.getExtraData()
                + "&message=" + req.getMessage()
                + "&orderId=" + req.getOrderId()
                + "&orderInfo=" + req.getOrderInfo()
                + "&orderType=" + req.getOrderType()
                + "&partnerCode=" + req.getPartnerCode()
                + "&payType=" + req.getPayType()
                + "&requestId=" + req.getRequestId()
                + "&responseTime=" + req.getResponseTime()
                + "&resultCode=" + req.getResultCode()
                + "&transId=" + req.getTransId();

        String expectedSignature = hmacSha256(momoConfig.getSecretKey(), rawSignature);

        if (!expectedSignature.equals(req.getSignature())) {
            log.error("MoMo IPN signature mismatch - expected: {}, got: {}",
                    expectedSignature, req.getSignature());
            throw new AppException(ErrorCode.MOMO_SIGNATURE_INVALID);
        }
    }

    private UUID extractOriginalOrderId(String momoOrderId) {
        try {
            String uuidPart = momoOrderId.contains("_")
                    ? momoOrderId.substring(0, momoOrderId.lastIndexOf("_"))
                    : momoOrderId;
            return UUID.fromString(uuidPart);
        } catch (IllegalArgumentException e) {
            log.error("Cannot parse orderId from momoOrderId: {}", momoOrderId);
            throw new AppException(ErrorCode.ORDER_NOT_EXISTED);
        }
    }

    private String hmacSha256(String key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(
                    key.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));

            StringBuilder hexString = new StringBuilder(2 * hash.length);
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1)
                    hexString.append('0');
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (Exception e) {
            throw new RuntimeException("Failed to create HMAC-SHA256 signature", e);
        }
    }
}
