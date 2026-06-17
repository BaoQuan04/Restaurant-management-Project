package com.project.restaurant.pattern.payment;

import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.domain.entities.ReservationEntity;
import com.project.restaurant.domain.entities.TransactionEntity;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.OrderRepository;
import com.project.restaurant.repositories.TransactionRepository;
import com.project.restaurant.repositories.UserRepository;
import jakarta.transaction.Transactional;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.UUID;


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

        boolean isAdmin = SecurityContextHolder.getContext().getAuthentication()
                .getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().contains("ADMIN"));
        if (!isAdmin) {
            String currentUserName = SecurityContextHolder.getContext().getAuthentication().getName();
            ReservationEntity reservation = order.getReservation();
            boolean isMultiTable = reservation != null
                    && reservation.getReservationTables() != null
                    && reservation.getReservationTables().size() > 1;

            // Reservation từ 2 bàn trở lên: phải thanh toán toàn bộ đơn qua bulk-checkout,
            // và chỉ người đã đặt những bàn đó mới có quyền thanh toán.
            if (isMultiTable) {
                throw new AppException(ErrorCode.MULTI_TABLE_ORDER_MUST_PAY_ALL);
            }
            if (!order.getUser().getUserName().equals(currentUserName)) {
                throw new AppException(ErrorCode.UNAUTHORIZED);
            }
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
