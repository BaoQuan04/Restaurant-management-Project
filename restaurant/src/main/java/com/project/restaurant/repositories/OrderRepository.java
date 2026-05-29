package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.OrderEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface OrderRepository extends CrudRepository<OrderEntity, UUID> {
    List<OrderEntity> findByUser_UserName(String userName);
}
