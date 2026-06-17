package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.IngredientEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface IngredientRepository extends JpaRepository<IngredientEntity, UUID> {

    boolean existsByName(String name);

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIngredientIdNot(String name, UUID ingredientId);

    IngredientEntity findIngredientEntityByName(String name);

    Page<IngredientEntity> findByNameContainingIgnoreCase(String name, Pageable pageable);
}
