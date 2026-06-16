package com.project.restaurant.services.impl;

import com.project.restaurant.domain.entities.IngredientEntity;
import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.domain.entities.OrderItemEntity;
import com.project.restaurant.domain.entities.OrderTableEntity;
import com.project.restaurant.domain.entities.ProductEntity;
import com.project.restaurant.domain.entities.ProductIngredientEntity;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import com.project.restaurant.domain.enumEntity.TransactionStatus;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.IngredientRepository;
import com.project.restaurant.repositories.OrderItemRepository;
import com.project.restaurant.repositories.OrderRepository;
import com.project.restaurant.repositories.TransactionRepository;
import com.project.restaurant.services.OrderItemService;
import com.project.restaurant.services.ProductService;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class OrderItemServiceImpl implements OrderItemService {

    private final OrderItemRepository orderItemRepository;
    private final OrderRepository orderRepository;
    private final IngredientRepository ingredientRepository;
    private final TransactionRepository transactionRepository;
    private final ProductService productService;

    @Autowired
    public OrderItemServiceImpl(OrderItemRepository orderItemRepository,
                                OrderRepository orderRepository,
                                IngredientRepository ingredientRepository,
                                TransactionRepository transactionRepository,
                                ProductService productService) {
        this.orderItemRepository = orderItemRepository;
        this.orderRepository = orderRepository;
        this.ingredientRepository = ingredientRepository;
        this.transactionRepository = transactionRepository;
        this.productService = productService;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public OrderItemEntity createOrderItem(OrderItemEntity orderItemEntity, UUID orderId, UUID productId) {
        // Adding to an existing order must reuse the current order instead of creating a new one.
        // The endpoint receives orderId/productId from the URL, so both relationships are set here.
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new AppException(ErrorCode.ORDER_NOT_EXISTED));

        validateOrderCanReceiveMoreItems(order);
        validateQuantity(orderItemEntity);

        if (productId == null || !productService.isExists(productId)) {
            throw new AppException(ErrorCode.PRODUCT_NOT_EXISTED);
        }

        ProductEntity product = productService.findById(productId);
        // Keep inventory behavior the same as createOrder(): every newly added item deducts stock.
        deductIngredients(product, orderItemEntity.getQuantity());

        orderItemEntity.setOrder(order);
        orderItemEntity.setProduct(product);
        // Do not trust priceInPurchase from the client. Snapshot the current product price on the server.
        orderItemEntity.setPriceInPurchase(product.getPrice());

        OrderItemEntity savedOrderItem = orderItemRepository.save(orderItemEntity);
        addItemToOrderSnapshot(order, savedOrderItem);

        // The client refreshes the order after adding items, so totalPrice must be updated before returning.
        Double totalPrice = calculateTotalPrice(order);
        order.setTotalPrice(totalPrice);
        orderRepository.save(order);
        updatePendingTransactionAmount(orderId, totalPrice);

        return savedOrderItem;
    }

    private void validateOrderCanReceiveMoreItems(OrderEntity order) {
        // Only open kitchen states can receive more dishes. Payment/final states are immutable.
        if (order.getOrderStatus() != OrderStatus.PENDING && order.getOrderStatus() != OrderStatus.PREPARE) {
            throw new AppException(ErrorCode.INVALID_ORDER_STATUS_TRANSITION);
        }
    }

    private void validateQuantity(OrderItemEntity orderItemEntity) {
        if (orderItemEntity.getQuantity() == null || orderItemEntity.getQuantity() <= 0) {
            throw new AppException(ErrorCode.QUANTITY_INVALID);
        }
    }

    private void deductIngredients(ProductEntity product, Long quantity) {
        if (product.getProductIngredients() == null || product.getProductIngredients().isEmpty()) {
            throw new AppException(ErrorCode.PRODUCT_INGREDIENTS_NOT_BLANK);
        }

        Map<UUID, IngredientEntity> ingredientsToUpdate = new HashMap<>();
        for (ProductIngredientEntity productIngredient : product.getProductIngredients()) {
            IngredientEntity ingredient = productIngredient.getIngredient();
            Double requiredAmount = productIngredient.getRequiredAmount() * quantity;

            if (requiredAmount > ingredient.getQuantity()) {
                throw new AppException(ErrorCode.OUT_OF_INGREDIENT_INVALID);
            }

            ingredient.setQuantity(ingredient.getQuantity() - requiredAmount);
            ingredientsToUpdate.put(ingredient.getIngredientId(), ingredient);
        }

        ingredientRepository.saveAll(ingredientsToUpdate.values());
    }

    private void addItemToOrderSnapshot(OrderEntity order, OrderItemEntity savedOrderItem) {
        List<OrderItemEntity> items = order.getItems();
        if (items == null) {
            items = new ArrayList<>();
            order.setItems(items);
        }
        items.add(savedOrderItem);
    }

    private Double calculateTotalPrice(OrderEntity order) {
        Double tableFee = resolveTableFee(order);

        double itemTotal = order.getItems()
                .stream()
                .mapToDouble(item -> item.getPriceInPurchase() * item.getQuantity())
                .sum();

        return itemTotal * tableFee;
    }

    private Double resolveTableFee(OrderEntity order) {
        List<OrderTableEntity> orderTables = order.getOrderTables();
        if (orderTables == null || orderTables.isEmpty()) {
            throw new AppException(ErrorCode.ORDER_TABLE_LIST_EMPTY);
        }

        double totalSurchargeRate = orderTables.stream()
                .mapToDouble(ot -> ot.getTable().getTableType().getAdditionalFee() - 1)
                .sum();
        return 1 + totalSurchargeRate;
    }

    private void updatePendingTransactionAmount(UUID orderId, Double totalPrice) {
        // If payment was not completed yet, keep the pending transaction amount aligned with the order total.
        transactionRepository.findFirstByOrder_OrderIdOrderByPaymentTimeDesc(orderId)
                .filter(transaction -> transaction.getTransactionStatus() == TransactionStatus.PENDING)
                .ifPresent(transaction -> {
                    transaction.setAmount(totalPrice);
                    transactionRepository.save(transaction);
                });
    }
}
