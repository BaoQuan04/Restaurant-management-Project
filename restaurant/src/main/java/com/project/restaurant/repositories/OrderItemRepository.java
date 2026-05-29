package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.OrderItemEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface OrderItemRepository extends CrudRepository<OrderItemEntity, UUID> {

}
