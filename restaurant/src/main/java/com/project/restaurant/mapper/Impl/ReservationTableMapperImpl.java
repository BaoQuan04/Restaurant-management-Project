package com.project.restaurant.mapper.Impl;

import com.project.restaurant.domain.dto.ReservationTableDto;
import com.project.restaurant.domain.entities.ReservationTableEntity;
import com.project.restaurant.mapper.Mapper;
import org.modelmapper.ModelMapper;

public class ReservationTableMapperImpl implements Mapper<ReservationTableEntity, ReservationTableDto> {

    private ModelMapper modelMapper;

    public ReservationTableMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public ReservationTableEntity mapFrom(ReservationTableDto reservationTableDto) {
        return modelMapper.map(reservationTableDto, ReservationTableEntity.class);
    }

    @Override
    public ReservationTableDto mapTo(ReservationTableEntity reservationTableEntity) {
        return modelMapper.map(reservationTableEntity, ReservationTableDto.class);
    }
}
