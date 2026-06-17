package com.project.restaurant.services.impl;

import com.project.restaurant.domain.dto.request.BulkCheckoutRequest;
import com.project.restaurant.domain.dto.request.OrderStatusChangeRequest;
import com.project.restaurant.domain.entities.*;
import com.project.restaurant.domain.enumEntity.*;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.*;
import com.project.restaurant.services.OrderService;
import jakarta.transaction.Transactional;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@FieldDefaults(makeFinal = true, level = AccessLevel.PRIVATE)
@RequiredArgsConstructor
public class OrderServiceImpl implements OrderService {

    OrderRepository orderRepository;
    UserRepository userRepository;
    OrderItemRepository orderItemRepository;
    ProductRepository productRepository;
    IngredientRepository ingredientRepository;
    TableRepository tableRepository;
    ReservationRepository reservationRepository;
    TransactionRepository transactionRepository;

    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    @Transactional
    public OrderEntity createOrder(OrderEntity orderEntity) {
        // Lấy thông tin user từ token
        var context = SecurityContextHolder.getContext();
        String userName = context.getAuthentication().getName();

        UserEntity user = userRepository.findByUserName(userName);
        if (user == null) {
            throw new AppException(ErrorCode.USER_NOT_EXISTED);
        }

        if (!user.getValidToOrder()) {
            throw new AppException(ErrorCode.INVALID_TO_ORDER);
        }

        // ===========Tính total Price=============================
        List<OrderItemEntity> orderItems = orderEntity.getItems();
        if (orderItems == null || orderItems.isEmpty()) {
            throw new AppException(ErrorCode.ORDER_ITEMS_EMPTY);
        }

        Double totalPrice = 0.0;
        Map<UUID, IngredientEntity> ingredientToUpdate = new HashMap<>();
        for (OrderItemEntity orderItem : orderItems) {
            ProductEntity product = productRepository.findById(orderItem.getProduct().getProductId())
                    .orElseThrow(() -> new AppException(ErrorCode.PRODUCT_NOT_EXISTED));

            // Trừ nguyên liệu trong kho
            for (ProductIngredientEntity productIngredient : product.getProductIngredients()) {
                IngredientEntity ingredient = productIngredient.getIngredient();
                Double totalRequiredAmount = productIngredient.getRequiredAmount() * orderItem.getQuantity();

                if (totalRequiredAmount > ingredient.getQuantity()) {
                    throw new AppException(ErrorCode.OUT_OF_INGREDIENT_INVALID);
                }
                ingredient.setQuantity(ingredient.getQuantity() - totalRequiredAmount);
                ingredientToUpdate.put(ingredient.getIngredientId(), ingredient);
            }
            orderItem.setPriceInPurchase(product.getPrice());
            orderItem.setOrder(orderEntity);
            orderItem.setProduct(product);

            totalPrice = totalPrice + orderItem.getPriceInPurchase() * orderItem.getQuantity();
        }

        // Logic kiểm tra bàn ăn
        List<OrderTableEntity> orderTableEntities = orderEntity.getOrderTables();
        if (orderTableEntities == null || orderTableEntities.isEmpty()) {
            throw new AppException(ErrorCode.TABLE_NOT_EXISTED);
        }

        // Gắn reservation nếu FE truyền reservationId, đồng thời validate rằng mọi bàn
        // trong orderTables thực sự thuộc reservation này — tránh client tự gửi tableId
        // không liên quan để "chiếm" bàn ngoài ý muốn (walk-in order để reservationId
        // null thì bỏ qua check này).
        // OrderMapper tạo ReservationEntity proxy shell chỉ có reservationId.
        // Fetch entity đầy đủ từ DB để tránh reference dangling khi JPA cascade save.
        ReservationEntity reservation = null;
        if (orderEntity.getReservation() != null) {
            UUID reservationId = orderEntity.getReservation().getReservationId();
            if (reservationId != null) {
                reservation = reservationRepository.findById(reservationId).orElse(null); // null-safe
                if (reservation != null) {
                    Set<UUID> reservationTableIds = reservation.getReservationTables().stream()
                            .map(rt -> rt.getTable().getTableId())
                            .collect(Collectors.toSet());
                    boolean allTablesBelongToReservation = orderTableEntities.stream()
                            .map(ot -> ot.getTable().getTableId())
                            .allMatch(reservationTableIds::contains);
                    if (!allTablesBelongToReservation) {
                        throw new AppException(ErrorCode.INVALID_TABLE_FOR_ORDER);
                    }
                }
            }
        }
        orderEntity.setReservation(reservation);

        Double totalSurchargeRate = 0.0;
        HashMap<UUID, TableEntity> tableToUpdate = new HashMap<>();

        for (OrderTableEntity orderTable : orderTableEntities) {
            TableEntity tableEntity = tableRepository.findById(orderTable.getTable().getTableId())
                    .orElseThrow(() -> new AppException(ErrorCode.TABLE_NOT_EXISTED));

            // Chỉ block khi bàn có đơn hàng đang active thực sự.
            // Không dùng tableStatus vì occupy() cũng set OCCUPIED trước khi tạo đơn.
            List<OrderStatus> activeStatuses = List.of(OrderStatus.PENDING, OrderStatus.PREPARE, OrderStatus.AWAITING_PAYMENT);
            if (orderRepository.existsByOrderTables_Table_TableIdAndOrderStatusIn(tableEntity.getTableId(), activeStatuses)) {
                throw new AppException(ErrorCode.TABLE_IS_OCCUPIED);
            }

            totalSurchargeRate += (tableEntity.getTableType().getAdditionalFee() - 1);

            tableEntity.setTableStatus(TableStatus.OCCUPIED);
            tableToUpdate.put(tableEntity.getTableId(), tableEntity);

            orderTable.setOrder(orderEntity);
            orderTable.setTable(tableEntity);
        }

        // Lưu dữ liệu bàn và nguyên liệu, sau đó tự động cập nhật status các món ăn
        // bị ảnh hưởng (AVAILABLE → OUT_OF_STOCK nếu kho không còn đủ cho 1 suất).
        ingredientRepository.saveAll(ingredientToUpdate.values());
        tableRepository.saveAll(tableToUpdate.values());
        updateProductStatuses(ingredientToUpdate);

        // Đặt thẳng PREPARE (bỏ qua PENDING) — đơn sẵn sàng thanh toán ngay khi tạo,
        // không cần chờ admin/bếp xác nhận. Hệ quả: khách không còn hủy được đơn
        // (state machine chỉ cho CANCELLED từ PENDING).
        orderEntity.setOrderStatus(OrderStatus.PREPARE);
        orderEntity.setUser(user);
        orderEntity.setTotalPrice(totalPrice * (1 + totalSurchargeRate));

        PaymentMethod paymentMethod = resolvePaymentMethod(orderEntity);

        boolean isTableAccount = user.getUserName().startsWith("table_");
        if (!isTableAccount) {
            user.setValidToOrder(false);
            userRepository.save(user);
        }
        OrderEntity savedOrder = orderRepository.save(orderEntity);

        // Khoi tao transaction
        TransactionEntity transaction = TransactionEntity.builder()
                .order(savedOrder)
                .user(user)
                .amount(savedOrder.getTotalPrice())
                .paymentMethod(paymentMethod)
                .transactionStatus(TransactionStatus.PENDING)
                .build();
        transactionRepository.save(transaction);

        return savedOrder;
    }

