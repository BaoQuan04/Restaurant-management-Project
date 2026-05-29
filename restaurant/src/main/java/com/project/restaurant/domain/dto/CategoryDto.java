package com.project.restaurant.domain.dto;

import com.project.restaurant.domain.enumEntity.CategoryType;
import com.project.restaurant.exception.ErrorCode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class CategoryDto {
    private UUID categoryId;

    @NotBlank(message = "CATEGORY_NAME_NOT_BLANK")
    private String name;

    private CategoryType type;
}
