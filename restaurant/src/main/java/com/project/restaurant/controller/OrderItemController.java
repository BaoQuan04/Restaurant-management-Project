package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.dto.OrderItemDto;
import com.project.restaurant.domain.entities.OrderItemEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.services.OrderItemService;
import com.project.restaurant.services.ProductService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
public class OrderItemController {

    private OrderItemService orderItemService;
    private Mapper<OrderItemEntity, OrderItemDto> orderItemMapper;
    private ProductService productService;

    public OrderItemController(
            OrderItemService orderItemService,
            Mapper<OrderItemEntity, OrderItemDto> orderItemMapper,
            ProductService productService){
        this.orderItemService = orderItemService;
        this.orderItemMapper = orderItemMapper;
        this.productService = productService;
    }

    //==========================CREATE===============================

    @PostMapping(path = "/orderItem/order/{orderId}/product/{productId}")
    public ResponseEntity<ApiResponse<OrderItemDto>> createOrderItem(
            @RequestBody @Valid OrderItemDto orderItemDto,
            @PathVariable UUID orderId,
            @PathVariable UUID productId
    ){
        OrderItemEntity orderItemEntity = orderItemMapper.mapFrom(orderItemDto);

        OrderItemEntity savedOrderItem = orderItemService.createOrderItem(orderItemEntity,orderId, productId);

        return new ResponseEntity<>(ApiResponse.<OrderItemDto>
                builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(orderItemMapper.mapTo(savedOrderItem))
                .build()
        , HttpStatus.CREATED);
    }

    //===========================READ==================================

//    @GetMapping(path = "/orderItem/order/{orderId}")


}
