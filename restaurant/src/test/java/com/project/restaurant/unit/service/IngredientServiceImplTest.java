package com.project.restaurant.unit.service;

import com.project.restaurant.domain.entities.IngredientEntity;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.IngredientRepository;
import com.project.restaurant.services.impl.IngredientServiceImpl;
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
class IngredientServiceImplTest {

    @Mock
    IngredientRepository ingredientRepository;

    @InjectMocks
    IngredientServiceImpl ingredientService;

    // ─── CREATE ──────────────────────────────────────────────────────────────────

    @Test
    void createIngredient_success_returnsSavedEntity() {
        IngredientEntity input = IngredientEntity.builder().name("Gạo").quantity(100.0).build();
        IngredientEntity saved = IngredientEntity.builder()
                .ingredientId(UUID.randomUUID()).name("Gạo").quantity(100.0).build();

        when(ingredientRepository.existsByName("Gạo")).thenReturn(false);
        when(ingredientRepository.save(input)).thenReturn(saved);

        IngredientEntity result = ingredientService.createIngredient(input);

        assertThat(result.getName()).isEqualTo("Gạo");
        assertThat(result.getIngredientId()).isNotNull();
        verify(ingredientRepository).save(input);
    }

    @Test
    void createIngredient_duplicateName_throwsIngredientExisted() {
        IngredientEntity input = IngredientEntity.builder().name("Gạo").build();
        when(ingredientRepository.existsByName("Gạo")).thenReturn(true);

        assertThatThrownBy(() -> ingredientService.createIngredient(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INGREDIENT_EXISTED));

        verify(ingredientRepository, never()).save(any());
    }

    // ─── FIND ALL ─────────────────────────────────────────────────────────────────

    @Test
    void findAll_returnsAllIngredients() {
        IngredientEntity i1 = IngredientEntity.builder().ingredientId(UUID.randomUUID()).name("Gạo").quantity(50.0).build();
        IngredientEntity i2 = IngredientEntity.builder().ingredientId(UUID.randomUUID()).name("Muối").quantity(10.0).build();
        when(ingredientRepository.findAll()).thenReturn(List.of(i1, i2));

        List<IngredientEntity> result = ingredientService.findAll();

        assertThat(result).hasSize(2);
        assertThat(result).extracting(IngredientEntity::getName).containsExactlyInAnyOrder("Gạo", "Muối");
    }

    @Test
    void findAll_empty_returnsEmptyList() {
        when(ingredientRepository.findAll()).thenReturn(List.of());

        assertThat(ingredientService.findAll()).isEmpty();
    }

    // ─── IS EXISTS ────────────────────────────────────────────────────────────────

    @Test
    void isExists_existingId_returnsTrue() {
        UUID id = UUID.randomUUID();
        when(ingredientRepository.existsById(id)).thenReturn(true);

        assertThat(ingredientService.isExists(id)).isTrue();
    }

    @Test
    void isExists_missingId_returnsFalse() {
        UUID id = UUID.randomUUID();
        when(ingredientRepository.existsById(id)).thenReturn(false);

        assertThat(ingredientService.isExists(id)).isFalse();
    }

    // ─── FIND ONE ─────────────────────────────────────────────────────────────────

    @Test
    void findOne_found_returnsEntity() {
        UUID id = UUID.randomUUID();
        IngredientEntity entity = IngredientEntity.builder()
                .ingredientId(id).name("Dầu ăn").quantity(5.0).build();
        when(ingredientRepository.findById(id)).thenReturn(Optional.of(entity));

        IngredientEntity result = ingredientService.findOne(id);

        assertThat(result.getIngredientId()).isEqualTo(id);
        assertThat(result.getName()).isEqualTo("Dầu ăn");
    }

    @Test
    void findOne_notFound_throwsIngredientNotExisted() {
        UUID id = UUID.randomUUID();
        when(ingredientRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> ingredientService.findOne(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INGREDIENT_NOT_EXISTED));
    }

    // ─── FULL UPDATE ──────────────────────────────────────────────────────────────

    @Test
    void fullUpdate_found_returnsSavedEntity() {
        UUID id = UUID.randomUUID();
        IngredientEntity updated = IngredientEntity.builder()
                .ingredientId(id).name("Gạo").quantity(200.0).build();
        when(ingredientRepository.existsById(id)).thenReturn(true);
        when(ingredientRepository.save(updated)).thenReturn(updated);

        IngredientEntity result = ingredientService.fullUpdate(id, updated);

        assertThat(result.getQuantity()).isEqualTo(200.0);
    }

    @Test
    void fullUpdate_notFound_throwsIngredientNotExisted() {
        UUID id = UUID.randomUUID();
        when(ingredientRepository.existsById(id)).thenReturn(false);

        assertThatThrownBy(() -> ingredientService.fullUpdate(id, new IngredientEntity()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INGREDIENT_NOT_EXISTED));
    }

    // ─── PARTIAL UPDATE ───────────────────────────────────────────────────────────

    @Test
    void partialUpdate_updatesName_keepsQuantity() {
        UUID id = UUID.randomUUID();
        IngredientEntity existing = IngredientEntity.builder()
                .ingredientId(id).name("Old Name").quantity(50.0).build();
        IngredientEntity patch = IngredientEntity.builder().name("New Name").build();

        when(ingredientRepository.findById(id)).thenReturn(Optional.of(existing));
        when(ingredientRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        IngredientEntity result = ingredientService.partialUpdate(id, patch);

        assertThat(result.getName()).isEqualTo("New Name");
        assertThat(result.getQuantity()).isEqualTo(50.0);
    }

    @Test
    void partialUpdate_updatesQuantity_keepsName() {
        UUID id = UUID.randomUUID();
        IngredientEntity existing = IngredientEntity.builder()
                .ingredientId(id).name("Gạo").quantity(50.0).build();
        IngredientEntity patch = IngredientEntity.builder().quantity(99.0).build();

        when(ingredientRepository.findById(id)).thenReturn(Optional.of(existing));
        when(ingredientRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        IngredientEntity result = ingredientService.partialUpdate(id, patch);

        assertThat(result.getQuantity()).isEqualTo(99.0);
        assertThat(result.getName()).isEqualTo("Gạo");
    }

    @Test
    void partialUpdate_notFound_throwsIngredientNotExisted() {
        UUID id = UUID.randomUUID();
        when(ingredientRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> ingredientService.partialUpdate(id, new IngredientEntity()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INGREDIENT_NOT_EXISTED));
    }

    // ─── DELETE ───────────────────────────────────────────────────────────────────

    @Test
    void delete_success_callsDeleteById() {
        UUID id = UUID.randomUUID();
        when(ingredientRepository.existsById(id)).thenReturn(true);

        ingredientService.delete(id);

        verify(ingredientRepository).deleteById(id);
    }

    @Test
    void delete_notFound_throwsIngredientNotExisted() {
        UUID id = UUID.randomUUID();
        when(ingredientRepository.existsById(id)).thenReturn(false);

        assertThatThrownBy(() -> ingredientService.delete(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INGREDIENT_NOT_EXISTED));

        verify(ingredientRepository, never()).deleteById(any());
    }
}
