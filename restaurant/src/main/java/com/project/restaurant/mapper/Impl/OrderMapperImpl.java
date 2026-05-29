package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.OrderDto;
import com.project.restaurant.domain.entities.OrderEntity;
import com.project.restaurant.mapper.Mapper;

public class OrderMapperImpl implements Mapper<OrderEntity, OrderDto> {

    private ModelMapper modelMapper;

    public OrderMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public OrderEntity mapFrom(OrderDto orderDto) {
        return modelMapper.map(orderDto, OrderEntity.class);
    }

    @Override
    public OrderDto mapTo(OrderEntity orderEntity) {
        return modelMapper.map(orderEntity, OrderDto.class);
    }
}
