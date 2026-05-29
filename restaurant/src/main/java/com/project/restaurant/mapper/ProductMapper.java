package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.ProductDto;
import com.project.restaurant.domain.entities.ProductEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ProductMapper extends Mapper<ProductEntity, ProductDto> {
}
