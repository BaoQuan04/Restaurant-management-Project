package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.ProductDto;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.domain.entities.ProductEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.services.CategoryService;
import com.project.restaurant.services.ProductService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
public class ProductController {

    private ProductService productService;
    private CategoryService categoryService;
    private Mapper<ProductEntity, ProductDto> productMapper;

    public ProductController(ProductService productService, CategoryService categoryService,Mapper<ProductEntity, ProductDto> productMapper){
        this.productService = productService;
        this.categoryService = categoryService;
        this.productMapper = productMapper;
    }

    //=====================CREATE========================
    @PreAuthorize("hasAnyRole('ADMIN')")
    @PostMapping(path = "/products/category/{categoryId}")
    public ResponseEntity<ApiResponse<ProductDto>> createProduct(
            @RequestBody @Valid ProductDto productDto,
            @PathVariable UUID categoryId
    ){
        ProductEntity productEntity = productMapper.mapFrom(productDto);
        CategoryEntity categoryEntity = categoryService.findById(categoryId);

        productEntity.setCategory(categoryEntity);
        ProductEntity savedProduct = productService.saveProductWithIngredients(productEntity);

        return new ResponseEntity<>(ApiResponse.<ProductDto>
                builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(productMapper.mapTo(savedProduct))
                .build()
        ,HttpStatus.CREATED
        );
    }

    //=====================READ==============================
//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/products")
    public ResponseEntity<ApiResponse<List<ProductDto>>> listProducts(){
        List<ProductEntity> products = productService.findAll();

        return new ResponseEntity<>(ApiResponse.<List<ProductDto>>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(products.stream().map(productMapper::mapTo).toList())
                .build()
                ,HttpStatus.OK
        );
    }

//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/products/{productId}")
    public ResponseEntity<ApiResponse<ProductDto>> getProduct(
            @PathVariable UUID productId
    ){
        ProductEntity foundProduct = productService.findOne(productId);

        return new ResponseEntity<>(ApiResponse.<ProductDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(productMapper.mapTo(foundProduct))
                .build()
                ,HttpStatus.OK
        );
    }

    //===============UPDATE======================

    @PreAuthorize("hasAnyRole('ADMIN')")
    @PutMapping(path = "/products/{productId}")
    public ResponseEntity<ApiResponse<ProductDto>> fullUpdate(
            @RequestBody @Valid ProductDto productDto,
            @PathVariable UUID productId
    ){

     productDto.setProductId(productId);

     ProductEntity productEntity = productMapper.mapFrom(productDto);
     ProductEntity savedProduct = productService.fullUpdate(productEntity);

        return new ResponseEntity<>(ApiResponse.<ProductDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(productMapper.mapTo(savedProduct))
                .build()
                ,HttpStatus.OK
        );
    }

    @PreAuthorize("hasAnyRole('ADMIN')")
    @PatchMapping(path = "/products/{productId}")
    public ResponseEntity<ApiResponse<ProductDto>>partialUpdate(
        @RequestBody @Valid ProductDto productDto,
        @PathVariable UUID productId
    ){

        ProductEntity productEntity = productMapper.mapFrom(productDto);
        ProductEntity savedProduct = productService.partialUpdate(productId, productEntity);

        return new ResponseEntity<>(ApiResponse.<ProductDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(productMapper.mapTo(savedProduct))
                .build()
                ,HttpStatus.OK
        );
    }

    //==============DELETE==================
    @PreAuthorize("hasAnyRole('ADMIN')")
    @DeleteMapping(path = "/products/{productId}")
    public ResponseEntity<ApiResponse<Void>> deleteProduct(
            @PathVariable UUID productId
    ){
        productService.delete(productId);

        return new ResponseEntity<>(ApiResponse.<Void>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .build()
                ,HttpStatus.NO_CONTENT
        );
    }

    //=======================UTIL====================
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/products/category/{categoryId}")
    public List<ProductDto> getProductsByCategory(
        @PathVariable    UUID categoryId
    ){
        List<ProductEntity> products = productService.findByCategory(categoryId);

        return products.stream()
                .map(productMapper::mapTo)
                .collect(Collectors.toList());
    }

}
