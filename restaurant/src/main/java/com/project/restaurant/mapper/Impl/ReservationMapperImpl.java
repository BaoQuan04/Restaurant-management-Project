package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.ReservationDto;
import com.project.restaurant.domain.entities.ReservationEntity;
import com.project.restaurant.mapper.Mapper;

public class ReservationMapperImpl implements Mapper<ReservationEntity, ReservationDto> {

    private ModelMapper modelMapper;

    public ReservationMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public ReservationEntity mapFrom(ReservationDto reservationDto) {
        return modelMapper.map(reservationDto, ReservationEntity.class);
    }

    @Override
    public ReservationDto mapTo(ReservationEntity reservationEntity) {
        return modelMapper.map(reservationEntity, ReservationDto.class);
    }
}
