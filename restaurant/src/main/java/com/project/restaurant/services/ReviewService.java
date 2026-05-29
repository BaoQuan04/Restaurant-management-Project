package com.project.restaurant.services;

import com.project.restaurant.domain.entities.ReviewEntity;

import java.util.List;
import java.util.UUID;


public interface ReviewService {
    ReviewEntity createReview(ReviewEntity reviewEntity);

    ReviewEntity fullUpdate(UUID id, ReviewEntity reviewEntity);

    boolean isExists(UUID id);

    List<ReviewEntity> findAll();

    ReviewEntity findOne(UUID reviewId);

    ReviewEntity partialUpdate(UUID reviewId, ReviewEntity reviewEntity);

    void delete(UUID reviewId);

    // Trả về danh sách review của user đang đăng nhập (lấy từ SecurityContext)
    List<ReviewEntity> getMyReviews();

}
