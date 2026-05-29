package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.ProductIngredientEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;
import org.springframework.web.bind.annotation.RequestBody;

import java.util.UUID;

@Repository
public interface ProductIngredientRepository extends CrudRepository<ProductIngredientEntity, UUID> {
}
