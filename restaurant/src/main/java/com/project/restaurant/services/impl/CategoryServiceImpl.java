package com.project.restaurant.services.impl;

import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.CategoryRepository;
import com.project.restaurant.services.CategoryService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

@Service
public class CategoryServiceImpl implements CategoryService {


    private CategoryRepository categoryRepository;

    public CategoryServiceImpl(CategoryRepository categoryRepository){
        this.categoryRepository = categoryRepository;
    }


    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public CategoryEntity fullUpdate(UUID id, CategoryEntity categoryEntity) {
        if(!categoryRepository.existsById(id)){
            throw new AppException(ErrorCode.CATEGORY_NOT_EXISTED);
        }

        return categoryRepository.save(categoryEntity);
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public CategoryEntity createCategory(CategoryEntity category) {

        if(categoryRepository.existsByName(category.getName())){ //kiem tra category ton tai ==> false
            throw new AppException(ErrorCode.CATEGORY_EXISTED);
        }

        return categoryRepository.save(category);
    }

    @Override
    public List<CategoryEntity> findAll() {
        return  StreamSupport.stream( categoryRepository
                        .findAll()
                        .spliterator(),
                        false).collect(Collectors.toList());
    }

    @Override
    public CategoryEntity findById(UUID categoryId) {
        return categoryRepository.findById(categoryId)
                .orElseThrow(() -> new AppException(ErrorCode.CATEGORY_NOT_EXISTED));
    }

    @Override
    public CategoryEntity findOne(UUID id){

        return categoryRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.CATEGORY_NOT_EXISTED));
    }

    @Override
    public boolean isExists(UUID id) {
        return categoryRepository.existsById(id);
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public CategoryEntity partialUpdate(UUID id, CategoryEntity categoryEntity) {
        categoryEntity.setCategoryId(id);

        return categoryRepository.findById(id).map(
                existingCategory ->{
                    Optional.ofNullable(categoryEntity.getName())
                            .ifPresent(existingCategory::setName);
                    Optional.ofNullable(categoryEntity.getType())
                            .ifPresent(existingCategory::setType);

                    return categoryRepository.save(existingCategory);
                }
        ).orElseThrow(() -> new AppException(ErrorCode.CATEGORY_NOT_EXISTED));
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(UUID id) {

        if(!categoryRepository.existsById(id)){
            throw new AppException(ErrorCode.CATEGORY_NOT_EXISTED);
        }

        categoryRepository.deleteById(id);
    }
}
