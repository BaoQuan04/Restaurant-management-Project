package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.ReservationDto;
import com.project.restaurant.domain.entities.ReservationEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(
        componentModel = "spring",
        unmappedTargetPolicy = ReportingPolicy.IGNORE,
        uses = {UserMapper.class}
)
public interface ReservationMapper extends Mapper<ReservationEntity, ReservationDto> {
}
