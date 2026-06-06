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
     * GET /products?page=0&size=12&name=pizza
     *
     * - name bỏ trống / không truyền → trả toàn bộ sản phẩm (có phân trang)
     * - name có giá trị              → lọc theo tên (LIKE, không phân biệt hoa/thường)
     *
     * Trả về Page<ProductDto>:
     * {
     *   "content":       [...],   // mảng sản phẩm trang hiện tại
     *   "totalPages":    5,       // tổng số trang
     *   "totalElements": 50,      // tổng số kết quả khớp
     *   "number":        0,       // trang hiện tại (0-indexed)
     *   "size":          12
     * }
     */
//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/products")
    public ResponseEntity<ApiResponse<Page<ProductDto>>> listProducts(
            @RequestParam(defaultValue = "0")    int page,             // trang (0-indexed)
            @RequestParam(defaultValue = "1000") int size,             // không truyền → lấy tối đa 1000
            @RequestParam(required = false)      String name           // từ khoá tìm kiếm, tuỳ chọn
    ){
        // Nếu có name → dùng overload tìm kiếm; ngược lại → lấy tất cả
        Page<ProductEntity> productPage = productService.findAllPaged(page, size, name);

        // .map() áp dụng mapper lên từng phần tử, giữ nguyên metadata pagination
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
     * GET /products/category/{categoryId}?page=0&size=12&name=pizza
     *
     * Lọc theo category + tuỳ chọn tìm kiếm tên.
     * - name bỏ trống → SQL: WHERE category_id = ? LIMIT ? OFFSET ?
     * - name có giá trị → SQL: WHERE category_id = ? AND LOWER(name) LIKE '%name%' LIMIT ? OFFSET ?
     */
//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/products/category/{categoryId}")
    public ResponseEntity<ApiResponse<Page<ProductDto>>> getProductsByCategory(
            @PathVariable UUID categoryId,
            @RequestParam(defaultValue = "0")    int page,
            @RequestParam(defaultValue = "1000") int size,
            @RequestParam(required = false)      String name           // từ khoá tìm kiếm, tuỳ chọn
    ){
        // Nếu có name → tìm kiếm trong category; ngược lại → lấy tất cả trong category
        Page<ProductEntity> productPage = productService.findByCategoryPaged(categoryId, page, size, name);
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
