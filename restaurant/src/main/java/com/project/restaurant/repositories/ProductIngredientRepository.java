package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.ProductIngredientEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ProductIngredientRepository extends CrudRepository<ProductIngredientEntity, UUID> {
    List<ProductIngredientEntity> findByIngredient_IngredientId(UUID ingredientId);
}
