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

        if(!productRepository.existsById(productEntity.getProductId())){
            throw new AppException(ErrorCode.PRODUCT_NOT_EXISTED);
        }

        if(productEntity.getCategory() != null && productEntity.getCategory().getCategoryId() != null){
            CategoryEntity category = categoryService.findById(productEntity.getCategory().getCategoryId());
            productEntity.setCategory(category);
        } else {
            throw new AppException(ErrorCode.CATEGORY_NOT_EXISTED);
        }

        List<ProductIngredientEntity> ingredients = productEntity.getProductIngredients();
        if(ingredients != null){
            for(ProductIngredientEntity item : ingredients){
                if(!ingredientService.isExists(item.getIngredient().getIngredientId())){
                    throw new AppException(ErrorCode.INGREDIENT_NOT_EXISTED);
                }
                item.setProduct(productEntity);
            }
        } else {
            throw new AppException(ErrorCode.PRODUCT_INGREDIENTS_NOT_BLANK);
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
}
