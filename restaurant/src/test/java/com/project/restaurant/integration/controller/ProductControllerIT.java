package com.project.restaurant.integration.controller;

import tools.jackson.databind.ObjectMapper;
import com.project.restaurant.domain.dto.IngredientDto;
import com.project.restaurant.domain.dto.ProductDto;
import com.project.restaurant.domain.dto.ProductIngredientDto;
import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.domain.entities.IngredientEntity;
import com.project.restaurant.domain.enumEntity.CategoryType;
import com.project.restaurant.domain.enumEntity.ProductStatus;
import com.project.restaurant.domain.enumEntity.ProductUnit;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.CategoryRepository;
import com.project.restaurant.repositories.IngredientRepository;
import com.project.restaurant.repositories.ProductRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.UUID;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class ProductControllerIT {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private IngredientRepository ingredientRepository;

    @BeforeEach
    void setUp() {
        // Xóa theo thứ tự phụ thuộc FK
        productRepository.deleteAll();
        categoryRepository.deleteAll();
        ingredientRepository.deleteAll();
    }

    private CategoryEntity saveCategory(String name) {
        return categoryRepository.save(
                CategoryEntity.builder().name(name).type(CategoryType.FOOD).build()
        );
    }

    private IngredientEntity saveIngredient(String name, double qty) {
        return ingredientRepository.save(
                IngredientEntity.builder().name(name).quantity(qty).build()
        );
    }

    private ProductDto validProductDto(IngredientEntity ingredient) {
        ProductIngredientDto pi = ProductIngredientDto.builder()
                .ingredient(ingredient)
                .requiredAmount(50.0)
                .build();
        return ProductDto.builder()
                .name("Phở Bò")
                .unitName(ProductUnit.BOWL)
                .status(ProductStatus.AVAILABLE)
                .description("Phở bò truyền thống Hà Nội")
                .imageUrl("http://example.com/pho.jpg")
                .price(60000L)
                .productIngredients(List.of(pi))
                .build();
    }

    private static SimpleGrantedAuthority adminAuthority() {
        return new SimpleGrantedAuthority("ROLE_ADMIN");
    }

    // ─── LIST (public) ────────────────────────────────────────────────────────

    @Test
    void testList_publicAccess_returns200() throws Exception {
        mockMvc.perform(get("/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result.content").isArray())
                .andExpect(jsonPath("$.result.content.length()").value(0));
    }

    @Test
    void testList_unauthenticated_returns200() throws Exception {
        // GET /products là public endpoint
        mockMvc.perform(get("/products"))
                .andExpect(status().isOk());
    }

    // ─── CREATE ───────────────────────────────────────────────────────────────

    @Test
    void testCreate_unauthenticated_returns401() throws Exception {
        CategoryEntity category = saveCategory("Món Chính");
        IngredientEntity ingredient = saveIngredient("Thịt Bò", 100.0);

        mockMvc.perform(post("/products/category/{categoryId}", category.getCategoryId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validProductDto(ingredient))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void testCreate_customerRole_returns401() throws Exception {
        CategoryEntity category = saveCategory("Món Chính");
        IngredientEntity ingredient = saveIngredient("Thịt Bò", 100.0);

        mockMvc.perform(post("/products/category/{categoryId}", category.getCategoryId())
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_CUSTOMER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validProductDto(ingredient))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void testCreate_categoryNotFound_returns404() throws Exception {
        IngredientEntity ingredient = saveIngredient("Thịt Bò", 100.0);
        UUID randomCategoryId = UUID.randomUUID();

        mockMvc.perform(post("/products/category/{categoryId}", randomCategoryId)
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validProductDto(ingredient))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(ErrorCode.CATEGORY_NOT_EXISTED.getCode()));
    }

    @Test
    void testCreate_returnsHttp201AndPersists() throws Exception {
        CategoryEntity category = saveCategory("Món Chính");
        IngredientEntity ingredient = saveIngredient("Thịt Bò", 100.0);

        mockMvc.perform(post("/products/category/{categoryId}", category.getCategoryId())
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validProductDto(ingredient))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result.name").value("Phở Bò"))
                .andExpect(jsonPath("$.result.productId").isNotEmpty());

        assert productRepository.count() == 1;
    }

    // ─── DELETE ───────────────────────────────────────────────────────────────

    @Test
    void testDelete_adminRole_returns204() throws Exception {
        CategoryEntity category = saveCategory("Món Chính");
        IngredientEntity ingredient = saveIngredient("Thịt Bò", 100.0);

        // Tạo product trước
        String createResponse = mockMvc.perform(post("/products/category/{categoryId}", category.getCategoryId())
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validProductDto(ingredient))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        UUID productId = UUID.fromString(
                objectMapper.readTree(createResponse).path("result").path("productId").asText()
        );

        mockMvc.perform(delete("/products/{productId}", productId)
                        .with(jwt().authorities(adminAuthority())))
                .andExpect(status().isNoContent());

        assert !productRepository.existsById(productId);
    }

    @Test
    void testDelete_unauthenticated_returns401() throws Exception {
        CategoryEntity category = saveCategory("Món Chính");
        IngredientEntity ingredient = saveIngredient("Thịt Bò", 100.0);

        String createResponse = mockMvc.perform(post("/products/category/{categoryId}", category.getCategoryId())
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validProductDto(ingredient))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        UUID productId = UUID.fromString(
                objectMapper.readTree(createResponse).path("result").path("productId").asText()
        );

        mockMvc.perform(delete("/products/{productId}", productId))
                .andExpect(status().isUnauthorized());

        assert productRepository.existsById(productId);
    }
}
