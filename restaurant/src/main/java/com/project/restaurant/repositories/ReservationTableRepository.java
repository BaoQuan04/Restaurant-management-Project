package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.ReservationTableEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface ReservationTableRepository extends CrudRepository<ReservationTableEntity, UUID> {
}
