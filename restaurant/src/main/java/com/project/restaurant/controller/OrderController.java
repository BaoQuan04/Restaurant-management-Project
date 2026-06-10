package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.OrderDto;
import com.project.restaurant.domain.dto.OrderItemDto;
import com.project.restaurant.domain.dto.request.BulkCheckoutRequest;
import com.project.restaurant.domain.dto.request.OrderStatusChangeRequest;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.domain.entities.OrderItemEntity;
import com.project.restaurant.domain.entities.TransactionEntity;
import com.project.restaurant.domain.enumEntity.TransactionStatus;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.repositories.TransactionRepository;
import com.project.restaurant.services.OrderService;
import com.project.restaurant.services.ProductService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;

@RestController
public class OrderController {

        private OrderService orderService;
        private Mapper<OrderEntity, OrderDto> orderMapper;
        private Mapper<OrderItemEntity, OrderItemDto> orderItemMapper;
        private ProductService productService;
        private TransactionRepository transactionRepository;

        public OrderController(
                        OrderService orderService,
                        Mapper<OrderEntity, OrderDto> orderMapper,
                        Mapper<com.project.restaurant.domain.entities.OrderItemEntity, OrderItemDto> orderItemMapper,
                        ProductService productService,
                        TransactionRepository transactionRepository) {
                this.orderService = orderService;
                this.orderMapper = orderMapper;
                this.orderItemMapper = orderItemMapper;
                this.productService = productService;
                this.transactionRepository = transactionRepository;
        }

        // ==================CREATE====================
        @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
        @PostMapping(path = "/orders")
        public ResponseEntity<ApiResponse<OrderDto>> createOrder(
                        @RequestBody @Valid OrderDto orderDto) {
                OrderEntity orderEntity = orderMapper.mapFrom(orderDto);

                OrderEntity savedOrder = orderService.createOrder(orderEntity);

                return new ResponseEntity<>(ApiResponse.<OrderDto>builder()
                                .code(ErrorCode.SUCCESS.getCode())
                                .message(ErrorCode.SUCCESS.getMessage())
                                .result(orderMapper.mapTo(savedOrder))
                                .build(), HttpStatus.CREATED);
        }

