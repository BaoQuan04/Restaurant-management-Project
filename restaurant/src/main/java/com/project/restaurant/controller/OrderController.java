package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.OrderDto;
import com.project.restaurant.domain.dto.request.OrderStatusChangeRequest;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.services.OrderService;
import com.project.restaurant.services.ProductService;
import jakarta.validation.Valid;
import org.hibernate.query.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;

@RestController
public class OrderController {

        private OrderService orderService;
        private Mapper<OrderEntity, OrderDto> orderMapper;
        private ProductService productService;

        public OrderController(
                        OrderService orderService,
                        Mapper<OrderEntity, OrderDto> orderMapper,
                        ProductService productService) {
                this.orderService = orderService;
                this.orderMapper = orderMapper;
                this.productService = productService;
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
                        @RequestParam(defaultValue = "10") int size
        ) {
        Page<OrderDto> dtoPage = orderService.searchOrders(status, keyword, page, size)
                .map(entity -> {
                    OrderDto dto = new OrderDto();
                    dto.setOrderId(entity.getOrderId());
                    dto.setTotalPrice(entity.getTotalPrice());
                    dto.setOrderStatus(entity.getOrderStatus());
                    
                    if (entity.getUser() != null) {
                        com.project.restaurant.domain.dto.UserDto userDto = new com.project.restaurant.domain.dto.UserDto();
                        userDto.setUserName(entity.getUser().getUserName());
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
                    
                    // Skip mapping items and transactions for list view to avoid N+1 queries
                    dto.setItems(java.util.Collections.emptyList());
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
        public ResponseEntity<ApiResponse<List<OrderDto>>> getMyOrders() {
                List<OrderEntity> orders = orderService.getMyOrders();

                return new ResponseEntity<>(ApiResponse.<List<OrderDto>>builder()
                                .code(ErrorCode.SUCCESS.getCode())
                                .message(ErrorCode.SUCCESS.getMessage())
                                .result(orders.stream().map(orderMapper::mapTo).toList())
                                .build(), HttpStatus.OK);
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
