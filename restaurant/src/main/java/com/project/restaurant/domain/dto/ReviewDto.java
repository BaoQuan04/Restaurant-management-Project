package com.project.restaurant.domain.dto;


import com.project.restaurant.domain.entities.ProductEntity;
import com.project.restaurant.exception.ErrorCode;
import jakarta.persistence.*;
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
public class ReviewDto {

    private UUID reviewId;

    @NotBlank(message = "REVIEW_TITLE_INVALID")
    @Size(max = 100, message = "REVIEW_TITLE_INVALID")
    private String title;

    @NotBlank(message = "REVIEW_COMMENT_INVALID")
    @Size(max = 1000, message = "REVIEW_COMMENT_INVALID")
    private String comment;

    private String imageUrl;

    @jakarta.validation.constraints.NotNull(message = "REVIEW_RATING_INVALID")
    @jakarta.validation.constraints.Min(value = 1, message = "REVIEW_RATING_INVALID")
    @jakarta.validation.constraints.Max(value = 5, message = "REVIEW_RATING_INVALID")
    private Integer rating;

    private ProductDto product;

    private UserDto userDto;

}
