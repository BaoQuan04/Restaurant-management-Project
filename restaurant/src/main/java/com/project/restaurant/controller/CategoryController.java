package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.CategoryDto;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.services.CategoryService;
import com.sun.net.httpserver.HttpsServer;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@RestController
public class CategoryController {

    private CategoryService categoryService;
    private Mapper<CategoryEntity, CategoryDto> categoryMapper;

    public CategoryController(Mapper<CategoryEntity, CategoryDto> categoryMapper, CategoryService categoryService){
        this.categoryMapper = categoryMapper;
        this.categoryService = categoryService;
    }

    //=========================CREATE=======================
    @PreAuthorize("hasAnyRole('ADMIN')")
    @PostMapping(path = "/categories")
    public ResponseEntity<ApiResponse<CategoryDto>> createCategory(
            @RequestBody @Valid CategoryDto categoryDto
    ){
            CategoryEntity category = categoryMapper.mapFrom(categoryDto);
            CategoryEntity savedCategory = categoryService.createCategory(category);

            return new ResponseEntity<>(
                    ApiResponse.<CategoryDto>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message(ErrorCode.SUCCESS.getMessage())
                        .result(categoryMapper.mapTo(savedCategory))
                        .build(),
                        HttpStatus.CREATED
                    );
    }


    //========================READ=========================
//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/categories")
    public ResponseEntity<ApiResponse<List<CategoryDto>>> listCategories(){
        List<CategoryEntity> categories = categoryService.findAll();

        return new ResponseEntity<>(ApiResponse.<List<CategoryDto>>
                builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(categories.stream().map(categoryMapper::mapTo).toList())
                .build()
        , HttpStatus.FOUND
        );

    }

//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/categories/{categoryId}")
    public ResponseEntity<ApiResponse<CategoryDto>> getCategory(
            @PathVariable UUID categoryId
    ){
        CategoryEntity foundCategory = categoryService.findOne(categoryId);

        return new ResponseEntity<>(ApiResponse.<CategoryDto>
                        builder()
                            .code(ErrorCode.SUCCESS.getCode())
                            .message(ErrorCode.SUCCESS.getMessage())
                            .result(categoryMapper.mapTo(foundCategory))
                            .build()
                            , HttpStatus.FOUND
        );

    }

//=========================UPDATE===========================
//    @PutMapping(path = "/categories/{categoryId}")
//    public ResponseEntity<ApiResponse<CategoryDto>> fullUpdate(
//            @RequestBody @Valid CategoryDto categoryDto,
//            @PathVariable UUID categoryId
//            ){
//
//        categoryDto.setCategoryId(categoryId);
//        CategoryEntity categoryEntity = categoryMapper.mapFrom(categoryDto);
//
//        CategoryEntity savedCategory = categoryService.fullUpdate(categoryId, categoryEntity);
//
//        return new ResponseEntity<>(ApiResponse.<CategoryDto>
//                        builder()
//                .code(ErrorCode.SUCCESS.getCode())
//                .message(ErrorCode.SUCCESS.getMessage())
//                .result(categoryMapper.mapTo(savedCategory))
//                .build()
//                , HttpStatus.OK
//        );
//    }

    @PreAuthorize("hasAnyRole('ADMIN')")
    @PatchMapping(path = "/categories/{categoryId}")
    public ResponseEntity<ApiResponse<CategoryDto>> partialUpdate(
            @RequestBody @Valid CategoryDto categoryDto,
            @PathVariable UUID categoryId
    ){

        CategoryEntity categoryEntity = categoryMapper.mapFrom(categoryDto);
        CategoryEntity savedCategory = categoryService.partialUpdate(categoryId, categoryEntity);

        return new ResponseEntity<>(ApiResponse.<CategoryDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(categoryMapper.mapTo(savedCategory))
                .build()
                , HttpStatus.OK
        );
    }

    //========================DELETE=============================
    @PreAuthorize("hasAnyRole('ADMIN')")
    @DeleteMapping(path = "/categories/{categoryId}")
    public ResponseEntity<ApiResponse<Void>> deleteCategory(
            @PathVariable UUID categoryId
    ){

        categoryService.delete(categoryId);

        return new ResponseEntity<>(ApiResponse.<Void>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .build()
                , HttpStatus.OK
        );
    }

}
