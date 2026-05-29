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
                        @RequestParam(defaultValue = "0")  int page,
                        @RequestParam(defaultValue = "10") int size
        ) {
                Page<OrderDto> dtoPage = orderService.findAllPaged(page, size)
                                .map(orderMapper::mapTo);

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

}
