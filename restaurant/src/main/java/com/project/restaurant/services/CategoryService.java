package com.project.restaurant.services;

import com.project.restaurant.domain.entities.CategoryEntity;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CategoryService {
    CategoryEntity createCategory(CategoryEntity category);

    List<CategoryEntity> findAll();

    CategoryEntity findById(UUID categoryId);

    CategoryEntity findOne(UUID id);

    boolean isExists(UUID id);

    CategoryEntity fullUpdate(UUID id, CategoryEntity categoryEntity);

    CategoryEntity partialUpdate(UUID id, CategoryEntity categoryEntity);

    void delete(UUID id);


}
