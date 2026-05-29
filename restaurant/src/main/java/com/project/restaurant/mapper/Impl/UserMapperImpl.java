package com.project.restaurant.mapper.Impl;

import org.modelmapper.ModelMapper;

import com.project.restaurant.domain.dto.UserDto;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.mapper.Mapper;

public class UserMapperImpl implements Mapper<UserEntity, UserDto> {

    private ModelMapper modelMapper;

    public UserMapperImpl(ModelMapper modelMapper){
        this.modelMapper = modelMapper;
    }

    @Override
    public UserEntity mapFrom(UserDto userDto) {
        UserEntity userEntity = modelMapper.map(userDto, UserEntity.class);
        if (userDto.getUserId() != null) {
            userEntity.setUserID(userDto.getUserId());
        }
        return userEntity;
    }

    @Override
    public UserDto mapTo(UserEntity userEntity) {
        UserDto userDto = modelMapper.map(userEntity, UserDto.class);
        if (userEntity.getUserID() != null) {
            userDto.setUserId(userEntity.getUserID());
        }
        return userDto;
    }
}
