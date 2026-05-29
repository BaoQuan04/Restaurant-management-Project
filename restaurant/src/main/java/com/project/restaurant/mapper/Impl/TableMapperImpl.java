package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.TableDto;
import com.project.restaurant.domain.entities.TableEntity;
import com.project.restaurant.mapper.Mapper;

public class TableMapperImpl implements Mapper<TableEntity, TableDto> {

    private ModelMapper modelMapper;

    public TableMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }


    @Override
    public TableEntity mapFrom(TableDto tableDto) {
        return modelMapper.map(tableDto, TableEntity.class);
    }

    @Override
    public TableDto mapTo(TableEntity tableEntity) {
        return modelMapper.map(tableEntity, TableDto.class);
    }
}
