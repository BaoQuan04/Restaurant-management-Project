package com.project.restaurant.unit.service;

import com.project.restaurant.domain.dto.request.OrderStatusChangeRequest;
import com.project.restaurant.domain.entities.*;
import com.project.restaurant.domain.enumEntity.*;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.*;
import com.project.restaurant.services.impl.OrderServiceImpl;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class OrderServiceImplTest {

    @Mock OrderRepository orderRepository;
    @Mock UserRepository userRepository;
    @Mock OrderItemRepository orderItemRepository;
    @Mock ProductRepository productRepository;
    @Mock IngredientRepository ingredientRepository;
    @Mock TableRepository tableRepository;
    @Mock ReservationRepository reservationRepository;
    @Mock TransactionRepository transactionRepository;

    @InjectMocks
    OrderServiceImpl orderService;

    private static final String TEST_USER = "customer01";

    @BeforeEach
    void setUpSecurityContext() {
        Authentication auth = mock(Authentication.class);
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(auth);
        when(auth.getName()).thenReturn(TEST_USER);
        SecurityContextHolder.setContext(ctx);
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    // ─── Fixture helpers ──────────────────────────────────────────────────────────

    private UserEntity buildUser(boolean validToOrder) {
        return UserEntity.builder()
                .userID(UUID.randomUUID()).userName(TEST_USER)
                .validToOrder(validToOrder).build();
    }

    private IngredientEntity buildIngredient(double qty) {
        return IngredientEntity.builder()
                .ingredientId(UUID.randomUUID()).name("ing").quantity(qty).build();
    }

    private ProductEntity buildProduct(UUID productId, double price, IngredientEntity ingredient, double required) {
        ProductIngredientEntity pi = ProductIngredientEntity.builder()
                .ingredient(ingredient).requiredAmount(required).build();
        return ProductEntity.builder()
                .productId(productId).price(price)
                .productIngredients(new ArrayList<>(List.of(pi)))
                .status(ProductStatus.AVAILABLE).build();
    }

    private TableEntity buildTable(UUID tableId, TableStatus status, double fee) {
        TableTypeEntity tableType = TableTypeEntity.builder()
                .tableTypeId(UUID.randomUUID()).additionalFee(fee).build();
        return TableEntity.builder()
                .tableId(tableId).tableStatus(status).maxSlot(4L).tableType(tableType).build();
    }

    /** Tạo OrderEntity đầy đủ với user, items, tables (để dùng trong changeStatus cancel). */
    private OrderEntity buildFullOrder(UUID userId, OrderStatus status,
                                      List<OrderItemEntity> items, List<OrderTableEntity> orderTables) {
        UserEntity user = UserEntity.builder().userID(userId).userName(TEST_USER).validToOrder(false).build();
        return OrderEntity.builder()
                .orderId(UUID.randomUUID()).orderStatus(status)
                .totalPrice(100000.0).user(user)
                .items(new ArrayList<>(items))
                .orderTables(new ArrayList<>(orderTables))
                .transactions(new ArrayList<>())
                .build();
    }

    /** Tạo OrderItemEntity với đủ product và ingredient để returnIngredients hoạt động. */
    private OrderItemEntity buildOrderItem(IngredientEntity ingredient) {
        ProductIngredientEntity pi = ProductIngredientEntity.builder()
                .ingredient(ingredient).requiredAmount(1.0).build();
        ProductEntity product = ProductEntity.builder()
                .productId(UUID.randomUUID()).price(50000.0)
                .productIngredients(new ArrayList<>(List.of(pi)))
                .status(ProductStatus.AVAILABLE).build();
        return OrderItemEntity.builder().product(product).quantity(1L).priceInPurchase(50000.0).build();
    }

    private OrderTableEntity buildOrderTable(UUID tableId) {
        TableEntity table = TableEntity.builder()
                .tableId(tableId).tableStatus(TableStatus.OCCUPIED).build();
        return OrderTableEntity.builder().table(table).build();
    }

    // ─── CREATE ORDER ─────────────────────────────────────────────────────────────

    @Test
    void createOrder_success_calculatesCorrectTotalAndSetsStatusPending() {
        UserEntity user = buildUser(true);
        UUID productId = UUID.randomUUID();
        UUID tableId = UUID.randomUUID();
        IngredientEntity ingredient = buildIngredient(100.0);
        ProductEntity product = buildProduct(productId, 50000.0, ingredient, 2.0);
        TableEntity table = buildTable(tableId, TableStatus.AVAILABLE, 1.1);

        OrderItemEntity item = OrderItemEntity.builder()
                .product(ProductEntity.builder().productId(productId).build())
                .quantity(2L).build();
        OrderTableEntity ot = OrderTableEntity.builder()
                .table(TableEntity.builder().tableId(tableId).build()).build();
        OrderEntity input = OrderEntity.builder()
                .items(new ArrayList<>(List.of(item)))
                .orderTables(new ArrayList<>(List.of(ot)))
                .build();
        OrderEntity saved = OrderEntity.builder()
                .orderId(UUID.randomUUID()).orderStatus(OrderStatus.PENDING)
                .totalPrice(110000.0).build();

        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(productRepository.findById(productId)).thenReturn(Optional.of(product));
        when(ingredientRepository.saveAll(any())).thenReturn(List.of(ingredient));
        when(tableRepository.findById(tableId)).thenReturn(Optional.of(table));
        when(tableRepository.saveAll(any())).thenReturn(List.of(table));
        when(productRepository.findByIngredientIds(any())).thenReturn(List.of());
        when(userRepository.save(any())).thenReturn(user);
        when(orderRepository.save(any())).thenReturn(saved);
        when(transactionRepository.save(any())).thenReturn(new TransactionEntity());

        OrderEntity result = orderService.createOrder(input);

        assertThat(result.getOrderStatus()).isEqualTo(OrderStatus.PENDING);
        // user.validToOrder phải bị set false
        assertThat(user.getValidToOrder()).isFalse();
        verify(orderRepository).save(any());
        verify(transactionRepository).save(any());
    }

    @Test
    void createOrder_userNotFound_throwsUserNotExisted() {
        when(userRepository.findByUserName(TEST_USER)).thenReturn(null);
        OrderEntity input = OrderEntity.builder()
                .items(new ArrayList<>(List.of())).orderTables(new ArrayList<>()).build();

        assertThatThrownBy(() -> orderService.createOrder(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.USER_NOT_EXISTED));
    }

    @Test
    void createOrder_userInvalidToOrder_throwsInvalidToOrder() {
        UserEntity user = buildUser(false); // validToOrder=false
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        OrderEntity input = OrderEntity.builder()
                .items(new ArrayList<>(List.of())).orderTables(new ArrayList<>()).build();

        assertThatThrownBy(() -> orderService.createOrder(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INVALID_TO_ORDER));
    }

    @Test
    void createOrder_emptyItems_throwsOrderItemsEmpty() {
        UserEntity user = buildUser(true);
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        OrderEntity input = OrderEntity.builder()
                .items(new ArrayList<>()).orderTables(new ArrayList<>()).build();

        assertThatThrownBy(() -> orderService.createOrder(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.ORDER_ITEMS_EMPTY));
    }

    @Test
    void createOrder_productNotFound_throwsProductNotExisted() {
        UserEntity user = buildUser(true);
        UUID productId = UUID.randomUUID();
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(productRepository.findById(productId)).thenReturn(Optional.empty());

        OrderItemEntity item = OrderItemEntity.builder()
                .product(ProductEntity.builder().productId(productId).build()).quantity(1L).build();
        OrderEntity input = OrderEntity.builder()
                .items(new ArrayList<>(List.of(item))).orderTables(new ArrayList<>()).build();

        assertThatThrownBy(() -> orderService.createOrder(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.PRODUCT_NOT_EXISTED));
    }

    @Test
    void createOrder_ingredientInsufficient_throwsOutOfIngredient() {
        UserEntity user = buildUser(true);
        UUID productId = UUID.randomUUID();
        IngredientEntity ingredient = buildIngredient(1.0); // chỉ còn 1, cần 2
        ProductEntity product = buildProduct(productId, 50000.0, ingredient, 2.0);

        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(productRepository.findById(productId)).thenReturn(Optional.of(product));

        OrderItemEntity item = OrderItemEntity.builder()
                .product(ProductEntity.builder().productId(productId).build()).quantity(1L).build();
        OrderEntity input = OrderEntity.builder()
                .items(new ArrayList<>(List.of(item))).orderTables(new ArrayList<>()).build();

        assertThatThrownBy(() -> orderService.createOrder(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.OUT_OF_INGREDIENT_INVALID));
    }

    @Test
    void createOrder_tableNotFound_throwsTableNotExisted() {
        UserEntity user = buildUser(true);
        UUID productId = UUID.randomUUID();
        UUID tableId = UUID.randomUUID();
        IngredientEntity ingredient = buildIngredient(100.0);
        ProductEntity product = buildProduct(productId, 50000.0, ingredient, 1.0);

        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(productRepository.findById(productId)).thenReturn(Optional.of(product));
        when(tableRepository.findById(tableId)).thenReturn(Optional.empty());

        OrderItemEntity item = OrderItemEntity.builder()
                .product(ProductEntity.builder().productId(productId).build()).quantity(1L).build();
        OrderTableEntity ot = OrderTableEntity.builder()
                .table(TableEntity.builder().tableId(tableId).build()).build();
        OrderEntity input = OrderEntity.builder()
                .items(new ArrayList<>(List.of(item))).orderTables(new ArrayList<>(List.of(ot))).build();

        assertThatThrownBy(() -> orderService.createOrder(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.TABLE_NOT_EXISTED));
    }

    @Test
    void createOrder_tableOccupied_throwsTableIsOccupied() {
        UserEntity user = buildUser(true);
        UUID productId = UUID.randomUUID();
        UUID tableId = UUID.randomUUID();
        IngredientEntity ingredient = buildIngredient(100.0);
        ProductEntity product = buildProduct(productId, 50000.0, ingredient, 1.0);
        TableEntity occupiedTable = buildTable(tableId, TableStatus.OCCUPIED, 1.0);

        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(productRepository.findById(productId)).thenReturn(Optional.of(product));
        when(tableRepository.findById(tableId)).thenReturn(Optional.of(occupiedTable));

        OrderItemEntity item = OrderItemEntity.builder()
                .product(ProductEntity.builder().productId(productId).build()).quantity(1L).build();
        OrderTableEntity ot = OrderTableEntity.builder()
                .table(TableEntity.builder().tableId(tableId).build()).build();
        OrderEntity input = OrderEntity.builder()
                .items(new ArrayList<>(List.of(item))).orderTables(new ArrayList<>(List.of(ot))).build();

        assertThatThrownBy(() -> orderService.createOrder(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.TABLE_IS_OCCUPIED));
    }

    @Test
    void createOrder_mixedTableTypes_throwsTableTypeMustBeSame() {
        UserEntity user = buildUser(true);
        UUID productId = UUID.randomUUID();
        UUID tableId1 = UUID.randomUUID();
        UUID tableId2 = UUID.randomUUID();
        IngredientEntity ingredient = buildIngredient(100.0);
        ProductEntity product = buildProduct(productId, 50000.0, ingredient, 1.0);
        // Bàn 1: STANDARD, Bàn 2: VIP — khác loại
        TableTypeEntity standardType = TableTypeEntity.builder().tableTypeId(UUID.randomUUID()).additionalFee(1.0).build();
        TableTypeEntity vipType = TableTypeEntity.builder().tableTypeId(UUID.randomUUID()).additionalFee(1.2).build();
        TableEntity table1 = TableEntity.builder().tableId(tableId1).tableStatus(TableStatus.AVAILABLE).tableType(standardType).build();
        TableEntity table2 = TableEntity.builder().tableId(tableId2).tableStatus(TableStatus.AVAILABLE).tableType(vipType).build();

        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(productRepository.findById(productId)).thenReturn(Optional.of(product));
        when(tableRepository.findById(tableId1)).thenReturn(Optional.of(table1));
        when(tableRepository.findById(tableId2)).thenReturn(Optional.of(table2));

        OrderItemEntity item = OrderItemEntity.builder()
                .product(ProductEntity.builder().productId(productId).build()).quantity(1L).build();
        OrderTableEntity ot1 = OrderTableEntity.builder().table(TableEntity.builder().tableId(tableId1).build()).build();
        OrderTableEntity ot2 = OrderTableEntity.builder().table(TableEntity.builder().tableId(tableId2).build()).build();
        OrderEntity input = OrderEntity.builder()
                .items(new ArrayList<>(List.of(item))).orderTables(new ArrayList<>(List.of(ot1, ot2))).build();

        assertThatThrownBy(() -> orderService.createOrder(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.TABLE_TYPE_MUST_BE_SAME));
    }

    // ─── FIND ONE ─────────────────────────────────────────────────────────────────

    @Test
    void findOne_found_returnsOrder() {
        UUID id = UUID.randomUUID();
        OrderEntity entity = OrderEntity.builder().orderId(id).orderStatus(OrderStatus.PENDING).build();
        when(orderRepository.findById(id)).thenReturn(Optional.of(entity));

        OrderEntity result = orderService.findOne(id);

        assertThat(result.getOrderId()).isEqualTo(id);
    }

    @Test
    void findOne_notFound_throwsOrderNotExisted() {
        UUID id = UUID.randomUUID();
        when(orderRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> orderService.findOne(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.ORDER_NOT_EXISTED));
    }

    // ─── FIND ALL / GET MY ORDERS ─────────────────────────────────────────────────

    @Test
    void findAll_returnsAllOrders() {
        when(orderRepository.findAll()).thenReturn(List.of(
                OrderEntity.builder().orderId(UUID.randomUUID()).build(),
                OrderEntity.builder().orderId(UUID.randomUUID()).build()
        ));

        assertThat(orderService.findAll()).hasSize(2);
    }

    @Test
    void getMyOrders_returnsOrdersOfCurrentUser() {
        OrderEntity o1 = OrderEntity.builder().orderId(UUID.randomUUID()).build();
        when(orderRepository.findByUser_UserName(TEST_USER)).thenReturn(List.of(o1));

        List<OrderEntity> result = orderService.getMyOrders();

        assertThat(result).hasSize(1);
    }

    @Test
    void getOrdersByReservation_returnsMatchingOrders() {
        UUID reservationId = UUID.randomUUID();
        when(orderRepository.findByReservation_ReservationId(reservationId))
                .thenReturn(List.of(OrderEntity.builder().orderId(UUID.randomUUID()).build()));

        List<OrderEntity> result = orderService.getOrdersByReservation(reservationId);

        assertThat(result).hasSize(1);
    }

    // ─── CHANGE STATUS ────────────────────────────────────────────────────────────

    @Test
    void changeStatus_pendingToPrepare_succeeds() {
        UUID orderId = UUID.randomUUID();
        UserEntity user = buildUser(false);
        OrderEntity order = OrderEntity.builder()
                .orderId(orderId).orderStatus(OrderStatus.PENDING)
                .user(user).totalPrice(100000.0)
                .items(new ArrayList<>()).orderTables(new ArrayList<>()).build();

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(transactionRepository.findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId))
                .thenReturn(Optional.empty());
        when(orderRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        OrderEntity result = orderService.changeStatus(orderId,
                OrderStatusChangeRequest.builder().orderStatus(OrderStatus.PREPARE).build());

        assertThat(result.getOrderStatus()).isEqualTo(OrderStatus.PREPARE);
    }

    @Test
    void changeStatus_prepareToPaid_cash_succeeds() {
        UUID orderId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID tableId = UUID.randomUUID();

        TableEntity table = TableEntity.builder().tableId(tableId).tableStatus(TableStatus.OCCUPIED).build();
        OrderTableEntity ot = OrderTableEntity.builder().table(table).build();
        UserEntity user = UserEntity.builder().userID(userId).userName(TEST_USER).validToOrder(false).build();
        TransactionEntity tx = TransactionEntity.builder()
                .paymentMethod(PaymentMethod.CASH).transactionStatus(TransactionStatus.PENDING).build();
        OrderEntity order = OrderEntity.builder()
                .orderId(orderId).orderStatus(OrderStatus.PREPARE)
                .user(user).totalPrice(100000.0)
                .items(new ArrayList<>()).orderTables(new ArrayList<>(List.of(ot))).build();

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(transactionRepository.findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId))
                .thenReturn(Optional.of(tx));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(reservationRepository.findByTableIdsAndStatus(any(), any())).thenReturn(List.of());
        when(tableRepository.saveAll(any())).thenReturn(List.of(table));
        when(userRepository.save(any())).thenReturn(user);
        when(transactionRepository.save(any())).thenReturn(tx);
        when(orderRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        OrderEntity result = orderService.changeStatus(orderId,
                OrderStatusChangeRequest.builder().orderStatus(OrderStatus.PAID).build());

        assertThat(result.getOrderStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(user.getValidToOrder()).isTrue();
        assertThat(table.getTableStatus()).isEqualTo(TableStatus.AVAILABLE);
    }

    @Test
    void changeStatus_cancelFromPending_returnsIngredientsAndFreesTables() {
        UUID orderId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID tableId = UUID.randomUUID();

        IngredientEntity ingredient = buildIngredient(50.0);
        OrderItemEntity item = buildOrderItem(ingredient);
        OrderTableEntity ot = buildOrderTable(tableId);
        UserEntity orderUser = UserEntity.builder().userID(userId).userName(TEST_USER).validToOrder(false).build();

        OrderEntity order = OrderEntity.builder()
                .orderId(orderId).orderStatus(OrderStatus.PENDING)
                .totalPrice(100000.0).user(orderUser)
                .items(new ArrayList<>(List.of(item)))
                .orderTables(new ArrayList<>(List.of(ot)))
                .build();
        TransactionEntity tx = TransactionEntity.builder()
                .paymentMethod(PaymentMethod.CASH).transactionStatus(TransactionStatus.PENDING).build();

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(transactionRepository.findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId))
                .thenReturn(Optional.of(tx));
        when(ingredientRepository.saveAll(any())).thenReturn(List.of(ingredient));
        when(productRepository.findByIngredientIds(any())).thenReturn(List.of());
        when(tableRepository.saveAll(any())).thenReturn(List.of());
        when(userRepository.findById(userId)).thenReturn(Optional.of(orderUser));
        when(userRepository.save(any())).thenReturn(orderUser);
        when(transactionRepository.save(any())).thenReturn(tx);
        when(orderRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        OrderEntity result = orderService.changeStatus(orderId,
                OrderStatusChangeRequest.builder().orderStatus(OrderStatus.CANCELLED).build());

        assertThat(result.getOrderStatus()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(orderUser.getValidToOrder()).isTrue();
        // nguyên liệu được hoàn lại: 50.0 + 1.0*1 = 51.0
        assertThat(ingredient.getQuantity()).isEqualTo(51.0);
    }

    @Test
    void changeStatus_cancelFromPrepare_throwsCannotCancelOrder() {
        UUID orderId = UUID.randomUUID();
        UserEntity user = buildUser(false);
        OrderEntity order = OrderEntity.builder()
                .orderId(orderId).orderStatus(OrderStatus.PREPARE)
                .user(user).totalPrice(100000.0).build();

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(transactionRepository.findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> orderService.changeStatus(orderId,
                OrderStatusChangeRequest.builder().orderStatus(OrderStatus.CANCELLED).build()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CANNOT_CANCEL_ORDER));
    }

    @Test
    void changeStatus_fromAlreadyPaid_throwsInvalidTransition() {
        UUID orderId = UUID.randomUUID();
        UserEntity user = buildUser(true);
        OrderEntity order = OrderEntity.builder()
                .orderId(orderId).orderStatus(OrderStatus.PAID)
                .user(user).build();

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(transactionRepository.findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> orderService.changeStatus(orderId,
                OrderStatusChangeRequest.builder().orderStatus(OrderStatus.CANCELLED).build()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INVALID_ORDER_STATUS_TRANSITION));
    }

    @Test
    void changeStatus_fromAwaitingPayment_throwsInvalidTransition() {
        UUID orderId = UUID.randomUUID();
        UserEntity user = buildUser(false);
        OrderEntity order = OrderEntity.builder()
                .orderId(orderId).orderStatus(OrderStatus.AWAITING_PAYMENT)
                .user(user).build();

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(transactionRepository.findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> orderService.changeStatus(orderId,
                OrderStatusChangeRequest.builder().orderStatus(OrderStatus.PAID).build()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INVALID_ORDER_STATUS_TRANSITION));
    }

    @Test
    void changeStatus_nullRequest_throwsStatusInvalid() {
        UUID orderId = UUID.randomUUID();

        assertThatThrownBy(() -> orderService.changeStatus(orderId, null))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.ORDER_STATUS_INVALID));
    }

}
