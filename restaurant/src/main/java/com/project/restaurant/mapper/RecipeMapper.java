package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.ProductIngredientDto;
import com.project.restaurant.domain.entities.ProductIngredientEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface RecipeMapper extends Mapper<ProductIngredientEntity, ProductIngredientDto> {
}