    private PaymentMethod resolvePaymentMethod(OrderEntity orderEntity) {
        if (orderEntity.getTransactions() != null && !orderEntity.getTransactions().isEmpty()) {
            PaymentMethod pm = orderEntity.getTransactions().get(0).getPaymentMethod();
            if (pm != null)
                return pm;
        }
        return PaymentMethod.CASH;
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN')")
    public List<OrderEntity> findAll() {
        return orderRepository.findAll();
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN')")
    public Page<OrderEntity> findAllPaged(int page, int size) {
        return orderRepository.findAll(
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "orderId")));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN')")
    public Page<OrderEntity> searchOrders(OrderStatus status, String keyword, java.time.LocalDateTime payFrom, java.time.LocalDateTime payTo, int page, int size) {
        boolean usePayFrom = payFrom != null;
        boolean usePayTo = payTo != null;
        return orderRepository.searchOrders(
                status,
                keyword,
                usePayFrom,
                usePayFrom ? payFrom : LocalDateTime.of(2000, 1, 1, 0, 0, 0),
                usePayTo,
                usePayTo ? payTo : LocalDateTime.of(2099, 12, 31, 23, 59, 59),
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt").nullsLast()))
        );
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    public OrderEntity findOne(UUID orderId) {
        return orderRepository.findById(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));
    }

    @Override
    @Transactional
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    public OrderEntity changeStatus(UUID orderId, OrderStatusChangeRequest request) {
        if (request == null) {
            throw new AppException(ErrorCode.ORDER_STATUS_INVALID);
        }

        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));

