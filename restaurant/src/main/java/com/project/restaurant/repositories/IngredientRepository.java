package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.IngredientEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface IngredientRepository extends JpaRepository<IngredientEntity, UUID> {

    boolean existsByName(String name);

    IngredientEntity findIngredientEntityByName(String name);
}
