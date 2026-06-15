package com.project.restaurant.services.impl;

import com.project.restaurant.domain.entities.IngredientEntity;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.IngredientRepository;
import com.project.restaurant.services.IngredientService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

@Service
public class IngredientServiceImpl implements IngredientService {

    private IngredientRepository ingredientRepository;

    public IngredientServiceImpl(IngredientRepository ingredientRepository){
        this.ingredientRepository = ingredientRepository;
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public IngredientEntity createIngredient(IngredientEntity ingredientEntity) {

        if(ingredientRepository.existsByName(ingredientEntity.getName())){
            throw new AppException(ErrorCode.INGREDIENT_EXISTED);
        }

        return ingredientRepository.save(ingredientEntity);
    }

    @Override
    public List<IngredientEntity> findAll() {
        return StreamSupport.stream(ingredientRepository.findAll()
                .spliterator(),
                false).collect(Collectors.toList());
    }

    @Override
    public Page<IngredientEntity> findAllPaged(int page, int size, String name) {
        PageRequest pageable = PageRequest.of(page, size);
        if (name != null && !name.isBlank()) {
            return ingredientRepository.findByNameContainingIgnoreCase(name, pageable);
        }
        return ingredientRepository.findAll(pageable);
    }

    @Override
    public boolean isExists(UUID ingredientId) {
        return ingredientRepository.existsById(ingredientId);
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public IngredientEntity findOne(UUID ingredientId) {
        return ingredientRepository.findById(ingredientId)
                .orElseThrow(() -> new AppException(ErrorCode.INGREDIENT_NOT_EXISTED));
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public IngredientEntity fullUpdate(UUID ingredientId, IngredientEntity ingredientEntity) {
        if(!ingredientRepository.existsById(ingredientId)){
            throw new AppException(ErrorCode.INGREDIENT_NOT_EXISTED);
        }

        ingredientEntity.setIngredientId(ingredientId);
        return ingredientRepository.save(ingredientEntity);
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public IngredientEntity partialUpdate(UUID ingredientId, IngredientEntity ingredientEntity) {

        return ingredientRepository.findById(ingredientId).map(
                existingIngredient ->{
                    Optional.ofNullable(ingredientEntity.getName())
                            .ifPresent(existingIngredient::setName);
                    Optional.ofNullable(ingredientEntity.getQuantity())
                            .ifPresent(existingIngredient::setQuantity);

                    return ingredientRepository.save(existingIngredient);
                }
        ).orElseThrow(() -> new AppException(ErrorCode.INGREDIENT_NOT_EXISTED));
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(UUID ingredientId) {
        if(!ingredientRepository.existsById(ingredientId)){
            throw new AppException(ErrorCode.INGREDIENT_NOT_EXISTED);
        }

        ingredientRepository.deleteById(ingredientId);
    }
}
