package com.project.restaurant.pattern.payment;

import com.project.restaurant.config.MomoConfig;
import com.project.restaurant.domain.dto.response.MomoPaymentResponse;
import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.domain.entities.TransactionEntity;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import com.project.restaurant.domain.enumEntity.PaymentMethod;
import com.project.restaurant.domain.enumEntity.TransactionStatus;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.OrderRepository;
import com.project.restaurant.repositories.TransactionRepository;
import com.project.restaurant.repositories.UserRepository;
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

/**
 * =========================================================
 *  CONCRETE CLASS 2 — Thanh toán qua MoMo
 * =========================================================
 *
 * Kế thừa OrderCheckoutTemplate và implement bước 3 (executePayment)
 * theo luồng thanh toán MoMo:
 *   - Gọi API MoMo để lấy payUrl
 *   - Chuyển order → AWAITING_PAYMENT (chờ IPN callback)
 *   - Ghi momoRequestId vào transaction
 *   - Trả về payUrl cho FE redirect sang MoMo
 *
 * ⚠️  KHÔNG thay thế luồng MoMo hiện tại (PaymentController + MomoPaymentServiceImpl).
 *     Đây là implementation song song, dùng endpoint mới /v2/checkout.
 *
 * Bean name: "momoCheckoutProcessor"
 */
@Slf4j
@Service("momoCheckoutProcessor")
public class MomoCheckoutProcessor extends OrderCheckoutTemplate {

    private final MomoConfig momoConfig;
    private final RestTemplate restTemplate;

    public MomoCheckoutProcessor(OrderRepository orderRepository,
                                 TransactionRepository transactionRepository,
                                 UserRepository userRepository,
                                 MomoConfig momoConfig,
                                 RestTemplate restTemplate) {
        super(orderRepository, transactionRepository, userRepository);
        this.momoConfig = momoConfig;
        this.restTemplate = restTemplate;
    }

    /**
     * Bước 3 — Thực thi thanh toán MoMo:
     *  1. Đổi transaction sang phương thức MOMO
     *  2. Gọi API MoMo để khởi tạo thanh toán → nhận payUrl
     *  3. Ghi momoRequestId vào transaction (để đối chiếu IPN callback)
     *  4. Chuyển order → AWAITING_PAYMENT
     *  5. Trả về payUrl để FE redirect
     */
    @Override
    protected CheckoutResult executePayment(OrderEntity order, TransactionEntity transaction) {

        // 1. Đặt phương thức
        transaction.setPaymentMethod(PaymentMethod.MOMO);
        transaction.setTransactionStatus(TransactionStatus.PENDING);

        // 2. Chuẩn bị tham số gọi MoMo API
        String requestId   = UUID.randomUUID().toString();
        String momoOrderId = order.getOrderId() + "_" + System.currentTimeMillis();
        long   amount      = order.getTotalPrice().longValue();
        String orderInfo   = "Thanh toan don hang #" + order.getOrderId();
        String extraData   = "";

        String rawSignature = "accessKey="   + momoConfig.getAccessKey()
                + "&amount="      + amount
                + "&extraData="   + extraData
                + "&ipnUrl="      + momoConfig.getIpnUrl()
                + "&orderId="     + momoOrderId
                + "&orderInfo="   + orderInfo
                + "&partnerCode=" + momoConfig.getPartnerCode()
                + "&redirectUrl=" + momoConfig.getRedirectUrl()
                + "&requestId="   + requestId
                + "&requestType=" + momoConfig.getRequestType();

        String signature = hmacSha256(momoConfig.getSecretKey(), rawSignature);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("partnerCode",  momoConfig.getPartnerCode());
        body.put("requestType",  momoConfig.getRequestType());
        body.put("ipnUrl",       momoConfig.getIpnUrl());
        body.put("redirectUrl",  momoConfig.getRedirectUrl());
        body.put("orderId",      momoOrderId);
        body.put("amount",       amount);
        body.put("lang",         "vi");
        body.put("autoCapture",  true);
        body.put("orderInfo",    orderInfo);
        body.put("requestId",    requestId);
        body.put("extraData",    extraData);
        body.put("signature",    signature);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        MomoPaymentResponse momoResponse;
        try {
            ResponseEntity<MomoPaymentResponse> response = restTemplate.postForEntity(
                    momoConfig.getEndpoint(),
                    new HttpEntity<>(body, headers),
                    MomoPaymentResponse.class);
            momoResponse = response.getBody();
        } catch (Exception e) {
            log.error("[Template/MoMo] API call failed: {}", e.getMessage());
            throw new AppException(ErrorCode.MOMO_PAYMENT_INIT_FAILED);
        }

        if (momoResponse == null || momoResponse.getResultCode() == null
                || momoResponse.getResultCode() != 0) {
            log.error("[Template/MoMo] Error from MoMo: {}",
                    momoResponse != null ? momoResponse.getMessage() : "null response");
            throw new AppException(ErrorCode.MOMO_PAYMENT_INIT_FAILED);
        }

        // 3. Ghi momoRequestId
        transaction.setMomoRequestId(momoOrderId);

        // 4. Chuyển order sang chờ thanh toán
        order.setOrderStatus(OrderStatus.AWAITING_PAYMENT);

        log.info("[Template/MoMo] Payment initiated - orderId: {}, payUrl: {}",
                order.getOrderId(), momoResponse.getPayUrl());

        return CheckoutResult.builder()
                .orderId(order.getOrderId())
                .paymentMethod("MOMO")
                .message("Khởi tạo thanh toán MoMo thành công. Vui lòng hoàn tất trên ứng dụng MoMo.")
                .payUrl(momoResponse.getPayUrl())
                .totalAmount(order.getTotalPrice())
                .build();
    }

    // ── HMAC-SHA256 (copy thuật toán từ MomoPaymentServiceImpl gốc) ────────
    private String hmacSha256(String key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(2 * hash.length);
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) sb.append('0');
                sb.append(hex);
            }
            return sb.toString();
        } catch (Exception e) {
            throw new RuntimeException("HMAC-SHA256 failed", e);
        }
    }
}
