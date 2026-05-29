package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.CategoryDto;
import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.mapper.Mapper;
public class CategoryMapperImpl implements Mapper<CategoryEntity, CategoryDto> {

    private ModelMapper modelMapper;

    public CategoryMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public CategoryEntity mapFrom(CategoryDto categoryDto) {
        return modelMapper.map(categoryDto, CategoryEntity.class);
    }

    @Override
    public CategoryDto mapTo(CategoryEntity categoryEntity) {
        return modelMapper.map(categoryEntity, CategoryDto.class);
    }
}
