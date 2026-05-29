package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.ProductIngredientDto;
import com.project.restaurant.domain.entities.ProductIngredientEntity;
import com.project.restaurant.mapper.Mapper;

public class RecipeMapperImpl implements Mapper<ProductIngredientEntity, ProductIngredientDto> {

    private ModelMapper modelMapper;

    public RecipeMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public ProductIngredientEntity mapFrom(ProductIngredientDto productIngredientDto) {
        return modelMapper.map(productIngredientDto, ProductIngredientEntity.class);
    }

    @Override
    public ProductIngredientDto mapTo(ProductIngredientEntity productIngredientEntity) {
        return modelMapper.map(productIngredientEntity, ProductIngredientDto.class);
    }
}
