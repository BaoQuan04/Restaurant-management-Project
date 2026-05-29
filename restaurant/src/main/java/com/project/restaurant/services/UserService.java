package com.project.restaurant.services;

import com.project.restaurant.domain.entities.UserEntity;

import org.springframework.data.domain.Page;
import java.util.List;
import java.util.UUID;

public interface UserService {
    UserEntity createUser(UserEntity userEntity);

    UserEntity fullUpdate(UUID userId, UserEntity userEntity);

    List<UserEntity> findAll();

    Page<UserEntity> findAllPaged(int page, int size);

    UserEntity findOne(UUID userId);

    boolean isExists(UUID userId);

    UserEntity partialUpdate(UserEntity userEntity);

    void delete(UUID userId);

    UserEntity getMyInfo();
}
