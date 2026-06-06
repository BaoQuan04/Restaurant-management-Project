package com.project.restaurant.services;

import com.project.restaurant.domain.entities.UserEntity;

import java.util.List;
import java.util.UUID;

public interface UserService {
    UserEntity createUser(UserEntity userEntity);

    UserEntity fullUpdate(UUID userId, UserEntity userEntity);

    List<UserEntity> findAll();

    UserEntity findOne(UUID userId);

    boolean isExists(UUID userId);

    UserEntity partialUpdate(UserEntity userEntity);

    // Admin-only: cập nhật thông tin user bất kỳ theo userId
    UserEntity partialUpdateByAdmin(UUID userId, UserEntity userEntity);

    void changePassword(String oldPassword, String newPassword);

    void delete(UUID userId);

    UserEntity getMyInfo();
}
