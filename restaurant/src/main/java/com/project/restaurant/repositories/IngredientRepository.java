package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.IngredientEntity;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@Repository
public interface IngredientRepository extends CrudRepository<IngredientEntity, UUID> {

    boolean existsByName(String name);

    IngredientEntity findIngredientEntityByName(String name);
}
