package com.project.restaurant.services;

import com.project.restaurant.domain.entities.IngredientEntity;
import org.springframework.data.domain.Page;

import java.util.List;
import java.util.UUID;

public interface IngredientService {
    IngredientEntity createIngredient(IngredientEntity ingredientEntity);

    List<IngredientEntity> findAll();

    Page<IngredientEntity> findAllPaged(int page, int size, String name);

    boolean isExists(UUID ingredientId);

    IngredientEntity findOne(UUID ingredientId);

    IngredientEntity fullUpdate(UUID ingredientId, IngredientEntity ingredientEntity);

    IngredientEntity partialUpdate(UUID ingredientId, IngredientEntity ingredientEntity);

    void delete(UUID ingredientId);
}
