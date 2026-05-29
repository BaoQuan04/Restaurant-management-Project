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
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class MomoPaymentServiceImpl implements MomoPaymentService {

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
        String extraData = "";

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
        log.debug("MoMo init payment - orderId: {}, momoOrderId: {}", orderId, momoOrderId);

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

        pendingTransaction.setMomoRequestId(momoOrderId);
        transactionRepository.save(pendingTransaction);

        order.setOrderStatus(OrderStatus.AWAITING_PAYMENT);
        orderRepository.save(order);

        log.info("MoMo payment initiated - orderId: {}, payUrl: {}", orderId, momoResponse.getPayUrl());
        return momoResponse;
    }

    @Override
    @Transactional
    public void handleIpnCallback(MomoIpnRequest ipnRequest) {

        // 1. Xác minh chữ ký để đảm bảo request thật sự từ MoMo
        verifyIpnSignature(ipnRequest);

        // 2. Parse orderId gốc từ momoOrderId (format: "uuid_timestamp")
        String momoOrderId = ipnRequest.getOrderId();
        UUID orderId = extractOriginalOrderId(momoOrderId);

        log.info("MoMo IPN received - orderId: {}, resultCode: {}, transId: {}",
                orderId, ipnRequest.getResultCode(), ipnRequest.getTransId());

        // 3. Xử lý theo kết quả thanh toán
        if (ipnRequest.getResultCode() == 0) {
            orderService.processMomoPaymentSuccess(orderId, String.valueOf(ipnRequest.getTransId()));
            log.info("MoMo payment SUCCESS - orderId: {}", orderId);
        } else {
            orderService.processMomoPaymentFailed(orderId);
            log.warn("MoMo payment FAILED - orderId: {}, message: {}", orderId, ipnRequest.getMessage());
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
