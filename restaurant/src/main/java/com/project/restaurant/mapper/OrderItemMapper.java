package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.OrderItemDto;
import com.project.restaurant.domain.entities.OrderItemEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface OrderItemMapper extends Mapper<OrderItemEntity, OrderItemDto> {
}
