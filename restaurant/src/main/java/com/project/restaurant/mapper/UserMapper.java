package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.UserDto;
import com.project.restaurant.domain.entities.UserEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface UserMapper extends Mapper<UserEntity, UserDto> {
}
