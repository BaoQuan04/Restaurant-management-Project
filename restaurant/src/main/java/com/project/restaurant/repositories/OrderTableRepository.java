package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.OrderTableEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface OrderTableRepository extends CrudRepository<OrderTableEntity, UUID> {
}
