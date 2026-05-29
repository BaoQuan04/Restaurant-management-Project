package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.ReviewDto;
import com.project.restaurant.domain.entities.ReviewEntity;
import com.project.restaurant.mapper.Mapper;

public class ReviewMapperImpl implements Mapper<ReviewEntity, ReviewDto> {

    private ModelMapper modelMapper;

    public ReviewMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public ReviewEntity mapFrom(ReviewDto reviewDto) {
        return modelMapper.map(reviewDto, ReviewEntity.class);
    }

    @Override
    public ReviewDto mapTo(ReviewEntity reviewEntity) {
        return modelMapper.map(reviewEntity, ReviewDto.class);
    }
}
