package com.project.restaurant.services.impl;

import com.project.restaurant.domain.entities.ProductEntity;
import com.project.restaurant.domain.entities.ReviewEntity;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.ReviewRepository;
import com.project.restaurant.repositories.UserRepository;
import com.project.restaurant.services.ProductService;
import com.project.restaurant.services.ReviewService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

@Service
public class ReviewServiceImpl implements ReviewService {
    private final UserRepository userRepository;
    private final ReviewRepository reviewRepository;
    private final ProductService productService;

    public ReviewServiceImpl(ReviewRepository reviewRepository, UserRepository userRepository, ProductService productService){
        this.reviewRepository = reviewRepository;
        this.userRepository = userRepository;
        this.productService = productService;
    }

    @Override
    public ReviewEntity fullUpdate(UUID id, ReviewEntity reviewEntity) {

        if(!reviewRepository.existsById(id)){
            throw new AppException(ErrorCode.REVIEW_NOT_EXISTED);
        }

        return reviewRepository.save(reviewEntity);
    }

    @Override
    @PreAuthorize("hasRole('CUSTOMER')")
    public ReviewEntity createReview(ReviewEntity reviewEntity) {
        if(reviewEntity.getReviewId() != null && reviewRepository.existsById(reviewEntity.getReviewId())){
            throw new AppException(ErrorCode.REVIEW_EXISTED);
        }

        if (reviewEntity.getRating() == null || reviewEntity.getRating() < 1 || reviewEntity.getRating() > 5) {
            throw new AppException(ErrorCode.REVIEW_RATING_INVALID);
        }

        var authentication = SecurityContextHolder.getContext().getAuthentication();

        String userName = authentication.getName();
        UserEntity user = userRepository.findByUserName(userName);

        reviewEntity.setUserEntity(user);

        if (reviewEntity.getProduct() != null && reviewEntity.getProduct().getProductId() != null) {
            ProductEntity product = productService.findOne(reviewEntity.getProduct().getProductId());
            reviewEntity.setProduct(product);
        } else {
            reviewEntity.setProduct(null);
        }

        return reviewRepository.save(reviewEntity);
    }

    @Override
    public boolean isExists(UUID id) {
        return reviewRepository.existsById(id);
    }

    @Override
    public List<ReviewEntity> findAll() {
        return StreamSupport.stream(reviewRepository.findAll()
                .spliterator(),
                false).collect(Collectors.toList());
    }

    @Override
    public ReviewEntity findOne(UUID reviewId) {
        return reviewRepository.findById(reviewId)
                .orElseThrow(() -> new AppException(ErrorCode.REVIEW_NOT_EXISTED));
    }

    @Override
    public ReviewEntity partialUpdate(UUID reviewId, ReviewEntity reviewEntity) {
        reviewEntity.setReviewId(reviewId);

        return reviewRepository.findById(reviewId).map(existingReview -> {
            Optional.ofNullable(reviewEntity.getTitle())
                    .ifPresent(existingReview::setTitle);
            Optional.ofNullable(reviewEntity.getComment())
                    .ifPresent(existingReview::setComment);
            Optional.ofNullable(reviewEntity.getImageUrl())
                    .ifPresent(existingReview::setImageUrl);
            Optional.ofNullable(reviewEntity.getRating())
                    .ifPresent(existingReview::setRating);

            return reviewRepository.save(existingReview);
        }).orElseThrow(() -> new AppException(ErrorCode.REVIEW_NOT_EXISTED));
    }

    @Override
    public void delete(UUID reviewId) {

        if(!reviewRepository.existsById(reviewId)){
            throw new AppException(ErrorCode.REVIEW_NOT_EXISTED);
        }

        reviewRepository.deleteById(reviewId);
    }

    @Override
    public List<ReviewEntity> findByProductId(UUID productId) {
        return reviewRepository.findByProductProductId(productId);
    }

    @Override
    public List<ReviewEntity> findByUserName(String userName) {
        return reviewRepository.findByUserEntityUserName(userName);
    }

}
