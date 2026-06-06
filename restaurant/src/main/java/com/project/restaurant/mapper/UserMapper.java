package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.UserDto;
import com.project.restaurant.domain.entities.UserEntity;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface UserMapper extends Mapper<UserEntity, UserDto> {

    // UserEntity.userID (getter getUserID) ≠ UserDto.userId (getter getUserId) → MapStruct không tự map được
    @Override
    @Mapping(source = "userID", target = "userId")
    UserDto mapTo(UserEntity userEntity);

    @Override
    @Mapping(source = "userId", target = "userID")
    UserEntity mapFrom(UserDto userDto);
}
