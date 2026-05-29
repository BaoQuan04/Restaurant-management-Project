package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.IngredientDto;
import com.project.restaurant.domain.entities.IngredientEntity;
import com.project.restaurant.mapper.Mapper;

public class IngredientMapperImpl implements Mapper<IngredientEntity, IngredientDto> {

    private ModelMapper modelMapper;

    public IngredientMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public IngredientEntity mapFrom(IngredientDto ingredientDto) {
        return modelMapper.map(ingredientDto, IngredientEntity.class);
    }

    @Override
    public IngredientDto mapTo(IngredientEntity ingredientEntity) {
        return modelMapper.map(ingredientEntity,IngredientDto.class);
    }
}
