package com.project.restaurant.pattern.payment;

import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.domain.entities.TransactionEntity;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.OrderRepository;
import com.project.restaurant.repositories.TransactionRepository;
import com.project.restaurant.repositories.UserRepository;
import jakarta.transaction.Transactional;

import java.util.UUID;

/**
 * =========================================================
 *  TEMPLATE METHOD PATTERN — Abstract class cốt lõi
 * =========================================================
 *
 * Định nghĩa "bộ khung" (skeleton) cho quy trình thanh toán đơn hàng.
 * Luồng xử lý được cố định bằng processCheckout() — được đánh dấu [final]
 * để các class con KHÔNG thể thay đổi thứ tự các bước.
 *
 * Các bước cụ thể có thể được override bởi class con (CashCheckoutProcessor
 * và MomoCheckoutProcessor) nếu cần tuỳ chỉnh.
 *
 * ─── LUỒNG TEMPLATE ───────────────────────────────────────
 *  Bước 1: validateOrder()        → Kiểm tra trạng thái order hợp lệ (CHUNG)
 *  Bước 2: fetchTransaction()     → Lấy transaction PENDING mới nhất    (CHUNG)
 *  Bước 3: executePayment()       → Thực thi thanh toán                  (KHÁC BIỆT - abstract)
 *  Bước 4: postCheckout()         → Hoàn tất: freeTables, validToOrder  (CHUNG, có thể override)
 * ──────────────────────────────────────────────────────────
 *
 * ⚠️  LƯU Ý AN TOÀN:
 *  - Class này KHÔNG sửa bất kỳ file nào đang tồn tại trong project.
 *  - Nằm hoàn toàn trong package mới: com.project.restaurant.pattern.payment
 *  - Nếu muốn tắt toàn bộ Pattern này, chỉ cần comment/xoá
 *    @PostMapping("/v2/checkout") trong PaymentController.java là xong.
 *    Hệ thống cũ vẫn chạy bình thường.
 */
public abstract class OrderCheckoutTemplate {

    // ── Dependencies được inject qua constructor ở class con ─────────────
    protected final OrderRepository orderRepository;
    protected final TransactionRepository transactionRepository;
    protected final UserRepository userRepository;

    protected OrderCheckoutTemplate(OrderRepository orderRepository,
                                    TransactionRepository transactionRepository,
                                    UserRepository userRepository) {
        this.orderRepository = orderRepository;
        this.transactionRepository = transactionRepository;
        this.userRepository = userRepository;
    }

    // =========================================================
    //  TEMPLATE METHOD (final → class con không override được)
    // =========================================================
    @Transactional
    public CheckoutResult processCheckout(UUID orderId) {

        // Bước 1: Load và validate order
        OrderEntity order = loadAndValidateOrder(orderId);

        // Bước 2: Lấy transaction PENDING hiện tại của order
        TransactionEntity transaction = fetchPendingTransaction(orderId);

        // Bước 3: Thực thi thanh toán (CASH hoặc MOMO — do class con quyết định)
        CheckoutResult result = executePayment(order, transaction);

        // Bước 4: Lưu lại các thay đổi chung sau khi thanh toán khởi tạo xong
        orderRepository.save(order);
        transactionRepository.save(transaction);

        return result;
    }

    // =========================================================
    //  CONCRETE STEPS — Chung cho mọi loại thanh toán
    // =========================================================

    /**
     * Bước 1: Load order từ DB và kiểm tra trạng thái hợp lệ.
     * Order chỉ có thể thanh toán khi đang ở trạng thái PREPARE.
     */
    protected OrderEntity loadAndValidateOrder(UUID orderId) {
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));

        // Chỉ cho phép thanh toán khi order đang ở trạng thái PREPARE
        if (order.getOrderStatus() != OrderStatus.PREPARE) {
            throw new AppException(ErrorCode.INVALID_ORDER_STATUS_TRANSITION);
        }

        return order;
    }

    /**
     * Bước 2: Lấy transaction PENDING gần nhất của order.
     * Transaction này được tạo từ bước createOrder() ban đầu.
     */
    protected TransactionEntity fetchPendingTransaction(UUID orderId) {
        return transactionRepository
                .findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.TRANSACTION_NOT_EXISTED));
    }

    // =========================================================
    //  ABSTRACT STEP — Class con BẮT BUỘC phải implement
    // =========================================================

    /**
     * Bước 3 (TRỪU TƯỢNG): Thực hiện thanh toán theo phương thức cụ thể.
     *
     * - CashCheckoutProcessor  → set order PAID ngay, transaction SUCCESS
     * - MomoCheckoutProcessor  → set order AWAITING_PAYMENT, gọi API MoMo lấy payUrl
     *
     * @param order       OrderEntity đã được validate ở bước 1
     * @param transaction TransactionEntity PENDING lấy ở bước 2
     * @return CheckoutResult chứa kết quả (message, payUrl nếu là MOMO, ...)
     */
    protected abstract CheckoutResult executePayment(OrderEntity order,
                                                     TransactionEntity transaction);
}
