package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.ReservationTableDto;
import com.project.restaurant.domain.entities.ReservationTableEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ReservationTableMapper extends Mapper<ReservationTableEntity, ReservationTableDto> {
}
