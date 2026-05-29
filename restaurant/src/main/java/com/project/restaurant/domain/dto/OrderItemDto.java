package com.project.restaurant.domain.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.project.restaurant.domain.entities.ProductEntity;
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
public class OrderItemDto {

    private UUID orderItemId;

    private String note;

    @NotNull(message = "PRICE_IN_PURCHASE_INVALID")
    private Double priceInPurchase;

    @NotNull(message = "QUANTITY_INVALID")
    private Long quantity;

//    @NotBlank(message = "PRODUCT_IN_ORDER_ITEM_INVALID")
    @JsonIgnoreProperties({
            "productIngredients",
            "category"
    }
    )
    private ProductDto product;


}
