package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.ReviewDto;
import com.project.restaurant.domain.entities.ReviewEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ReviewMapper extends Mapper<ReviewEntity, ReviewDto> {
}
