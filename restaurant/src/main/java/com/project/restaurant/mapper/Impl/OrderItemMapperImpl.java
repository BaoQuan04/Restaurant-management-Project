package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.OrderItemDto;
import com.project.restaurant.domain.entities.OrderItemEntity;
import com.project.restaurant.mapper.Mapper;

public class OrderItemMapperImpl implements Mapper<OrderItemEntity, OrderItemDto> {

    private ModelMapper modelMapper;

    public OrderItemMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public OrderItemEntity mapFrom(OrderItemDto orderItemDto) {
        return modelMapper.map(orderItemDto, OrderItemEntity.class);
    }

    @Override
    public OrderItemDto mapTo(OrderItemEntity orderItemEntity) {
        return modelMapper.map(orderItemEntity, OrderItemDto.class);
    }
}
