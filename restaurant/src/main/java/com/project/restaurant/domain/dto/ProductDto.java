package com.project.restaurant.domain.dto;

import com.project.restaurant.domain.enumEntity.ProductStatus;
import com.project.restaurant.domain.enumEntity.ProductUnit;
import com.project.restaurant.exception.ErrorCode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ProductDto{
    private UUID productId;

    @NotBlank(message = "PRODUCT_NAME_NOT_BLANK")
    private String name;

    @NotNull(message = "PRODUCT_UNIT_NAME_NOT_BLANK")
    private ProductUnit unitName;

    @NotNull(message = "PRODUCT_STATUS_NOT_BLANK")
    private ProductStatus status;

    @NotBlank(message = "PRODUCT_DESCRIPTION_NOT_BLANK")
    private String description;

    @NotBlank(message = "PRODUCT_IMAGE_URL_NOT_BLANK")
    private String imageUrl;

    @NotNull(message = "PRODUCT_PRICE_NOT_BLANK")
    private Long price;

    private CategoryDto category;

    @NotEmpty(message = "PRODUCT_INGREDIENTS_NOT_BLANK")
    private List<ProductIngredientDto> productIngredients;

}
