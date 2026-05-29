package com.project.restaurant.domain.dto;

import com.project.restaurant.domain.entities.IngredientEntity;
import com.project.restaurant.domain.entities.ProductEntity;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ProductIngredientDto {

    private UUID recipeId;

//    private ProductEntity product;

    private IngredientEntity ingredient;

    private Double requiredAmount;
}
