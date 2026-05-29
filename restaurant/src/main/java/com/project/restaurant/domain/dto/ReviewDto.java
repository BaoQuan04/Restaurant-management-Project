package com.project.restaurant.domain.dto;


import com.project.restaurant.exception.ErrorCode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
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

    // Số sao (1-5); nullable khi patch chỉ update title/comment
    @Min(value = 1, message = "REVIEW_RATING_INVALID")
    @Max(value = 5, message = "REVIEW_RATING_INVALID")
    private Integer rating;

    private UserDto userDto;

}
