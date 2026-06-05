package com.project.restaurant.unit.service;

import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.domain.entities.IngredientEntity;
import com.project.restaurant.domain.entities.ProductEntity;
import com.project.restaurant.domain.entities.ProductIngredientEntity;
import com.project.restaurant.domain.enumEntity.CategoryType;
import com.project.restaurant.domain.enumEntity.ProductStatus;
import com.project.restaurant.domain.enumEntity.ProductUnit;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.ProductIngredientRepository;
import com.project.restaurant.repositories.ProductRepository;
import com.project.restaurant.services.CategoryService;
import com.project.restaurant.services.IngredientService;
import com.project.restaurant.services.impl.ProductServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductServiceImplTest {

    @Mock
    ProductRepository productRepository;

    @Mock
    CategoryService categoryService;

    @Mock
    IngredientService ingredientService;

    @Mock
    ProductIngredientRepository productIngredientRepository;

    @InjectMocks
    ProductServiceImpl productService;

    // ─── FIND ALL ─────────────────────────────────────────────────────────────────

    @Test
    void findAll_returnsAllProducts() {
        ProductEntity p1 = ProductEntity.builder().productId(UUID.randomUUID()).name("Phở").build();
        ProductEntity p2 = ProductEntity.builder().productId(UUID.randomUUID()).name("Bún bò").build();
        when(productRepository.findAll()).thenReturn(List.of(p1, p2));

        List<ProductEntity> result = productService.findAll();

        assertThat(result).hasSize(2);
        assertThat(result).extracting(ProductEntity::getName).containsExactly("Phở", "Bún bò");
    }

    @Test
    void findAll_emptyDb_returnsEmptyList() {
        when(productRepository.findAll()).thenReturn(List.of());

        assertThat(productService.findAll()).isEmpty();
    }

    // ─── SAVE WITH INGREDIENTS ────────────────────────────────────────────────────

    @Test
    void saveProductWithIngredients_success_savesWithIngredients() {
        UUID ingredientId = UUID.randomUUID();
        IngredientEntity ingredient = IngredientEntity.builder().ingredientId(ingredientId).build();
        ProductIngredientEntity recipe = ProductIngredientEntity.builder()
                .ingredient(ingredient).requiredAmount(2.0).build();

        List<ProductIngredientEntity> recipes = new ArrayList<>(List.of(recipe));
        ProductEntity input = ProductEntity.builder()
                .name("Phở")
                .productIngredients(recipes)
                .build();

        ProductEntity savedWithoutIngredients = ProductEntity.builder()
                .productId(UUID.randomUUID()).name("Phở").build();
        ProductEntity savedFinal = ProductEntity.builder()
                .productId(savedWithoutIngredients.getProductId())
                .name("Phở").productIngredients(recipes).build();

        when(ingredientService.isExists(ingredientId)).thenReturn(true);
        when(productRepository.save(any())).thenReturn(savedWithoutIngredients).thenReturn(savedFinal);

        ProductEntity result = productService.saveProductWithIngredients(input);

        assertThat(result.getName()).isEqualTo("Phở");
        assertThat(result.getProductIngredients()).hasSize(1);
        verify(productRepository, times(2)).save(any());
    }

    @Test
    void saveProductWithIngredients_ingredientNotFound_throwsIngredientNotExisted() {
        UUID ingredientId = UUID.randomUUID();
        IngredientEntity ingredient = IngredientEntity.builder().ingredientId(ingredientId).build();
        ProductIngredientEntity recipe = ProductIngredientEntity.builder()
                .ingredient(ingredient).requiredAmount(1.0).build();

        ProductEntity input = ProductEntity.builder()
                .name("Phở").productIngredients(new ArrayList<>(List.of(recipe))).build();

        ProductEntity savedWithoutIngredients = ProductEntity.builder()
                .productId(UUID.randomUUID()).name("Phở").build();

        when(productRepository.save(any())).thenReturn(savedWithoutIngredients);
        when(ingredientService.isExists(ingredientId)).thenReturn(false);

        assertThatThrownBy(() -> productService.saveProductWithIngredients(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.INGREDIENT_NOT_EXISTED));
    }

    @Test
    void saveProductWithIngredients_nullIngredients_throwsProductIngredientsNotBlank() {
        ProductEntity input = ProductEntity.builder().name("Phở").productIngredients(null).build();
        ProductEntity savedWithoutIngredients = ProductEntity.builder()
                .productId(UUID.randomUUID()).name("Phở").build();

        when(productRepository.save(any())).thenReturn(savedWithoutIngredients);

        assertThatThrownBy(() -> productService.saveProductWithIngredients(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.PRODUCT_INGREDIENTS_NOT_BLANK));
    }

    // ─── FULL UPDATE ──────────────────────────────────────────────────────────────

    @Test
    void fullUpdate_productExists_returnsSavedEntity() {
        ProductEntity product = ProductEntity.builder().productId(UUID.randomUUID()).name("Phở").build();
        when(productRepository.existsByName("Phở")).thenReturn(true);
        when(productRepository.save(product)).thenReturn(product);

        ProductEntity result = productService.fullUpdate(product);

        assertThat(result.getName()).isEqualTo("Phở");
        verify(productRepository).save(product);
    }

    @Test
    void fullUpdate_productNotFound_throwsProductNotExisted() {
        ProductEntity product = ProductEntity.builder().name("Không tồn tại").build();
        when(productRepository.existsByName("Không tồn tại")).thenReturn(false);

        assertThatThrownBy(() -> productService.fullUpdate(product))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.PRODUCT_NOT_EXISTED));

        verify(productRepository, never()).save(any());
    }

    // ─── FIND ONE / FIND BY ID ────────────────────────────────────────────────────

    @Test
    void findOne_found_returnsEntity() {
        UUID id = UUID.randomUUID();
        ProductEntity product = ProductEntity.builder().productId(id).name("Cơm").build();
        when(productRepository.findById(id)).thenReturn(Optional.of(product));

        assertThat(productService.findOne(id)).isEqualTo(product);
    }

    @Test
    void findOne_notFound_throwsProductNotExisted() {
        UUID id = UUID.randomUUID();
        when(productRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.findOne(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.PRODUCT_NOT_EXISTED));
    }

    @Test
    void findById_found_returnsEntity() {
        UUID id = UUID.randomUUID();
        ProductEntity product = ProductEntity.builder().productId(id).name("Cơm").build();
        when(productRepository.findById(id)).thenReturn(Optional.of(product));

        assertThat(productService.findById(id)).isEqualTo(product);
    }

    @Test
    void findById_notFound_throwsProductNotExisted() {
        UUID id = UUID.randomUUID();
        when(productRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.findById(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.PRODUCT_NOT_EXISTED));
    }

    // ─── IS EXISTS ────────────────────────────────────────────────────────────────

    @Test
    void isExists_existingId_returnsTrue() {
        UUID id = UUID.randomUUID();
        when(productRepository.existsById(id)).thenReturn(true);

        assertThat(productService.isExists(id)).isTrue();
    }

    @Test
    void isExists_missingId_returnsFalse() {
        UUID id = UUID.randomUUID();
        when(productRepository.existsById(id)).thenReturn(false);

        assertThat(productService.isExists(id)).isFalse();
    }

    // ─── PARTIAL UPDATE ───────────────────────────────────────────────────────────

    @Test
    void partialUpdate_updatesNameAndPrice_keepsCategoryFromDb() {
        UUID id = UUID.randomUUID();
        UUID categoryId = UUID.randomUUID();
        CategoryEntity existingCategory = CategoryEntity.builder()
                .categoryId(categoryId).name("Đồ ăn").type(CategoryType.FOOD).build();
        ProductEntity existing = ProductEntity.builder()
                .productId(id).name("Phở").price(50000.0).status(ProductStatus.AVAILABLE)
                .category(existingCategory).build();

        CategoryEntity patchCategory = CategoryEntity.builder().categoryId(categoryId).build();
        ProductEntity patch = ProductEntity.builder()
                .name("Bún bò").price(60000.0).category(patchCategory).build();

        when(productRepository.findById(id)).thenReturn(Optional.of(existing));
        when(categoryService.findById(categoryId)).thenReturn(existingCategory);
        when(productRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ProductEntity result = productService.partialUpdate(id, patch);

        assertThat(result.getName()).isEqualTo("Bún bò");
        assertThat(result.getPrice()).isEqualTo(60000.0);
        assertThat(result.getCategory()).isEqualTo(existingCategory);
    }

    @Test
    void partialUpdate_categoryNull_throwsCategoryNotExisted() {
        UUID id = UUID.randomUUID();
        ProductEntity existing = ProductEntity.builder().productId(id).name("Phở").build();
        ProductEntity patch = ProductEntity.builder().name("Bún bò").category(null).build();

        when(productRepository.findById(id)).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> productService.partialUpdate(id, patch))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CATEGORY_NOT_EXISTED));
    }

    @Test
    void partialUpdate_productNotFound_throwsProductNotExisted() {
        UUID id = UUID.randomUUID();
        when(productRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.partialUpdate(id, new ProductEntity()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.PRODUCT_NOT_EXISTED));
    }

    // ─── DELETE ───────────────────────────────────────────────────────────────────

    @Test
    void delete_success_callsDeleteById() {
        UUID id = UUID.randomUUID();
        when(productRepository.existsById(id)).thenReturn(true);

        productService.delete(id);

        verify(productRepository).deleteById(id);
    }

    @Test
    void delete_notFound_throwsProductNotExisted() {
        UUID id = UUID.randomUUID();
        when(productRepository.existsById(id)).thenReturn(false);

        assertThatThrownBy(() -> productService.delete(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.PRODUCT_NOT_EXISTED));

        verify(productRepository, never()).deleteById(any());
    }

    // ─── FIND BY CATEGORY ─────────────────────────────────────────────────────────

    @Test
    void findByCategory_categoryExists_returnsProducts() {
        UUID categoryId = UUID.randomUUID();
        ProductEntity p1 = ProductEntity.builder().productId(UUID.randomUUID()).name("Phở").build();
        ProductEntity p2 = ProductEntity.builder().productId(UUID.randomUUID()).name("Cơm").build();

        when(categoryService.isExists(categoryId)).thenReturn(true);
        when(productRepository.findByCategory_CategoryId(categoryId)).thenReturn(List.of(p1, p2));

        List<ProductEntity> result = productService.findByCategory(categoryId);

        assertThat(result).hasSize(2);
    }

    @Test
    void findByCategory_categoryNotFound_throwsCategoryNotExisted() {
        UUID categoryId = UUID.randomUUID();
        when(categoryService.isExists(categoryId)).thenReturn(false);

        assertThatThrownBy(() -> productService.findByCategory(categoryId))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CATEGORY_NOT_EXISTED));

        verify(productRepository, never()).findByCategory_CategoryId(any());
    }

    // ─── PAGED ────────────────────────────────────────────────────────────────────

    @Test
    void findByCategoryPaged_categoryNotFound_throwsCategoryNotExisted() {
        UUID categoryId = UUID.randomUUID();
        when(categoryService.isExists(categoryId)).thenReturn(false);

        assertThatThrownBy(() -> productService.findByCategoryPaged(categoryId, 0, 10))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CATEGORY_NOT_EXISTED));
    }
}
