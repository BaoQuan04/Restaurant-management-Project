package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.domain.entities.ProductEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CategoryRepository extends CrudRepository<CategoryEntity, UUID> {
    CategoryEntity findByName(String name);

    boolean existsByName(String name);
}
