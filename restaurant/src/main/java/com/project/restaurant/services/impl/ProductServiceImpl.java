package com.project.restaurant.services.impl;

import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.domain.entities.ProductEntity;
import com.project.restaurant.domain.entities.ProductIngredientEntity;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.ProductIngredientRepository;
import com.project.restaurant.repositories.ProductRepository;
import com.project.restaurant.services.CategoryService;
import com.project.restaurant.services.IngredientService;
import com.project.restaurant.services.ProductService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

@Service
public class ProductServiceImpl implements ProductService {

    private ProductRepository productRepository;
    private CategoryService categoryService;
    private IngredientService ingredientService;
    private ProductIngredientRepository productIngredientRepository;

    public ProductServiceImpl(ProductRepository productRepository,
                              CategoryService categoryService,
                              IngredientService ingredientService,
                              ProductIngredientRepository productIngredientRepository){
        this.productRepository = productRepository;
        this.categoryService = categoryService;
        this.ingredientService = ingredientService;
        this.productIngredientRepository = productIngredientRepository;
    }

    @Override
    public List<ProductEntity> findAll() {
        return StreamSupport.stream(productRepository
                .findAll()
                .spliterator(),
                false).collect(Collectors.toList());

    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public ProductEntity saveProductWithIngredients(ProductEntity productEntity) {

        List<ProductIngredientEntity> ingredients = productEntity.getProductIngredients();

        productEntity.setProductIngredients(null);
        ProductEntity savedProduct = productRepository.save(productEntity);

        if(ingredients != null){
            for(ProductIngredientEntity item : ingredients){
                if(!ingredientService.isExists(item.getIngredient().getIngredientId())){
                    throw new AppException(ErrorCode.INGREDIENT_NOT_EXISTED);
                }
                item.setProduct(savedProduct);
            }
            savedProduct.setProductIngredients(ingredients);

            return productRepository.save(savedProduct);
        }else {
            throw new AppException(ErrorCode.PRODUCT_INGREDIENTS_NOT_BLANK);
        }
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public ProductEntity fullUpdate(ProductEntity productEntity) {

        if(!productRepository.existsByName(productEntity.getName())){
            throw new AppException(ErrorCode.PRODUCT_NOT_EXISTED);
        }

        return productRepository.save(productEntity);
    }

    @Override
    public ProductEntity findOne(UUID id) {

        return productRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.PRODUCT_NOT_EXISTED));
    }

    @Override
    public ProductEntity findById(UUID id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.PRODUCT_NOT_EXISTED));
    }

    @Override
    public boolean isExists(UUID id) {
        return productRepository.existsById(id);
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public ProductEntity partialUpdate(UUID id, ProductEntity productEntity) {
        productEntity.setProductId(id);

        return productRepository.findById(id).map(
                existingProduct ->{
                    Optional.ofNullable(productEntity.getName())
                            .ifPresent(existingProduct::setName);
                    Optional.ofNullable(productEntity.getUnitName())
                            .ifPresent(existingProduct::setUnitName);
                    Optional.ofNullable(productEntity.getStatus())
                            .ifPresent(existingProduct::setStatus);
                    Optional.ofNullable(productEntity.getDescription())
                            .ifPresent(existingProduct::setDescription);
                    Optional.ofNullable(productEntity.getImageUrl())
                            .ifPresent(existingProduct::setImageUrl);
                    Optional.ofNullable(productEntity.getPrice())
                            .ifPresent(existingProduct::setPrice);
                    Optional.ofNullable(productEntity.getCategory())
                            .ifPresent(existingProduct::setCategory);

                    if(productEntity.getCategory()!= null && productEntity.getCategory().getCategoryId()!= null){
                        UUID newCategoryId = productEntity.getCategory().getCategoryId();

                        CategoryEntity newCategory = categoryService.findById(newCategoryId);

                        existingProduct.setCategory(newCategory);
                    }else {
                        throw new AppException(ErrorCode.CATEGORY_NOT_EXISTED);
                    }

                    return productRepository.save(existingProduct);
                }
        ).orElseThrow(() -> new AppException(ErrorCode.PRODUCT_NOT_EXISTED));
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(UUID id) {

        if(!productRepository.existsById(id)){
            throw new AppException(ErrorCode.PRODUCT_NOT_EXISTED);
        }

        productRepository.deleteById(id);
    }

    @Override
    public List<ProductEntity> findByCategory(UUID categoryId) {

        if(!categoryService.isExists(categoryId)){
            throw new AppException(ErrorCode.CATEGORY_NOT_EXISTED);
        }

        return productRepository.findByCategory_CategoryId(categoryId);
    }

    /**
     * Phân trang toàn bộ sản phẩm (không lọc tên).
     * PageRequest.of(page, size) → SQL: SELECT ... LIMIT size OFFSET (page * size)
     */
    @Override
    public Page<ProductEntity> findAllPaged(int page, int size) {
        return productRepository.findAll(PageRequest.of(page, size, Sort.by("name").ascending()));
    }

    /**
     * Phân trang toàn bộ sản phẩm + lọc tên (tìm kiếm BE).
     * - name null/blank → trả về tất cả (gọi findAll giống method trên)
     * - name có giá trị → SQL: WHERE LOWER(name) LIKE LOWER('%name%') LIMIT ? OFFSET ?
     */
    @Override
    public Page<ProductEntity> findAllPaged(int page, int size, String name) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by("name").ascending());
        if (name != null && !name.isBlank()) {
            return productRepository.findByNameContainingIgnoreCase(name, pageable);
        }
        return productRepository.findAll(pageable);
    }

    /**
     * Phân trang sản phẩm theo category (không lọc tên).
     * SQL: WHERE category_id = ? LIMIT ? OFFSET ?
     */
    @Override
    public Page<ProductEntity> findByCategoryPaged(UUID categoryId, int page, int size) {
        if (!categoryService.isExists(categoryId)) {
            throw new AppException(ErrorCode.CATEGORY_NOT_EXISTED);
        }
        return productRepository.findByCategory_CategoryId(categoryId, PageRequest.of(page, size));
    }

    /**
     * Phân trang sản phẩm theo category + lọc tên (tìm kiếm BE).
     * - name null/blank → lọc theo category, không lọc tên
     * - name có giá trị → SQL: WHERE category_id = ? AND LOWER(name) LIKE LOWER('%name%') LIMIT ? OFFSET ?
     */
    @Override
    public Page<ProductEntity> findByCategoryPaged(UUID categoryId, int page, int size, String name) {
        if (!categoryService.isExists(categoryId)) {
            throw new AppException(ErrorCode.CATEGORY_NOT_EXISTED);
        }
        PageRequest pageable = PageRequest.of(page, size);
        if (name != null && !name.isBlank()) {
            return productRepository.findByCategory_CategoryIdAndNameContainingIgnoreCase(categoryId, name, pageable);
        }
        return productRepository.findByCategory_CategoryId(categoryId, pageable);
    }
}
