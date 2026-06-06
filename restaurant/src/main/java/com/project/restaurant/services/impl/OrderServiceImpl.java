package com.project.restaurant.services.impl;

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
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import java.time.LocalDateTime;
import java.util.*;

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

        UUID sameTableTypeId = null;
        Double tableFee = 0.0;
        HashMap<UUID, TableEntity> tableToUpdate = new HashMap<>();

        for (OrderTableEntity orderTable : orderTableEntities) {
            TableEntity tableEntity = tableRepository.findById(orderTable.getTable().getTableId())
                    .orElseThrow(() -> new AppException(ErrorCode.TABLE_NOT_EXISTED));

            if (tableEntity.getTableStatus() == TableStatus.OCCUPIED) {
                throw new AppException(ErrorCode.TABLE_IS_OCCUPIED);
            }

            if (sameTableTypeId == null) {
                sameTableTypeId = tableEntity.getTableType().getTableTypeId();
                tableFee = tableEntity.getTableType().getAdditionalFee();
            } else {
                if (!sameTableTypeId.equals(tableEntity.getTableType().getTableTypeId())) {
                    throw new AppException(ErrorCode.TABLE_TYPE_MUST_BE_SAME);
                }
            }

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

        // Gắn reservation nếu FE truyền reservationId.
        // OrderMapper tạo ReservationEntity proxy shell chỉ có reservationId.
        // Fetch entity đầy đủ từ DB để tránh reference dangling khi JPA cascade save.
        if (orderEntity.getReservation() != null) {
            UUID reservationId = orderEntity.getReservation().getReservationId();
            if (reservationId != null) {
                ReservationEntity reservation = reservationRepository.findById(reservationId)
                        .orElse(null); // null-safe: walk-in order không truyền reservationId
                orderEntity.setReservation(reservation);
            } else {
                orderEntity.setReservation(null);
            }
        }

        orderEntity.setOrderStatus(OrderStatus.PENDING);
        orderEntity.setUser(user);
        orderEntity.setTotalPrice(totalPrice * tableFee);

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
    public Page<OrderEntity> searchOrders(OrderStatus status, String keyword, int page, int size) {
        return orderRepository.searchOrders(
                status, 
                keyword, 
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "orderId"))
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

        // Lấy transaction PENDING của order này
        TransactionEntity transaction = transactionRepository
                .findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId)
                .orElse(null);

        // Trạng thái đã kết thúc hoặc đang chờ MoMo → không cho thay đổi thủ công
        if (oldStatus == OrderStatus.PAID
                || oldStatus == OrderStatus.CANCELLED
                || oldStatus == OrderStatus.AWAITING_PAYMENT) {
            throw new AppException(ErrorCode.INVALID_ORDER_STATUS_TRANSITION);
        }

        if (newStatus == OrderStatus.PREPARE && oldStatus == OrderStatus.PENDING) {
            order.setOrderStatus(OrderStatus.PREPARE);
            order.getUser().setValidToOrder(false);

        } else if (newStatus == OrderStatus.PAID && oldStatus == OrderStatus.PREPARE) {
            // Thanh toán MoMo phải đi qua PaymentController
            if (transaction != null && transaction.getPaymentMethod() == PaymentMethod.MOMO) {
                throw new AppException(ErrorCode.PAYMENT_METHOD_MOMO_REQUIRED);
            }
            handlePaid(order, transaction);

        } else if (newStatus == OrderStatus.CANCELLED) {
            if (oldStatus == OrderStatus.PREPARE) {
                throw new AppException(ErrorCode.CANNOT_CANCEL_ORDER);
            }
            handleCancelled(order, transaction);

        } else {
            throw new AppException(ErrorCode.ORDER_STATUS_INVALID);
        }

        order.setOrderStatus(newStatus);
        return orderRepository.save(order);
    }

    @Override
    @Transactional
    // @PreAuthorize("hasAnyRole('ADMIN')")
    public OrderEntity processMomoPaymentSuccess(UUID orderId, String momoTransId) {
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));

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

        order.setOrderStatus(OrderStatus.PENDING);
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
    private void updateReservationCOMPLETEIfPresent(OrderEntity order) {
        if (order == null) return;

        List<UUID> tableIds = order.getOrderTables().stream()
                .map(ot -> ot.getTable().getTableId())
                .toList();

        if (tableIds.isEmpty()) return;

        List<ReservationEntity> arrivedReservations =
                reservationRepository.findByTableIdsAndStatus(tableIds, ReservationStatus.ARRIVED);

        for (ReservationEntity res : arrivedReservations) {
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

    /**
     * Trả về tất cả order (kể cả PAID / CANCELLED) gắn với một reservation.
     * Dùng để hiển thị lịch sử đặt món trong ProfilePage và AdminTableDetailModal.
     */
    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public List<OrderEntity> getOrdersByReservation(UUID reservationId) {
        return orderRepository.findByReservation_ReservationId(reservationId);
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
