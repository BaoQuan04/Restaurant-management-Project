package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.ReviewDto;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.ProductEntity;
import com.project.restaurant.domain.entities.ReviewEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.services.ProductService;
import com.project.restaurant.services.ReviewService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

import java.util.List;
import java.util.UUID;

@RestController
public class ReviewController {

    private Mapper<ReviewEntity, ReviewDto> reviewMapper;
    private ReviewService reviewService;
    private ProductService productService;

    public ReviewController(Mapper<ReviewEntity, ReviewDto> reviewMapper, ReviewService reviewService, ProductService productService){
        this.reviewMapper = reviewMapper;
        this.reviewService = reviewService;
        this.productService = productService;
    }

    //==================CREATE===================
    @PreAuthorize("hasAnyRole('CUSTOMER')")
    @PostMapping(path = "/reviews")
    public ResponseEntity<ApiResponse<ReviewDto>> createReview(
            @RequestBody @Valid ReviewDto reviewDto
    ){

        ReviewEntity reviewEntity = reviewMapper.mapFrom(reviewDto);

        ReviewEntity savedReview = reviewService.createReview(reviewEntity);

        return new ResponseEntity<>(ApiResponse.<ReviewDto>
                builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(reviewMapper.mapTo(savedReview))
                .build()
        , HttpStatus.CREATED);
    }

    //=====================READ==============================

    @GetMapping(path = "/reviews")
    public ResponseEntity<ApiResponse<List<ReviewDto>>> listReviews(
    ){
        List<ReviewEntity> reviews = reviewService.findAll();

        return new ResponseEntity<>(ApiResponse.<List<ReviewDto>>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(reviews.stream().map(reviewMapper::mapTo).toList())
                .build()
                , HttpStatus.OK);
    }

    @GetMapping(path = "/reviews/{reviewId}")
    public ResponseEntity<ApiResponse<ReviewDto>> getReview(
            @PathVariable UUID reviewId
    ){

        ReviewEntity reviewEntity = reviewService.findOne(reviewId);

        return new ResponseEntity<>(ApiResponse.<ReviewDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(reviewMapper.mapTo(reviewEntity))
                .build()
                , HttpStatus.OK);
    }

    @GetMapping(path = "/reviews/product/{productId}")
    public ResponseEntity<ApiResponse<List<ReviewDto>>> listReviewsByProduct(
            @PathVariable UUID productId
    ){
        List<ReviewEntity> reviews = reviewService.findByProductId(productId);

        return new ResponseEntity<>(ApiResponse.<List<ReviewDto>>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(reviews.stream().map(reviewMapper::mapTo).toList())
                .build()
                , HttpStatus.OK);
    }

    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    @GetMapping(path = "/reviews/my")
    public ResponseEntity<ApiResponse<List<ReviewDto>>> listMyReviews(){
        var authentication = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        String userName = authentication.getName();
        List<ReviewEntity> reviews = reviewService.findByUserName(userName);

        return new ResponseEntity<>(ApiResponse.<List<ReviewDto>>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(reviews.stream().map(reviewMapper::mapTo).toList())
                .build()
                , HttpStatus.OK);
    }

    //=======================UPDATE========================

//    @PutMapping(path = "/reviews/{reviewId}")
//    public ResponseEntity<ApiResponse<ReviewDto>> fullUpdate(
//            @RequestBody @Valid ReviewDto reviewDto,
//            @PathVariable UUID reviewId
//    ){
//
//        reviewDto.setReviewId(reviewId);
//
//        ReviewEntity reviewEntity = reviewMapper.mapFrom(reviewDto);
//        ReviewEntity savedReview = reviewService.fullUpdate(reviewId, reviewEntity);
//
//        return new ResponseEntity<>(ApiResponse.<ReviewDto>
//                        builder()
//                .code(ErrorCode.SUCCESS.getCode())
//                .message(ErrorCode.SUCCESS.getMessage())
//                .result(reviewMapper.mapTo(savedReview))
//                .build()
//                , HttpStatus.OK);
//
//    }

    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @PatchMapping(path = "/reviews/{reviewId}")
    public ResponseEntity<ApiResponse<ReviewDto>> partialUpdate(
            @RequestBody @Valid ReviewDto reviewDto,
            @PathVariable UUID reviewId
    ){
        reviewDto.setReviewId(reviewId);

        ReviewEntity reviewEntity = reviewMapper.mapFrom(reviewDto);
        ReviewEntity updatedReview = reviewService.partialUpdate(reviewId, reviewEntity);

        return new ResponseEntity<>(ApiResponse.<ReviewDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(reviewMapper.mapTo(updatedReview))
                .build()
                , HttpStatus.OK);
    }

    //==================DELETE====================
    @PreAuthorize("hasAnyRole('ADMIN' , 'CUSTOMER')")
    @DeleteMapping(path = "/reviews/{reviewId}")
    public ResponseEntity<ApiResponse<Void>> deleteReview(
            @PathVariable UUID reviewId
    ){

        reviewService.delete(reviewId);

        return new ResponseEntity<>(ApiResponse.<Void>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .build()
                , HttpStatus.NO_CONTENT);
    }





}