        // =====================READ==========================
        // [ADMIN] GET /orders?page=0&size=10 → server-side pagination
        @PreAuthorize("hasAnyRole('ADMIN')")
        @GetMapping(path = "/orders")
        public ResponseEntity<ApiResponse<Page<OrderDto>>> listOrders(
                        @RequestParam(required = false) com.project.restaurant.domain.enumEntity.OrderStatus status,
                        @RequestParam(required = false) String keyword,
                        @RequestParam(defaultValue = "0")  int page,
                        @RequestParam(defaultValue = "10") int size,
                        @RequestParam(defaultValue = "false") boolean includeItems,
                        @RequestParam(required = false) String payFrom,
                        @RequestParam(required = false) String payTo
        ) {
        java.time.LocalDateTime payFromDt = (payFrom != null && !payFrom.isBlank())
                ? java.time.LocalDate.parse(payFrom).atStartOfDay() : null;
        java.time.LocalDateTime payToDt = (payTo != null && !payTo.isBlank())
                ? java.time.LocalDate.parse(payTo).atTime(23, 59, 59) : null;
        Page<OrderEntity> entityPage = orderService.searchOrders(status, keyword, payFromDt, payToDt, page, size);

        // Batch-fetch transactions for all orders on this page (1 query, tránh N+1)
        List<UUID> orderIds = entityPage.getContent().stream()
                .map(OrderEntity::getOrderId).collect(Collectors.toList());
        Map<UUID, TransactionEntity> latestTxByOrder = transactionRepository
                .findByOrder_OrderIdIn(orderIds)
                .stream()
                .collect(Collectors.toMap(
                        tx -> tx.getOrder().getOrderId(),
                        tx -> tx,
                        // Ưu tiên transaction SUCCESS, sau đó lấy gần nhất theo paymentTime
                        (a, b) -> {
                            boolean aOk = a.getTransactionStatus() == TransactionStatus.SUCCESS;
                            boolean bOk = b.getTransactionStatus() == TransactionStatus.SUCCESS;
                            if (aOk != bOk) return aOk ? a : b;
                            if (a.getPaymentTime() != null && b.getPaymentTime() != null)
                                return a.getPaymentTime().isAfter(b.getPaymentTime()) ? a : b;
                            return a.getPaymentTime() != null ? a : b;
                        }
                ));

        Page<OrderDto> dtoPage = entityPage.map(entity -> {
                    OrderDto dto = new OrderDto();
                    dto.setOrderId(entity.getOrderId());
                    dto.setTotalPrice(entity.getTotalPrice());
                    dto.setOrderStatus(entity.getOrderStatus());
                    dto.setCreatedAt(entity.getCreatedAt());

                    if (entity.getUser() != null) {
                        com.project.restaurant.domain.dto.UserDto userDto = new com.project.restaurant.domain.dto.UserDto();
                        userDto.setUserName(entity.getUser().getUserName());
                        userDto.setDisplayName(entity.getUser().getDisplayName());
                        userDto.setEmail(entity.getUser().getEmail());
                        dto.setUser(userDto);
                    }

                    if (entity.getOrderTables() != null) {
                        dto.setOrderTables(entity.getOrderTables().stream().map(ot -> {
                            com.project.restaurant.domain.dto.OrderTableDto otDto = new com.project.restaurant.domain.dto.OrderTableDto();
                            if (ot.getTable() != null) {
                                com.project.restaurant.domain.dto.TableDto tDto = new com.project.restaurant.domain.dto.TableDto();
                                tDto.setTableId(ot.getTable().getTableId());
                                tDto.setTableName(ot.getTable().getTableName());
                                otDto.setTable(tDto);
                            }
                            return otDto;
                        }).toList());
                    }

                    // Gán paymentMethod và paymentTime từ transaction gần nhất
                    TransactionEntity tx = latestTxByOrder.get(entity.getOrderId());
                    if (tx != null) {
                        dto.setPaymentMethod(tx.getPaymentMethod());
                        dto.setPaymentTime(tx.getPaymentTime());
                    }

                    if (includeItems && entity.getItems() != null) {
                        dto.setItems(entity.getItems().stream()
                                .map(orderItemMapper::mapTo)
                                .collect(Collectors.toList()));
                    } else {
                        dto.setItems(java.util.Collections.emptyList());
                    }
                    dto.setTransactions(java.util.Collections.emptyList());
                    return dto;
                });

                return new ResponseEntity<>(ApiResponse.<Page<OrderDto>>builder()
                                .code(ErrorCode.SUCCESS.getCode())
                                .message(ErrorCode.SUCCESS.getMessage())
                                .result(dtoPage)
                                .build(), HttpStatus.OK);
        }

        @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
        @GetMapping(path = "/orders/{orderId}")
        public ResponseEntity<ApiResponse<OrderDto>> getOrder(
                        @PathVariable UUID orderId) {
                OrderEntity order = orderService.findOne(orderId);

                return new ResponseEntity<>(ApiResponse.<OrderDto>builder()
                                .code(ErrorCode.SUCCESS.getCode())
                                .message(ErrorCode.SUCCESS.getMessage())
                                .result(orderMapper.mapTo(order))
                                .build(), HttpStatus.OK);
        }

        @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
        @GetMapping(path = "/orders/my")
        public ResponseEntity<ApiResponse<Page<OrderDto>>> getMyOrders(
                        @RequestParam(defaultValue = "0")    int page,
                        @RequestParam(defaultValue = "10")   int size,
                        @RequestParam(defaultValue = "desc") String sort,
                        @RequestParam(required = false)      String from,
                        @RequestParam(required = false)      String to,
                        @RequestParam(required = false)      com.project.restaurant.domain.enumEntity.OrderStatus status
        ) {
                Page<OrderEntity> entityPage = orderService.getMyOrdersPaged(page, size, sort, from, to, status);
                Page<OrderDto> dtoPage = entityPage.map(entity -> {
                        OrderDto dto = orderMapper.mapTo(entity);
                        dto.setTransactions(java.util.Collections.emptyList());
                        return dto;
                });
                return ResponseEntity.ok(ApiResponse.<Page<OrderDto>>builder()
                                .code(ErrorCode.SUCCESS.getCode())
                                .message(ErrorCode.SUCCESS.getMessage())
                                .result(dtoPage)
                                .build());
        }

