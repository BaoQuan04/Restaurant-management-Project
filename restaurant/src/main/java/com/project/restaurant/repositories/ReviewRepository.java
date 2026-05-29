package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.ReviewEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ReviewRepository extends CrudRepository<ReviewEntity, UUID> {
    List<ReviewEntity> findByProductProductId(UUID productId);
    List<ReviewEntity> findByUserEntityUserName(String userName);
}
