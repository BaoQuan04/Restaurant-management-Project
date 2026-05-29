package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.IngredientDto;
import com.project.restaurant.domain.entities.IngredientEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface IngredientMapper extends Mapper<IngredientEntity, IngredientDto> {
}
