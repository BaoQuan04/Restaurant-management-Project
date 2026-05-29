package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.ReviewEntity;
import com.project.restaurant.domain.entities.UserEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ReviewRepository extends CrudRepository<ReviewEntity, UUID> {

    // Lấy tất cả review của 1 user (dùng cho GET /reviews/my)
    List<ReviewEntity> findByUserEntity(UserEntity userEntity);

}