        OrderStatus newStatus = request.getOrderStatus();
        OrderStatus oldStatus = order.getOrderStatus();

        TransactionEntity transaction = transactionRepository
                .findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId)
                .orElse(null);

        // ── ADMIN: bypass toàn bộ state machine, tự quyết định trạng thái ─────────
        boolean isAdmin = SecurityContextHolder.getContext().getAuthentication()
                .getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().contains("ADMIN"));

        if (isAdmin) {
            switch (newStatus) {
                case PAID -> {
                    // Chỉ gọi handlePaid khi order chưa PAID để tránh side-effect kép
                    if (oldStatus != OrderStatus.PAID) {
                        handlePaid(order, transaction);
                    }
                    return orderRepository.save(order);
                }
                case CANCELLED -> {
                    // Hoàn nguyên ingredients + bàn chỉ khi order đang còn active.
                    // PAID → CANCELLED: ingredients đã hết, returnIngredients sẽ over-return → bỏ qua.
                    // CANCELLED → CANCELLED: no-op.
                    if (oldStatus != OrderStatus.PAID && oldStatus != OrderStatus.CANCELLED) {
                        handleCancelled(order, transaction);
                    }
                    order.setOrderStatus(OrderStatus.CANCELLED);
                    return orderRepository.save(order);
                }
                default -> {
                    // Các chuyển đổi khác (ví dụ: đặt lại về PENDING, PREPARE): set trực tiếp
                    order.setOrderStatus(newStatus);
                    return orderRepository.save(order);
                }
            }
        }

        // ── CUSTOMER: chỉ chủ order mới được đổi trạng thái ────────────────────
        String currentUserName = SecurityContextHolder.getContext().getAuthentication().getName();
        if (!order.getUser().getUserName().equals(currentUserName)) {
            throw new AppException(ErrorCode.UNAUTHORIZED);
        }

        // ── CUSTOMER: state machine chuẩn ────────────────────────────────────────
        if (oldStatus == OrderStatus.PAID
                || oldStatus == OrderStatus.CANCELLED
                || oldStatus == OrderStatus.AWAITING_PAYMENT) {
            throw new AppException(ErrorCode.INVALID_ORDER_STATUS_TRANSITION);
        }

        // Reservation từ 2 bàn trở lên: không cho thanh toán lẻ từng bàn —
        // phải thanh toán toàn bộ đơn qua bulkCheckout (và chỉ người đặt bàn mới gọi được).
        if (newStatus == OrderStatus.PAID && isMultiTableReservation(order)) {
            throw new AppException(ErrorCode.MULTI_TABLE_ORDER_MUST_PAY_ALL);
        }

        if (newStatus == OrderStatus.PREPARE && oldStatus == OrderStatus.PENDING) {
            order.setOrderStatus(OrderStatus.PREPARE);
            order.getUser().setValidToOrder(false);

        } else if (newStatus == OrderStatus.PAID && oldStatus == OrderStatus.PREPARE) {
            if (transaction != null && transaction.getPaymentMethod() == PaymentMethod.MOMO) {
                throw new AppException(ErrorCode.PAYMENT_METHOD_MOMO_REQUIRED);
            }
            handlePaid(order, transaction);
            return orderRepository.save(order);

        } else if (newStatus == OrderStatus.CANCELLED) {
            if (oldStatus == OrderStatus.PREPARE) {
                throw new AppException(ErrorCode.CANNOT_CANCEL_ORDER);
            }
            handleCancelled(order, transaction);
            order.setOrderStatus(OrderStatus.CANCELLED);
            return orderRepository.save(order);

        } else {
            throw new AppException(ErrorCode.ORDER_STATUS_INVALID);
        }

        return orderRepository.save(order);
    }

    @Override
    @Transactional
    // @PreAuthorize("hasAnyRole('ADMIN')")
    public OrderEntity processMomoPaymentSuccess(UUID orderId, String momoTransId) {
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));

        // [FIX EDGE-3] Guard against IPN arriving after the order was already
        // cancelled manually. Marking a CANCELLED order as PAID would create an
        // inconsistent state (tables freed, ingredients returned, but now PAID).
        if (order.getOrderStatus() == OrderStatus.CANCELLED) {
            log.warn("[MoMo IPN] SUCCESS callback received for CANCELLED order {}. Ignoring.", orderId);
            return order;
        }

        TransactionEntity transaction = transactionRepository
                .findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.TRANSACTION_NOT_EXISTED));

        // Cập nhật transaction với thông tin MoMo
        transaction.setMomoTransactionId(momoTransId);
        handlePaid(order, transaction);

        return orderRepository.save(order);
    }

    @Override
    @Transactional
    // @PreAuthorize("hasAnyRole('ADMIN')")
    public void processMomoPaymentFailed(UUID orderId) {
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));

        // Đánh dấu transaction thất bại
        transactionRepository
                .findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId)
                .ifPresent(t -> {
                    t.setTransactionStatus(TransactionStatus.FAILED);
                    t.setPaymentTime(LocalDateTime.now());
                    transactionRepository.save(t);
                });

        // Tạo transaction mới PENDING để user có thể thử lại
        UserEntity user = userRepository.findById(order.getUser().getUserID())
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_EXISTED));

        TransactionEntity retryTransaction = TransactionEntity.builder()
                .order(order)
                .user(user)
                .amount(order.getTotalPrice())
                .paymentMethod(PaymentMethod.MOMO)
                .transactionStatus(TransactionStatus.PENDING)
                .build();
        transactionRepository.save(retryTransaction);

        // [FIX BUG-2] Reset to PREPARE (not PENDING): the kitchen already confirmed
        // this order. Rolling back to PENDING would force admin to re-confirm it.
        order.setOrderStatus(OrderStatus.PREPARE);
        orderRepository.save(order);
    }

    // ===================== Private helpers =====================

    public void handlePaid(OrderEntity order, TransactionEntity transaction) {
        UserEntity user = userRepository.findById(order.getUser().getUserID())
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_EXISTED));

        // Tự xử lý validToReserve bên trong; không cần check boolean bên ngoài.
        updateReservationCOMPLETEIfPresent(order);

        order.setOrderStatus(OrderStatus.PAID);
        freeTables(order);
        user.setValidToOrder(true);
        userRepository.save(user);

        if (transaction != null) {
            transaction.setTransactionStatus(TransactionStatus.SUCCESS);
            transaction.setPaymentTime(LocalDateTime.now());
            transactionRepository.save(transaction);
        }
    }

    /**
     * Tìm reservation ARRIVED đang gắn với các bàn của order vừa PAID,
     * chuyển chúng sang COMPLETED và giải phóng tài nguyên liên quan.
     *
     * Dùng JPQL query trực tiếp thay vì traverse lazy collection
     * để đảm bảo kết quả chính xác bất kể fetch strategy.
     */
    /**
     * Order có thuộc một reservation đặt từ 2 bàn trở lên không.
     * Dùng để chặn thanh toán lẻ từng bàn — bắt buộc đi qua bulkCheckout.
     */
    private boolean isMultiTableReservation(OrderEntity order) {
        ReservationEntity reservation = order.getReservation();
        return reservation != null
                && reservation.getReservationTables() != null
                && reservation.getReservationTables().size() > 1;
    }

    private void updateReservationCOMPLETEIfPresent(OrderEntity order) {
        if (order == null) return;

        List<UUID> tableIds = order.getOrderTables().stream()
                .map(ot -> ot.getTable().getTableId())
                .toList();

        if (tableIds.isEmpty()) return;

        List<ReservationEntity> arrivedReservations =
                reservationRepository.findByTableIdsAndStatusIn(
                        tableIds, List.of(ReservationStatus.ARRIVED, ReservationStatus.CONFIRMED));

        List<OrderStatus> terminalStatuses = List.of(OrderStatus.PAID, OrderStatus.CANCELLED);

        for (ReservationEntity res : arrivedReservations) {
            // Reservation nhiều bàn: mỗi bàn giờ có order riêng. Chỉ hoàn tất reservation
            // (và giải phóng TẤT CẢ bàn trong cụm) khi không còn order nào khác của
            // reservation này đang active — tránh phóng nhầm bàn của khách chưa thanh toán
            // chỉ vì 1 bàn trong cụm vừa được trả tiền trước.
            boolean hasOtherActiveOrder = orderRepository
                    .findByReservation_ReservationIdAndOrderStatusNotIn(res.getReservationId(), terminalStatuses)
                    .stream()
                    .anyMatch(o -> !o.getOrderId().equals(order.getOrderId()));
            if (hasOtherActiveOrder) continue;

            res.setReservationStatus(ReservationStatus.COMPLETED);
            res.setCheckOutTime(LocalDateTime.now());

            // Fetch user mới để tránh proxy entity không được managed — tránh Bug B4.
            userRepository.findById(res.getUser().getUserID()).ifPresent(resUser -> {
                resUser.setValidToReserve(true);
                userRepository.save(resUser);
            });

            // Giải phóng các bàn thuộc reservation phía reservation side.
            for (com.project.restaurant.domain.entities.ReservationTableEntity rt : res.getReservationTables()) {
                rt.getTable().setTableStatus(TableStatus.AVAILABLE);
                tableRepository.save(rt.getTable());
            }
        }

        if (!arrivedReservations.isEmpty()) {
            reservationRepository.saveAll(arrivedReservations);
        }
    }

    private void handleCancelled(OrderEntity order, TransactionEntity transaction) {
        returnIngredients(order);
        freeTables(order);

        // Fetch fresh thay vì dùng proxy từ order.getUser() — tránh dirty-check
        // không persist khi entity đã detached (Bug B3).
        UserEntity user = userRepository.findById(order.getUser().getUserID())
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_EXISTED));
        user.setValidToOrder(true);
        userRepository.save(user);

        if (transaction != null) {
            transaction.setTransactionStatus(TransactionStatus.FAILED);
            transaction.setPaymentTime(LocalDateTime.now());
            transactionRepository.save(transaction);
        }
    }

    private void returnIngredients(OrderEntity order) {
        if (order == null) {
            throw new AppException(ErrorCode.ORDER_NOT_EXISTED);
        }

        HashMap<UUID, IngredientEntity> ingredientsToUpdate = new HashMap<>();

        List<OrderItemEntity> orderItemEntities = order.getItems();
        if (orderItemEntities == null || orderItemEntities.isEmpty()) {
            throw new AppException(ErrorCode.ORDER_ITEMS_EMPTY);
        }

        for (OrderItemEntity orderItem : orderItemEntities) {
            ProductEntity product = orderItem.getProduct();
            if (product == null)
                throw new AppException(ErrorCode.PRODUCT_NOT_EXISTED);

            Long neededQuantity = orderItem.getQuantity();

            if (product.getProductIngredients() == null) {
                throw new AppException(ErrorCode.PRODUCT_INGREDIENTS_NOT_BLANK);
            }

            for (ProductIngredientEntity productIngredient : product.getProductIngredients()) {
                Double requiredAmountIngredient = productIngredient.getRequiredAmount();

                IngredientEntity ingredient = productIngredient.getIngredient();
                ingredient.setQuantity(ingredient.getQuantity() + requiredAmountIngredient * neededQuantity);

                ingredientsToUpdate.put(ingredient.getIngredientId(), ingredient);
            }
        }

        ingredientRepository.saveAll(ingredientsToUpdate.values());
        // Nguyên liệu đã được hoàn lại → kiểm tra lại các món có thể mở bán trở lại
        // (OUT_OF_STOCK → AVAILABLE nếu kho đã đủ cho ít nhất 1 suất).
        updateProductStatuses(ingredientsToUpdate);
    }

    private void freeTables(OrderEntity order) {
        if (order == null) {
            throw new AppException(ErrorCode.ORDER_NOT_EXISTED);
        }

        List<OrderTableEntity> orderTableEntities = order.getOrderTables();
        if (orderTableEntities == null || orderTableEntities.isEmpty()) {
            throw new AppException(ErrorCode.ORDER_TABLE_LIST_EMPTY);
        }

        HashMap<UUID, TableEntity> tablesToUpdate = new HashMap<>();

        for (OrderTableEntity orderTable : orderTableEntities) {
            TableEntity table = orderTable.getTable();
            if (table == null) {
                throw new AppException(ErrorCode.TABLE_NOT_EXISTED);
            }
            table.setTableStatus(TableStatus.AVAILABLE);
            tablesToUpdate.put(table.getTableId(), table);
        }

        tableRepository.saveAll(tablesToUpdate.values());
    }

    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public List<OrderEntity> getMyOrders() {
        var context = SecurityContextHolder.getContext();
        String userName = context.getAuthentication().getName();
        return orderRepository.findByUser_UserName(userName);
    }

    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public org.springframework.data.domain.Page<OrderEntity> getMyOrdersPaged(
            int page, int size, String sortDir,
            String fromDate, String toDate,
            com.project.restaurant.domain.enumEntity.OrderStatus status) {
        String userName = SecurityContextHolder.getContext().getAuthentication().getName();
        Sort sort = "asc".equalsIgnoreCase(sortDir)
                ? Sort.by(Sort.Order.asc("createdAt").nullsLast())
                : Sort.by(Sort.Order.desc("createdAt").nullsLast());
        java.time.LocalDateTime from = (fromDate != null && !fromDate.isBlank())
                ? java.time.LocalDate.parse(fromDate).atStartOfDay() : null;
        java.time.LocalDateTime to = (toDate != null && !toDate.isBlank())
                ? java.time.LocalDate.parse(toDate).atTime(23, 59, 59) : null;
        return orderRepository.findMyOrdersPaged(
                userName, status,
                from != null, from != null ? from : LocalDateTime.of(2000, 1, 1, 0, 0),
                to   != null, to   != null ? to   : LocalDateTime.of(2099, 12, 31, 23, 59),
                PageRequest.of(page, size, sort));
    }

    /**
     * Trả về tất cả order (kể cả PAID / CANCELLED) gắn với một reservation.
     * Dùng để hiển thị lịch sử đặt món trong ProfilePage và AdminTableDetailModal.
     */
    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public List<OrderEntity> getOrdersByReservation(UUID reservationId) {
        return orderRepository.findByReservation_ReservationId(reservationId);
    }

    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public java.util.Optional<OrderEntity> getActiveOrderByTableName(String tableName) {
        List<OrderStatus> activeStatuses = List.of(
                OrderStatus.PENDING, OrderStatus.PREPARE, OrderStatus.AWAITING_PAYMENT);
        return orderRepository.findFirstActiveByTableName(tableName, activeStatuses);
    }

    /**
     * Thanh toán CASH cho nhiều đơn hàng cùng lúc (multi-table checkout).
     * Tất cả order phải ở trạng thái PREPARE trước khi gọi hàm này.
     * Mỗi order được xử lý qua handlePaid — order đầu tiên sẽ trigger
     * reservation → COMPLETED và giải phóng toàn bộ bàn trong reservation.
     */
    @Override
    @Transactional
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public Map<String, Object> bulkCheckout(List<UUID> orderIds) {
        List<OrderEntity> orders = validateBulkPayable(orderIds);

        double totalAmount = 0.0;
        for (OrderEntity order : orders) {
            TransactionEntity tx = transactionRepository
                    .findFirstByOrder_OrderIdOrderByPaymentTimeDesc(order.getOrderId())
                    .orElseThrow(() -> new AppException(ErrorCode.TRANSACTION_NOT_EXISTED));
            totalAmount += order.getTotalPrice();
            handlePaid(order, tx);
            orderRepository.save(order);
        }

        Map<String, Object> result = new HashMap<>();
        result.put("paidCount", orders.size());
        result.put("totalAmount", totalAmount);
        result.put("message", "Đã thanh toán " + orders.size() + " bàn thành công");
        return result;
    }

    /**
     * Validate chung cho mọi hình thức thanh toán gộp nhiều bàn (CASH qua bulkCheckout,
     * MoMo qua initBulkPayment): tất cả order phải tồn tại, đang PREPARE, và nếu thuộc
     * reservation nhiều bàn thì người gọi phải là chủ reservation đó (hoặc admin).
     */
    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public List<OrderEntity> validateBulkPayable(List<UUID> orderIds) {
        if (orderIds == null || orderIds.isEmpty()) {
            throw new AppException(ErrorCode.ORDER_ITEMS_EMPTY);
        }

        List<OrderEntity> orders = orderIds.stream()
                .map(id -> orderRepository.findById(id)
                        .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED)))
                .collect(Collectors.toList());

        for (OrderEntity order : orders) {
            if (order.getOrderStatus() != OrderStatus.PREPARE) {
                throw new AppException(ErrorCode.INVALID_ORDER_STATUS_TRANSITION);
            }
        }

        // Đơn từ reservation nhiều bàn: chỉ người đã đặt những bàn đó (chủ reservation)
        // mới có quyền thanh toán, và khi thanh toán phải thanh toán toàn bộ đơn cùng lúc.
        boolean isAdmin = SecurityContextHolder.getContext().getAuthentication()
                .getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().contains("ADMIN"));
        if (!isAdmin) {
            String currentUserName = SecurityContextHolder.getContext().getAuthentication().getName();
            for (OrderEntity order : orders) {
                ReservationEntity reservation = order.getReservation();
                if (reservation != null && (reservation.getReservationTables() != null
                        && reservation.getReservationTables().size() > 1)) {
                    String ownerName = reservation.getUser() != null ? reservation.getUser().getUserName() : null;
                    if (ownerName == null || !ownerName.equals(currentUserName)) {
                        throw new AppException(ErrorCode.MULTI_TABLE_PAYMENT_REQUIRES_OWNER);
                    }
                } else if (!order.getUser().getUserName().equals(currentUserName)) {
                    throw new AppException(ErrorCode.UNAUTHORIZED);
                }
            }
        }

        return orders;
    }

    @Override
    @Transactional
    public void processMomoBulkPaymentSuccess(List<UUID> orderIds, String momoTransId) {
        for (UUID orderId : orderIds) {
            OrderEntity order = orderRepository.findById(orderId)
                    .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));

            if (order.getOrderStatus() == OrderStatus.CANCELLED) {
                log.warn("[MoMo Bulk IPN] SUCCESS callback received for CANCELLED order {}. Skipping.", orderId);
                continue;
            }

            TransactionEntity transaction = transactionRepository
                    .findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId)
                    .orElseThrow(() -> new AppException(ErrorCode.TRANSACTION_NOT_EXISTED));

            transaction.setMomoTransactionId(momoTransId);
            handlePaid(order, transaction);
            orderRepository.save(order);
        }
    }

    @Override
    @Transactional
    public void processMomoBulkPaymentFailed(List<UUID> orderIds) {
        for (UUID orderId : orderIds) {
            OrderEntity order = orderRepository.findById(orderId)
                    .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));

            transactionRepository
                    .findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId)
                    .ifPresent(t -> {
                        t.setTransactionStatus(TransactionStatus.FAILED);
                        t.setPaymentTime(LocalDateTime.now());
                        transactionRepository.save(t);
                    });

            UserEntity user = userRepository.findById(order.getUser().getUserID())
                    .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_EXISTED));

            TransactionEntity retryTransaction = TransactionEntity.builder()
                    .order(order)
                    .user(user)
                    .amount(order.getTotalPrice())
                    .paymentMethod(PaymentMethod.MOMO)
                    .transactionStatus(TransactionStatus.PENDING)
                    .build();
            transactionRepository.save(retryTransaction);

            // [FIX BUG-2] Reset to PREPARE (not PENDING): bếp đã xác nhận đơn này rồi.
            order.setOrderStatus(OrderStatus.PREPARE);
            orderRepository.save(order);
        }
    }

    @Override
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
    public void deleteOrder(UUID orderId) {
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));

        // Hoàn nguyên side-effects nếu order vẫn còn active
        boolean isActive = order.getOrderStatus() == OrderStatus.PENDING
                || order.getOrderStatus() == OrderStatus.PREPARE
                || order.getOrderStatus() == OrderStatus.AWAITING_PAYMENT;

        if (isActive) {
            returnIngredients(order);
            freeTables(order);

            UserEntity user = userRepository.findById(order.getUser().getUserID())
                    .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_EXISTED));
            boolean isTableAccount = user.getUserName().startsWith("table_");
            if (!isTableAccount) {
                user.setValidToOrder(true);
                userRepository.save(user);
            }
        }

        orderRepository.delete(order);
    }

    /**
     * Sau mỗi lần trừ hoặc hoàn nguyên liệu, kiểm tra lại status của tất cả Product
     * có sử dụng các nguyên liệu vừa thay đổi:
     *  - Nếu bất kỳ nguyên liệu nào không đủ cho 1 suất → OUT_OF_STOCK
     *  - Nếu tất cả nguyên liệu đủ cho ít nhất 1 suất     → AVAILABLE
     */
    private void updateProductStatuses(Map<UUID, IngredientEntity> updatedIngredients) {
        if (updatedIngredients == null || updatedIngredients.isEmpty()) return;

        // Tìm tất cả product dùng ít nhất một nguyên liệu vừa bị thay đổi
        List<ProductEntity> affectedProducts =
                productRepository.findByIngredientIds(updatedIngredients.keySet());

        List<ProductEntity> toSave = new ArrayList<>();
        for (ProductEntity product : affectedProducts) {
            boolean canMakeOne = product.getProductIngredients().stream()
                    .allMatch(pi -> {
                        IngredientEntity ing = pi.getIngredient();
                        if (ing == null) return false; // recipe còn tham chiếu ingredient đã xóa
                        // Ưu tiên dùng giá trị đã cập nhật trong memory (tránh đọc DB cũ)
                        IngredientEntity updated = updatedIngredients.get(ing.getIngredientId());
                        double available = (updated != null) ? updated.getQuantity() : ing.getQuantity();
                        return available >= pi.getRequiredAmount();
                    });

            ProductStatus newStatus = canMakeOne ? ProductStatus.AVAILABLE : ProductStatus.OUT_OF_STOCK;
            if (product.getStatus() != newStatus) {
                product.setStatus(newStatus);
                toSave.add(product);
            }
        }

        if (!toSave.isEmpty()) {
            productRepository.saveAll(toSave);
        }
    }
}
