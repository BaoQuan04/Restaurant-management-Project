package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.ProductEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ProductRepository extends CrudRepository<ProductEntity, UUID> {
    List<ProductEntity> findByCategory_CategoryId(UUID id);

    boolean existsByName(String name);

    ProductEntity findByName(String name);
}
