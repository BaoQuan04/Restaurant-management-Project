package com.project.restaurant.unit.service;

import com.project.restaurant.domain.entities.IngredientEntity;
import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.domain.entities.OrderItemEntity;
import com.project.restaurant.domain.entities.OrderTableEntity;
import com.project.restaurant.domain.entities.ProductEntity;
import com.project.restaurant.domain.entities.ProductIngredientEntity;
import com.project.restaurant.domain.entities.TableEntity;
import com.project.restaurant.domain.entities.TableTypeEntity;
import com.project.restaurant.domain.entities.TransactionEntity;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import com.project.restaurant.domain.enumEntity.TransactionStatus;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.IngredientRepository;
import com.project.restaurant.repositories.OrderItemRepository;
import com.project.restaurant.repositories.OrderRepository;
import com.project.restaurant.repositories.TransactionRepository;
import com.project.restaurant.services.ProductService;
import com.project.restaurant.services.impl.OrderItemServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class OrderItemServiceImplTest {

    @Mock
    OrderItemRepository orderItemRepository;

    @Mock
    OrderRepository orderRepository;

    @Mock
    IngredientRepository ingredientRepository;

    @Mock
    TransactionRepository transactionRepository;

    @Mock
    ProductService productService;

    @InjectMocks
    OrderItemServiceImpl orderItemService;

    // ─── Helpers ──────────────────────────────────────────────────────────────────

    private ProductIngredientEntity recipe(double requiredAmount, double availableQty) {
        IngredientEntity ingredient = IngredientEntity.builder()
                .ingredientId(UUID.randomUUID()).quantity(availableQty).build();
        return ProductIngredientEntity.builder()
                .ingredient(ingredient).requiredAmount(requiredAmount).build();
    }

    private ProductEntity product(double price, List<ProductIngredientEntity> recipes) {
        return ProductEntity.builder()
                .productId(UUID.randomUUID()).price(price).productIngredients(recipes).build();
    }

    private OrderEntity pendingOrder(UUID orderId) {
        TableTypeEntity tableType = TableTypeEntity.builder().additionalFee(1.0).build();
        TableEntity table = TableEntity.builder().tableType(tableType).build();
        OrderTableEntity orderTable = OrderTableEntity.builder().table(table).build();

        OrderEntity order = OrderEntity.builder()
                .orderId(orderId)
                .orderStatus(OrderStatus.PENDING)
                .items(new ArrayList<>())
                .orderTables(List.of(orderTable))
                .totalPrice(0.0)
                .build();
        return order;
    }

    // ─── SUCCESS ──────────────────────────────────────────────────────────────────

    @Test
    void createOrderItem_success_deductsIngredientsAndSavesItem() {
        UUID orderId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();

        ProductIngredientEntity recipeItem = recipe(2.0, 10.0);
        ProductEntity product = product(50000.0, new ArrayList<>(List.of(recipeItem)));
        product.setProductId(productId);

        OrderEntity order = pendingOrder(orderId);

        OrderItemEntity input = OrderItemEntity.builder().quantity(2L).build();
        OrderItemEntity saved = OrderItemEntity.builder()
                .orderItemId(UUID.randomUUID()).quantity(2L).priceInPurchase(50000.0).build();

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(productService.isExists(productId)).thenReturn(true);
        when(productService.findById(productId)).thenReturn(product);
        when(orderItemRepository.save(any())).thenReturn(saved);
        when(orderRepository.save(any())).thenReturn(order);
        when(transactionRepository.findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId))
                .thenReturn(Optional.empty());

        OrderItemEntity result = orderItemService.createOrderItem(input, orderId, productId);

        assertThat(result.getOrderItemId()).isNotNull();
        assertThat(result.getPriceInPurchase()).isEqualTo(50000.0);
        verify(ingredientRepository).saveAll(any());
        verify(orderRepository).save(order);
    }

    @Test
    void createOrderItem_setPriceFromProduct_notFromClient() {
        UUID orderId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();

        ProductIngredientEntity recipeItem = recipe(1.0, 5.0);
        ProductEntity product = product(75000.0, new ArrayList<>(List.of(recipeItem)));
        product.setProductId(productId);

        OrderEntity order = pendingOrder(orderId);

        OrderItemEntity input = OrderItemEntity.builder().quantity(1L).priceInPurchase(0.0).build();
        OrderItemEntity saved = OrderItemEntity.builder()
                .orderItemId(UUID.randomUUID()).quantity(1L).priceInPurchase(75000.0).build();

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(productService.isExists(productId)).thenReturn(true);
        when(productService.findById(productId)).thenReturn(product);
        when(orderItemRepository.save(any())).thenReturn(saved);
        when(orderRepository.save(any())).thenReturn(order);
        when(transactionRepository.findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId))
                .thenReturn(Optional.empty());

        OrderItemEntity result = orderItemService.createOrderItem(input, orderId, productId);

        assertThat(result.getPriceInPurchase()).isEqualTo(75000.0);
    }

    // ─── ORDER NOT FOUND ──────────────────────────────────────────────────────────

    @Test
    void createOrderItem_orderNotFound_throwsOrderNotExisted() {
        UUID orderId = UUID.randomUUID();
        when(orderRepository.findById(orderId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> orderItemService.createOrderItem(new OrderItemEntity(), orderId, UUID.randomUUID()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.ORDER_NOT_EXISTED));
    }

    // ─── INVALID ORDER STATUS ─────────────────────────────────────────────────────

    @Test
    void createOrderItem_orderStatusPaid_throwsInvalidTransition() {
        UUID orderId = UUID.randomUUID();
        OrderEntity order = OrderEntity.builder()
                .orderId(orderId).orderStatus(OrderStatus.PAID).items(new ArrayList<>()).build();
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderItemService.createOrderItem(
                OrderItemEntity.builder().quantity(1L).build(), orderId, UUID.randomUUID()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INVALID_ORDER_STATUS_TRANSITION));
    }

    @Test
    void createOrderItem_orderStatusCancelled_throwsInvalidTransition() {
        UUID orderId = UUID.randomUUID();
        OrderEntity order = OrderEntity.builder()
                .orderId(orderId).orderStatus(OrderStatus.CANCELLED).items(new ArrayList<>()).build();
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderItemService.createOrderItem(
                OrderItemEntity.builder().quantity(1L).build(), orderId, UUID.randomUUID()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INVALID_ORDER_STATUS_TRANSITION));
    }

    // ─── INVALID QUANTITY ─────────────────────────────────────────────────────────

    @Test
    void createOrderItem_quantityNull_throwsQuantityInvalid() {
        UUID orderId = UUID.randomUUID();
        OrderEntity order = pendingOrder(orderId);
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderItemService.createOrderItem(
                OrderItemEntity.builder().quantity(null).build(), orderId, UUID.randomUUID()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.QUANTITY_INVALID));
    }

    @Test
    void createOrderItem_quantityZero_throwsQuantityInvalid() {
        UUID orderId = UUID.randomUUID();
        OrderEntity order = pendingOrder(orderId);
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderItemService.createOrderItem(
                OrderItemEntity.builder().quantity(0L).build(), orderId, UUID.randomUUID()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.QUANTITY_INVALID));
    }

    // ─── PRODUCT NOT FOUND ────────────────────────────────────────────────────────

    @Test
    void createOrderItem_productNotFound_throwsProductNotExisted() {
        UUID orderId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        OrderEntity order = pendingOrder(orderId);

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(productService.isExists(productId)).thenReturn(false);

        assertThatThrownBy(() -> orderItemService.createOrderItem(
                OrderItemEntity.builder().quantity(1L).build(), orderId, productId))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.PRODUCT_NOT_EXISTED));
    }

    // ─── INGREDIENT INSUFFICIENT ──────────────────────────────────────────────────

    @Test
    void createOrderItem_ingredientInsufficient_throwsOutOfIngredient() {
        UUID orderId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();

        ProductIngredientEntity recipeItem = recipe(5.0, 3.0); // cần 5, chỉ có 3
        ProductEntity product = product(50000.0, new ArrayList<>(List.of(recipeItem)));
        product.setProductId(productId);

        OrderEntity order = pendingOrder(orderId);

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(productService.isExists(productId)).thenReturn(true);
        when(productService.findById(productId)).thenReturn(product);

        assertThatThrownBy(() -> orderItemService.createOrderItem(
                OrderItemEntity.builder().quantity(1L).build(), orderId, productId))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.OUT_OF_INGREDIENT_INVALID));
    }

    @Test
    void createOrderItem_productHasNoIngredients_throwsProductIngredientsNotBlank() {
        UUID orderId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();

        ProductEntity product = product(50000.0, null); // không có công thức
        product.setProductId(productId);

        OrderEntity order = pendingOrder(orderId);

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(productService.isExists(productId)).thenReturn(true);
        when(productService.findById(productId)).thenReturn(product);

        assertThatThrownBy(() -> orderItemService.createOrderItem(
                OrderItemEntity.builder().quantity(1L).build(), orderId, productId))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.PRODUCT_INGREDIENTS_NOT_BLANK));
    }

    // ─── TRANSACTION SYNC ─────────────────────────────────────────────────────────

    @Test
    void createOrderItem_pendingTransactionExists_updatesTransactionAmount() {
        UUID orderId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();

        ProductIngredientEntity recipeItem = recipe(1.0, 10.0);
        ProductEntity product = product(50000.0, new ArrayList<>(List.of(recipeItem)));
        product.setProductId(productId);

        OrderEntity order = pendingOrder(orderId);

        TransactionEntity pendingTx = TransactionEntity.builder()
                .transactionId(UUID.randomUUID())
                .transactionStatus(TransactionStatus.PENDING)
                .amount(0.0)
                .build();

        OrderItemEntity saved = OrderItemEntity.builder()
                .orderItemId(UUID.randomUUID()).quantity(1L).priceInPurchase(50000.0).build();

        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(productService.isExists(productId)).thenReturn(true);
        when(productService.findById(productId)).thenReturn(product);
        when(orderItemRepository.save(any())).thenReturn(saved);
        when(orderRepository.save(any())).thenReturn(order);
        when(transactionRepository.findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId))
                .thenReturn(Optional.of(pendingTx));

        orderItemService.createOrderItem(OrderItemEntity.builder().quantity(1L).build(), orderId, productId);

        verify(transactionRepository).save(argThat(tx ->
                tx.getTransactionStatus() == TransactionStatus.PENDING
                        && tx.getAmount() > 0));
    }
}
