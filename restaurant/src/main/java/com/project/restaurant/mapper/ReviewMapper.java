package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.ReviewDto;
import com.project.restaurant.domain.entities.ReviewEntity;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE, uses = {UserMapper.class})
public interface ReviewMapper extends com.project.restaurant.mapper.Mapper<ReviewEntity, ReviewDto> {

    @Mapping(source = "userEntity", target = "userDto")
    ReviewDto mapTo(ReviewEntity reviewEntity);

    @Mapping(source = "userDto", target = "userEntity")
    ReviewEntity mapFrom(ReviewDto reviewDto);
}
