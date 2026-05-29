package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.OrderTableDto;
import com.project.restaurant.domain.entities.OrderTableEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface OrderTableMapper extends Mapper<OrderTableEntity, OrderTableDto> {
}
