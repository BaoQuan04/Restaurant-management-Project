package com.project.restaurant.services;

import com.project.restaurant.domain.entities.IngredientEntity;

import java.util.List;
import java.util.UUID;

public interface IngredientService {
    IngredientEntity createIngredient(IngredientEntity ingredientEntity);

    List<IngredientEntity> findAll();

    boolean isExists(UUID ingredientId);

    IngredientEntity findOne(UUID ingredientId);

    IngredientEntity fullUpdate(UUID ingredientId, IngredientEntity ingredientEntity);

    IngredientEntity partialUpdate(UUID ingredientId, IngredientEntity ingredientEntity);

    void delete(UUID ingredientId);
}
