package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.CategoryDto;
import com.project.restaurant.domain.entities.CategoryEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface CategoryMapper extends Mapper<CategoryEntity, CategoryDto> {
}
