package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.OrderDto;
import com.project.restaurant.domain.entities.OrderEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface OrderMapper extends Mapper<OrderEntity, OrderDto> {
}
