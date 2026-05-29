package com.project.restaurant.domain.dto;

import com.project.restaurant.exception.ErrorCode;
import jakarta.persistence.Column;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class IngredientDto {

    private UUID ingredientId;

    @NotBlank(message = "INGREDIENT_NAME_NOT_BLANK")
    private String name;

    @NotNull(message = "INGREDIENT_QUANTITY_NOT_BLANK")
    private Double quantity;


}
