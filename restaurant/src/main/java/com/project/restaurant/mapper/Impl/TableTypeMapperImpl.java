package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.TableTypeDto;
import com.project.restaurant.domain.entities.TableTypeEntity;
import com.project.restaurant.mapper.Mapper;

public class TableTypeMapperImpl implements Mapper<TableTypeEntity, TableTypeDto> {

    private ModelMapper modelMapper;

    public TableTypeMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public TableTypeEntity mapFrom(TableTypeDto tableTypeDto) {
        return modelMapper.map(tableTypeDto, TableTypeEntity.class);
    }

    @Override
    public TableTypeDto mapTo(TableTypeEntity tableTypeEntity) {
        return modelMapper.map(tableTypeEntity, TableTypeDto.class);
    }
}
