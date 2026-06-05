package com.project.restaurant.unit.service;

import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.domain.enumEntity.CategoryType;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.CategoryRepository;
import com.project.restaurant.services.impl.CategoryServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CategoryServiceImplTest {

    @Mock
    CategoryRepository categoryRepository;

    @InjectMocks
    CategoryServiceImpl categoryService;

    // ─── CREATE ──────────────────────────────────────────────────────────────────

    @Test
    void createCategory_success_returnsSavedEntity() {
        CategoryEntity input = CategoryEntity.builder().name("Món Chính").type(CategoryType.FOOD).build();
        CategoryEntity saved = CategoryEntity.builder()
                .categoryId(UUID.randomUUID()).name("Món Chính").type(CategoryType.FOOD).build();

        when(categoryRepository.existsByName("Món Chính")).thenReturn(false);
        when(categoryRepository.save(input)).thenReturn(saved);

        CategoryEntity result = categoryService.createCategory(input);

        assertThat(result.getName()).isEqualTo("Món Chính");
        assertThat(result.getCategoryId()).isNotNull();
        verify(categoryRepository).save(input);
    }

    @Test
    void createCategory_duplicateName_throwsCategoryExisted() {
        CategoryEntity input = CategoryEntity.builder().name("Món Chính").build();
        when(categoryRepository.existsByName("Món Chính")).thenReturn(true);

        assertThatThrownBy(() -> categoryService.createCategory(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CATEGORY_EXISTED));

        verify(categoryRepository, never()).save(any());
    }

    // ─── FIND ALL ─────────────────────────────────────────────────────────────────

    @Test
    void findAll_returnsAllCategories() {
        CategoryEntity c1 = CategoryEntity.builder().categoryId(UUID.randomUUID()).name("A").build();
        CategoryEntity c2 = CategoryEntity.builder().categoryId(UUID.randomUUID()).name("B").build();
        when(categoryRepository.findAll()).thenReturn(List.of(c1, c2));

        List<CategoryEntity> result = categoryService.findAll();

        assertThat(result).hasSize(2);
        assertThat(result).extracting(CategoryEntity::getName).containsExactly("A", "B");
    }

    @Test
    void findAll_emptyDb_returnsEmptyList() {
        when(categoryRepository.findAll()).thenReturn(List.of());

        assertThat(categoryService.findAll()).isEmpty();
    }

    // ─── FIND ONE / FIND BY ID ────────────────────────────────────────────────────

    @Test
    void findOne_found_returnsEntity() {
        UUID id = UUID.randomUUID();
        CategoryEntity entity = CategoryEntity.builder().categoryId(id).name("X").type(CategoryType.DRINK).build();
        when(categoryRepository.findById(id)).thenReturn(Optional.of(entity));

        CategoryEntity result = categoryService.findOne(id);

        assertThat(result.getCategoryId()).isEqualTo(id);
        assertThat(result.getType()).isEqualTo(CategoryType.DRINK);
    }

    @Test
    void findOne_notFound_throwsCategoryNotExisted() {
        UUID id = UUID.randomUUID();
        when(categoryRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> categoryService.findOne(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CATEGORY_NOT_EXISTED));
    }

    @Test
    void findById_found_returnsEntity() {
        UUID id = UUID.randomUUID();
        CategoryEntity entity = CategoryEntity.builder().categoryId(id).name("Y").build();
        when(categoryRepository.findById(id)).thenReturn(Optional.of(entity));

        assertThat(categoryService.findById(id)).isEqualTo(entity);
    }

    @Test
    void findById_notFound_throwsCategoryNotExisted() {
        UUID id = UUID.randomUUID();
        when(categoryRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> categoryService.findById(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CATEGORY_NOT_EXISTED));
    }

    // ─── IS EXISTS ────────────────────────────────────────────────────────────────

    @Test
    void isExists_existingId_returnsTrue() {
        UUID id = UUID.randomUUID();
        when(categoryRepository.existsById(id)).thenReturn(true);

        assertThat(categoryService.isExists(id)).isTrue();
    }

    @Test
    void isExists_missingId_returnsFalse() {
        UUID id = UUID.randomUUID();
        when(categoryRepository.existsById(id)).thenReturn(false);

        assertThat(categoryService.isExists(id)).isFalse();
    }

    // ─── FULL UPDATE ──────────────────────────────────────────────────────────────

    @Test
    void fullUpdate_found_returnsSavedEntity() {
        UUID id = UUID.randomUUID();
        CategoryEntity updated = CategoryEntity.builder().categoryId(id).name("New Name").build();
        when(categoryRepository.existsById(id)).thenReturn(true);
        when(categoryRepository.save(updated)).thenReturn(updated);

        CategoryEntity result = categoryService.fullUpdate(id, updated);

        assertThat(result.getName()).isEqualTo("New Name");
    }

    @Test
    void fullUpdate_notFound_throwsCategoryNotExisted() {
        UUID id = UUID.randomUUID();
        when(categoryRepository.existsById(id)).thenReturn(false);

        assertThatThrownBy(() -> categoryService.fullUpdate(id, new CategoryEntity()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CATEGORY_NOT_EXISTED));
    }

    // ─── PARTIAL UPDATE ───────────────────────────────────────────────────────────

    @Test
    void partialUpdate_updatesName_keepsType() {
        UUID id = UUID.randomUUID();
        CategoryEntity existing = CategoryEntity.builder()
                .categoryId(id).name("Old").type(CategoryType.FOOD).build();
        CategoryEntity patch = CategoryEntity.builder().name("New").build();

        when(categoryRepository.findById(id)).thenReturn(Optional.of(existing));
        when(categoryRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        CategoryEntity result = categoryService.partialUpdate(id, patch);

        assertThat(result.getName()).isEqualTo("New");
        assertThat(result.getType()).isEqualTo(CategoryType.FOOD);
    }

    @Test
    void partialUpdate_updatesType_keepsName() {
        UUID id = UUID.randomUUID();
        CategoryEntity existing = CategoryEntity.builder()
                .categoryId(id).name("Drinks").type(CategoryType.FOOD).build();
        CategoryEntity patch = CategoryEntity.builder().type(CategoryType.DRINK).build();

        when(categoryRepository.findById(id)).thenReturn(Optional.of(existing));
        when(categoryRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        CategoryEntity result = categoryService.partialUpdate(id, patch);

        assertThat(result.getType()).isEqualTo(CategoryType.DRINK);
        assertThat(result.getName()).isEqualTo("Drinks");
    }

    @Test
    void partialUpdate_notFound_throwsCategoryNotExisted() {
        UUID id = UUID.randomUUID();
        when(categoryRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> categoryService.partialUpdate(id, new CategoryEntity()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CATEGORY_NOT_EXISTED));
    }

    // ─── DELETE ───────────────────────────────────────────────────────────────────

    @Test
    void delete_success_callsDeleteById() {
        UUID id = UUID.randomUUID();
        when(categoryRepository.existsById(id)).thenReturn(true);

        categoryService.delete(id);

        verify(categoryRepository).deleteById(id);
    }

    @Test
    void delete_notFound_throwsCategoryNotExisted() {
        UUID id = UUID.randomUUID();
        when(categoryRepository.existsById(id)).thenReturn(false);

        assertThatThrownBy(() -> categoryService.delete(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CATEGORY_NOT_EXISTED));

        verify(categoryRepository, never()).deleteById(any());
    }
}
