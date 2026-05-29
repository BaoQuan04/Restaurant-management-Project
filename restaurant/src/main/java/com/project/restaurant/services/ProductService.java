package com.project.restaurant.services;

import com.project.restaurant.domain.entities.ProductEntity;

import java.util.List;
import java.util.UUID;

public interface ProductService {
    List<ProductEntity> findAll();

    ProductEntity saveProductWithIngredients(ProductEntity productEntity);

    ProductEntity fullUpdate(ProductEntity productEntity);

    ProductEntity findOne(UUID id);

    ProductEntity findById(UUID id);

    boolean isExists(UUID id);

    ProductEntity partialUpdate(UUID id, ProductEntity productEntity);

    void delete(UUID id);

    List<ProductEntity> findByCategory(UUID categoryId);
}
