package com.project.restaurant.integration.controller;

import tools.jackson.databind.ObjectMapper;
import com.project.restaurant.domain.dto.CategoryDto;
import com.project.restaurant.domain.entities.CategoryEntity;
import com.project.restaurant.domain.enumEntity.CategoryType;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.CategoryRepository;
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

import java.util.UUID;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class CategoryControllerIT {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CategoryRepository categoryRepository;

    @BeforeEach
    void setUp() {
        categoryRepository.deleteAll();
    }

    private CategoryEntity saveCategory(String name, CategoryType type) {
        return categoryRepository.save(
                CategoryEntity.builder().name(name).type(type).build()
        );
    }

    private static SimpleGrantedAuthority adminAuthority() {
        return new SimpleGrantedAuthority("ROLE_ADMIN");
    }

    // ─── CREATE ───────────────────────────────────────────────────────────────

    @Test
    void testCreateCategory_returnsHttp201AndPersists() throws Exception {
        CategoryDto request = CategoryDto.builder()
                .name("Món Chính").type(CategoryType.FOOD).build();

        mockMvc.perform(post("/categories")
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result.name").value("Món Chính"))
                .andExpect(jsonPath("$.result.categoryId").isNotEmpty());

        assert categoryRepository.existsByName("Món Chính");
    }

    @Test
    void testCreateCategory_blankName_returnsHttp400() throws Exception {
        CategoryDto request = CategoryDto.builder()
                .name("").type(CategoryType.FOOD).build();

        mockMvc.perform(post("/categories")
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(ErrorCode.CATEGORY_NAME_NOT_BLANK.getCode()));
    }

    @Test
    void testCreateCategory_duplicateName_returnsHttp400() throws Exception {
        saveCategory("Đồ Uống", CategoryType.DRINK);

        CategoryDto request = CategoryDto.builder()
                .name("Đồ Uống").type(CategoryType.DRINK).build();

        mockMvc.perform(post("/categories")
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(ErrorCode.CATEGORY_EXISTED.getCode()));
    }

    @Test
    void testCreateCategory_unauthenticated_returnsHttp401() throws Exception {
        CategoryDto request = CategoryDto.builder()
                .name("Món Chính").type(CategoryType.FOOD).build();

        mockMvc.perform(post("/categories")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void testCreateCategory_customerRole_returnsHttp401() throws Exception {
        CategoryDto request = CategoryDto.builder()
                .name("Món Chính").type(CategoryType.FOOD).build();

        mockMvc.perform(post("/categories")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_CUSTOMER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized());
    }

    // ─── LIST ALL ─────────────────────────────────────────────────────────────

    @Test
    void testListCategories_returnsHttp302AndAllItems() throws Exception {
        saveCategory("Đồ Ăn", CategoryType.FOOD);
        saveCategory("Đồ Uống", CategoryType.DRINK);
        saveCategory("Tráng Miệng", CategoryType.DESSERT);

        mockMvc.perform(get("/categories"))
                .andExpect(status().isFound())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result").isArray())
                .andExpect(jsonPath("$.result.length()").value(3));
    }

    @Test
    void testListCategories_emptyDb_returnsEmptyArray() throws Exception {
        mockMvc.perform(get("/categories"))
                .andExpect(status().isFound())
                .andExpect(jsonPath("$.result").isArray())
                .andExpect(jsonPath("$.result.length()").value(0));
    }

    // ─── GET ONE ──────────────────────────────────────────────────────────────

    @Test
    void testGetCategory_returnsHttp302AndCorrectData() throws Exception {
        CategoryEntity saved = saveCategory("Tráng Miệng", CategoryType.DESSERT);

        mockMvc.perform(get("/categories/{id}", saved.getCategoryId())
                        .with(jwt()))
                .andExpect(status().isFound())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result.name").value("Tráng Miệng"))
                .andExpect(jsonPath("$.result.type").value("DESSERT"))
                .andExpect(jsonPath("$.result.categoryId").value(saved.getCategoryId().toString()));
    }

    @Test
    void testGetCategory_notFound_returnsHttp404() throws Exception {
        mockMvc.perform(get("/categories/{id}", UUID.randomUUID())
                        .with(jwt()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(ErrorCode.CATEGORY_NOT_EXISTED.getCode()));
    }

    @Test
    void testGetCategory_unauthenticated_returnsHttp401() throws Exception {
        CategoryEntity saved = saveCategory("Tráng Miệng", CategoryType.DESSERT);

        mockMvc.perform(get("/categories/{id}", saved.getCategoryId()))
                .andExpect(status().isUnauthorized());
    }

    // ─── PARTIAL UPDATE ───────────────────────────────────────────────────────

    @Test
    void testPartialUpdate_returnsHttp200AndUpdatesDb() throws Exception {
        CategoryEntity saved = saveCategory("Tên Cũ", CategoryType.FOOD);

        CategoryDto request = CategoryDto.builder()
                .name("Tên Mới").type(CategoryType.DRINK).build();

        mockMvc.perform(patch("/categories/{id}", saved.getCategoryId())
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result.name").value("Tên Mới"))
                .andExpect(jsonPath("$.result.type").value("DRINK"));

        CategoryEntity updated = categoryRepository.findById(saved.getCategoryId()).orElseThrow();
        assert "Tên Mới".equals(updated.getName());
        assert CategoryType.DRINK.equals(updated.getType());
    }

    @Test
    void testPartialUpdate_onlyName_keepOldType() throws Exception {
        CategoryEntity saved = saveCategory("Gốc", CategoryType.DESSERT);

        CategoryDto request = CategoryDto.builder().name("Đã Đổi Tên").build();

        mockMvc.perform(patch("/categories/{id}", saved.getCategoryId())
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.name").value("Đã Đổi Tên"))
                .andExpect(jsonPath("$.result.type").value("DESSERT"));
    }

    @Test
    void testPartialUpdate_notFound_returnsHttp404() throws Exception {
        CategoryDto request = CategoryDto.builder().name("Tên Mới").build();

        mockMvc.perform(patch("/categories/{id}", UUID.randomUUID())
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(ErrorCode.CATEGORY_NOT_EXISTED.getCode()));
    }

    @Test
    void testPartialUpdate_unauthenticated_returnsHttp401() throws Exception {
        CategoryEntity saved = saveCategory("Bảo Vệ", CategoryType.FOOD);

        mockMvc.perform(patch("/categories/{id}", saved.getCategoryId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                CategoryDto.builder().name("Tên Mới").build())))
                .andExpect(status().isUnauthorized());
    }

    // ─── DELETE ───────────────────────────────────────────────────────────────

    @Test
    void testDeleteCategory_returnsHttp200AndRemovesFromDb() throws Exception {
        CategoryEntity saved = saveCategory("Sẽ Bị Xóa", CategoryType.FOOD);

        mockMvc.perform(delete("/categories/{id}", saved.getCategoryId())
                        .with(jwt().authorities(adminAuthority())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()));

        assert !categoryRepository.existsById(saved.getCategoryId());
    }

    @Test
    void testDeleteCategory_notFound_returnsHttp404() throws Exception {
        mockMvc.perform(delete("/categories/{id}", UUID.randomUUID())
                        .with(jwt().authorities(adminAuthority())))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(ErrorCode.CATEGORY_NOT_EXISTED.getCode()));
    }

    @Test
    void testDeleteCategory_unauthenticated_returnsHttp401() throws Exception {
        CategoryEntity saved = saveCategory("Bảo Vệ", CategoryType.FOOD);

        mockMvc.perform(delete("/categories/{id}", saved.getCategoryId()))
                .andExpect(status().isUnauthorized());

        assert categoryRepository.existsById(saved.getCategoryId());
    }

    // ─── FULL CRUD FLOW ───────────────────────────────────────────────────────

    @Test
    void testFullCrudFlow() throws Exception {
        CategoryDto createReq = CategoryDto.builder().name("Flow Test").type(CategoryType.FOOD).build();

        String createResponse = mockMvc.perform(post("/categories")
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        UUID createdId = UUID.fromString(
                objectMapper.readTree(createResponse).path("result").path("categoryId").asText()
        );

        mockMvc.perform(get("/categories/{id}", createdId).with(jwt()))
                .andExpect(status().isFound())
                .andExpect(jsonPath("$.result.name").value("Flow Test"));

        CategoryDto updateReq = CategoryDto.builder().name("Flow Test Updated").build();
        mockMvc.perform(patch("/categories/{id}", createdId)
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.name").value("Flow Test Updated"));

        mockMvc.perform(delete("/categories/{id}", createdId)
                        .with(jwt().authorities(adminAuthority())))
                .andExpect(status().isOk());

        mockMvc.perform(get("/categories/{id}", createdId).with(jwt()))
                .andExpect(status().isNotFound());
    }
}
