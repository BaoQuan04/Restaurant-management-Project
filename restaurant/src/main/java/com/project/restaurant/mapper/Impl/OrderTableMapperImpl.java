package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.OrderTableDto;
import com.project.restaurant.domain.entities.OrderTableEntity;
import com.project.restaurant.mapper.Mapper;

public class OrderTableMapperImpl implements Mapper<OrderTableEntity, OrderTableDto> {

    private ModelMapper modelMapper;

    public OrderTableMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public OrderTableEntity mapFrom(OrderTableDto orderTableDto) {
        return modelMapper.map(orderTableDto, OrderTableEntity.class);
    }

    @Override
    public OrderTableDto mapTo(OrderTableEntity orderTableEntity) {
        return modelMapper.map(orderTableEntity, OrderTableDto.class);
    }
}