        // ====================CHANGE ORDER STATUS ==========================
        @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
        @PatchMapping(path = "/orders/{orderId}/changeStatus")
        public ResponseEntity<ApiResponse<OrderDto>> changeOrderStatus(
                        @PathVariable UUID orderId,
                        @RequestBody OrderStatusChangeRequest request) {

                OrderEntity updateOrder = orderService.changeStatus(orderId, request);

                return new ResponseEntity<>(ApiResponse.<OrderDto>builder()
                                .code(ErrorCode.SUCCESS.getCode())
                                .message(ErrorCode.SUCCESS.getMessage())
                                .result(orderMapper.mapTo(updateOrder))
                                .build(), HttpStatus.OK);
        }

        // ====================DELETE ORDER (ADMIN only) ==========================
        @PreAuthorize("hasRole('ADMIN')")
        @DeleteMapping("/orders/{orderId}")
        public ResponseEntity<ApiResponse<Void>> deleteOrder(@PathVariable UUID orderId) {
                orderService.deleteOrder(orderId);
                return ResponseEntity.ok(ApiResponse.<Void>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message("Order deleted successfully")
                        .build());
        }

        // ====================BULK CHECKOUT (multi-table) ==========================
        /**
         * Thanh toán CASH cho nhiều bàn cùng lúc.
         * Body: { "orderIds": ["uuid1","uuid2"], "paymentMethod": "CASH" }
         * Tất cả order phải ở trạng thái PREPARE.
         */
        @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
        @PostMapping("/orders/bulk-checkout")
        public ResponseEntity<ApiResponse<Map<String, Object>>> bulkCheckout(
                @RequestBody BulkCheckoutRequest request
        ) {
                Map<String, Object> result = orderService.bulkCheckout(request.getOrderIds());
                return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message(ErrorCode.SUCCESS.getMessage())
                        .result(result)
                        .build());
        }

        // ====================ACTIVE ORDER BY TABLE ==========================
        /**
         * Trả về order active (PENDING/PREPARE/AWAITING_PAYMENT) của một bàn, bất kể ai tạo.
         * FE gọi trước khi tạo order mới để tránh lỗi TABLE_IS_OCCUPIED.
         */
        @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
        @GetMapping(path = "/orders/table/{tableName}/active")
        public ResponseEntity<ApiResponse<OrderDto>> getActiveOrderByTable(
                        @PathVariable String tableName) {
                return orderService.getActiveOrderByTableName(tableName)
                        .map(order -> ResponseEntity.ok(ApiResponse.<OrderDto>builder()
                                .code(ErrorCode.SUCCESS.getCode())
                                .message(ErrorCode.SUCCESS.getMessage())
                                .result(orderMapper.mapTo(order))
                                .build()))
                        .orElseGet(() -> ResponseEntity.ok(ApiResponse.<OrderDto>builder()
                                .code(ErrorCode.SUCCESS.getCode())
                                .message("No active order")
                                .result(null)
                                .build()));
        }

        // ====================QUERY BY RESERVATION ==========================
        /**
         * Trả về tất cả order (kể cả PAID / CANCELLED) gắn với một reservation.
         * FE dùng endpoint này thay cho heuristic ghép qua tableId.
         */
        @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
        @GetMapping(path = "/orders/reservation/{reservationId}")
        public ResponseEntity<ApiResponse<List<OrderDto>>> getOrdersByReservation(
                        @PathVariable UUID reservationId) {

                List<OrderEntity> orders = orderService.getOrdersByReservation(reservationId);

                return new ResponseEntity<>(ApiResponse.<List<OrderDto>>builder()
                                .code(ErrorCode.SUCCESS.getCode())
                                .message(ErrorCode.SUCCESS.getMessage())
                                .result(orders.stream().map(orderMapper::mapTo).toList())
                                .build(), HttpStatus.OK);
        }

}
