package com.project.restaurant.pattern.payment;

import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.domain.entities.TransactionEntity;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import com.project.restaurant.domain.enumEntity.PaymentMethod;
import com.project.restaurant.domain.enumEntity.TableStatus;
import com.project.restaurant.domain.enumEntity.TransactionStatus;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.domain.enumEntity.ReservationStatus;
import com.project.restaurant.domain.entities.ReservationEntity;
import com.project.restaurant.repositories.OrderRepository;
import com.project.restaurant.repositories.ReservationRepository;
import com.project.restaurant.repositories.TableRepository;
import com.project.restaurant.repositories.TransactionRepository;
import com.project.restaurant.repositories.UserRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * =========================================================
 *  CONCRETE CLASS 1 — Thanh toán tiền mặt (CASH)
 * =========================================================
 *
 * Kế thừa OrderCheckoutTemplate và implement bước 3 (executePayment)
 * theo luồng thanh toán tiền mặt:
 *   - Chuyển order sang PAID ngay lập tức
 *   - Cập nhật transaction thành SUCCESS
 *   - Giải phóng bàn (TableStatus = AVAILABLE)
 *   - Mở lại cờ validToOrder của user (= true)
 *
 * Bean name: "cashCheckoutProcessor"
 * Inject vào: CheckoutControllerV2 (qua @Qualifier)
 */
@Service("cashCheckoutProcessor")
public class CashCheckoutProcessor extends OrderCheckoutTemplate {

    private final TableRepository tableRepository;
    private final ReservationRepository reservationRepository;

    public CashCheckoutProcessor(OrderRepository orderRepository,
                                 TransactionRepository transactionRepository,
                                 UserRepository userRepository,
                                 TableRepository tableRepository,
                                 ReservationRepository reservationRepository) {
        super(orderRepository, transactionRepository, userRepository);
        this.tableRepository = tableRepository;
        this.reservationRepository = reservationRepository;
    }

    /**
     * Bước 3 — Thực thi thanh toán TIỀN MẶT:
     *  1. Đổi phương thức transaction → CASH (phòng trường hợp FE không set)
     *  2. Đổi order status → PAID
     *  3. Cập nhật transaction → SUCCESS + ghi thời gian thanh toán
     *  4. Giải phóng tất cả bàn thuộc order → AVAILABLE
     *  5. Mở cờ validToOrder của user → true
     */
    @Override
    protected CheckoutResult executePayment(OrderEntity order, TransactionEntity transaction) {

        // 1. Đảm bảo phương thức thanh toán là CASH
        transaction.setPaymentMethod(PaymentMethod.CASH);

        // 2. Chuyển order → PAID
        order.setOrderStatus(OrderStatus.PAID);

        // 3. Cập nhật transaction
        transaction.setTransactionStatus(TransactionStatus.SUCCESS);
        transaction.setPaymentTime(LocalDateTime.now());

        // 4. Giải phóng bàn
        freeTablesAfterPaid(order);

        // 5. Mở cờ validToOrder
        unlockUserOrder(order);

        // 6. Chuyển reservation ARRIVED → COMPLETED (nếu có)
        completeArrivedReservation(order);

        return CheckoutResult.builder()
                .orderId(order.getOrderId())
                .paymentMethod("CASH")
                .message("Thanh toán tiền mặt thành công. Đơn hàng đã hoàn tất.")
                .payUrl(null)
                .totalAmount(order.getTotalPrice())
                .build();
    }

    // ── Helper: giải phóng bàn ─────────────────────────────────────────────
    private void freeTablesAfterPaid(OrderEntity order) {
        if (order.getOrderTables() == null || order.getOrderTables().isEmpty()) return;

        order.getOrderTables().forEach(orderTable -> {
            var table = orderTable.getTable();
            if (table != null) {
                table.setTableStatus(TableStatus.AVAILABLE);
                tableRepository.save(table);
            }
        });
    }

    // ── Helper: mở khoá đặt món của user ──────────────────────────────────
    private void unlockUserOrder(OrderEntity order) {
        UserEntity user = userRepository.findById(order.getUser().getUserID())
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_EXISTED));
        user.setValidToOrder(true);
        userRepository.save(user);
    }

    // ── Helper: chuyển reservation ARRIVED → COMPLETED sau khi CASH thanh toán xong ──
    private void completeArrivedReservation(OrderEntity order) {
        if (order.getOrderTables() == null || order.getOrderTables().isEmpty()) return;

        List<UUID> tableIds = order.getOrderTables().stream()
                .map(ot -> ot.getTable().getTableId())
                .toList();

        List<ReservationEntity> arrivedReservations =
                reservationRepository.findByTableIdsAndStatus(tableIds, ReservationStatus.ARRIVED);

        for (ReservationEntity res : arrivedReservations) {
            res.setReservationStatus(ReservationStatus.COMPLETED);
            res.setCheckOutTime(LocalDateTime.now());

            userRepository.findById(res.getUser().getUserID()).ifPresent(resUser -> {
                resUser.setValidToReserve(true);
                userRepository.save(resUser);
            });
        }

        if (!arrivedReservations.isEmpty()) {
            reservationRepository.saveAll(arrivedReservations);
        }
    }
}
