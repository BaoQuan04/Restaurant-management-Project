package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.ProductDto;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.domain.entities.ProductEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.services.CategoryService;
import com.project.restaurant.services.ProductService;
import org.springframework.data.domain.Page;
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

    /**
     * GET /products?page=0&size=12
     *
     * Trả về Page<ProductDto> thay vì List — FE nhận được object dạng:
     * {
     *   "content":       [...],   // mảng sản phẩm của trang hiện tại
     *   "totalPages":    5,       // tổng số trang
     *   "totalElements": 50,      // tổng số sản phẩm
     *   "number":        0,       // trang hiện tại (0-indexed)
     *   "size":          12       // kích thước trang
     * }
     *
     * Khi FE gọi không có param → mặc định page=0, size=1000
     * (hiệu quả như "lấy tất cả", backward compat với code cũ)
     */
//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/products")
    public ResponseEntity<ApiResponse<Page<ProductDto>>> listProducts(
            @RequestParam(defaultValue = "0")    int page,  // trang (0-indexed)
            @RequestParam(defaultValue = "1000") int size   // khi không truyền → lấy tối đa 1000
    ){
        // BE gọi LIMIT size OFFSET (page * size) trong DB
        Page<ProductEntity> productPage = productService.findAllPaged(page, size);

        // .map() áp dụng mapper lên từng phần tử trong Page, giữ nguyên metadata
        Page<ProductDto> dtoPage = productPage.map(productMapper::mapTo);

        return new ResponseEntity<>(ApiResponse.<Page<ProductDto>>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(dtoPage)
                .build()
                ,HttpStatus.OK
        );
    }

    // [Cũ — trả List thẳng, không phân trang]
//    @GetMapping(path = "/products")
//    public ResponseEntity<ApiResponse<List<ProductDto>>> listProducts(){
//        List<ProductEntity> products = productService.findAll();
//        return new ResponseEntity<>(ApiResponse.<List<ProductDto>>builder()
//                .code(ErrorCode.SUCCESS.getCode())
//                .message(ErrorCode.SUCCESS.getMessage())
//                .result(products.stream().map(productMapper::mapTo).toList())
//                .build(), HttpStatus.OK);
//    }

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
//
//    @PutMapping(path = "/products/{productId}")
//    public ResponseEntity<ApiResponse<ProductDto>> fullUpdate(
//            @RequestBody @Valid ProductDto productDto,
//            @PathVariable UUID productId
//    ){
//
//     productDto.setProductId(productId);
//
//     ProductEntity productEntity = productMapper.mapFrom(productDto);
//     ProductEntity savedProduct = productService.fullUpdate(productEntity);
//
//        return new ResponseEntity<>(ApiResponse.<ProductDto>
//                        builder()
//                .code(ErrorCode.SUCCESS.getCode())
//                .message(ErrorCode.SUCCESS.getMessage())
//                .result(productMapper.mapTo(savedProduct))
//                .build()
//                ,HttpStatus.OK
//        );
//    }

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

    /**
     * GET /products/category/{categoryId}?page=0&size=12
     *
     * Tương tự listProducts nhưng lọc thêm theo category.
     * SQL sinh ra: SELECT ... WHERE category_id = ? LIMIT ? OFFSET ?
     */
//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/products/category/{categoryId}")
    public ResponseEntity<ApiResponse<Page<ProductDto>>> getProductsByCategory(
            @PathVariable UUID categoryId,
            @RequestParam(defaultValue = "0")    int page,
            @RequestParam(defaultValue = "1000") int size
    ){
        Page<ProductEntity> productPage = productService.findByCategoryPaged(categoryId, page, size);
        Page<ProductDto> dtoPage = productPage.map(productMapper::mapTo);

        return new ResponseEntity<>(ApiResponse.<Page<ProductDto>>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(dtoPage)
                .build()
                ,HttpStatus.OK
        );
    }

    // [Cũ — trả thẳng List, không có ApiResponse wrapper, không phân trang]
//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
//    @GetMapping(path = "/products/category/{categoryId}")
//    public List<ProductDto> getProductsByCategory(
//        @PathVariable UUID categoryId
//    ){
//        List<ProductEntity> products = productService.findByCategory(categoryId);
//        return products.stream()
//                .map(productMapper::mapTo)
//                .collect(Collectors.toList());
//    }

}
