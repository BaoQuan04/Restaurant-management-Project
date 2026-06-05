package com.project.restaurant.integration.controller;

import tools.jackson.databind.ObjectMapper;
import com.project.restaurant.domain.dto.IngredientDto;
import com.project.restaurant.domain.entities.IngredientEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.IngredientRepository;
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
class IngredientControllerIT {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private IngredientRepository ingredientRepository;

    @BeforeEach
    void setUp() {
        ingredientRepository.deleteAll();
    }

    private IngredientEntity saveIngredient(String name, double qty) {
        return ingredientRepository.save(
                IngredientEntity.builder().name(name).quantity(qty).build()
        );
    }

    private static SimpleGrantedAuthority adminAuthority() {
        return new SimpleGrantedAuthority("ROLE_ADMIN");
    }

    // ─── CREATE ───────────────────────────────────────────────────────────────

    @Test
    void testCreate_returnsHttp201AndPersists() throws Exception {
        IngredientDto request = IngredientDto.builder().name("Thịt Bò").quantity(100.0).build();

        mockMvc.perform(post("/ingredients")
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result.name").value("Thịt Bò"))
                .andExpect(jsonPath("$.result.ingredientId").isNotEmpty());

        assert ingredientRepository.existsByName("Thịt Bò");
    }

    @Test
    void testCreate_blankName_returns400() throws Exception {
        IngredientDto request = IngredientDto.builder().name("").quantity(100.0).build();

        mockMvc.perform(post("/ingredients")
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(ErrorCode.INGREDIENT_NAME_NOT_BLANK.getCode()));
    }

    @Test
    void testCreate_unauthenticated_returns401() throws Exception {
        IngredientDto request = IngredientDto.builder().name("Thịt Bò").quantity(100.0).build();

        mockMvc.perform(post("/ingredients")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void testCreate_customerRole_returns401() throws Exception {
        IngredientDto request = IngredientDto.builder().name("Thịt Bò").quantity(100.0).build();

        mockMvc.perform(post("/ingredients")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_CUSTOMER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized());
    }

    // ─── LIST ─────────────────────────────────────────────────────────────────

    @Test
    void testList_returns200AndAllItems() throws Exception {
        saveIngredient("Thịt Bò", 100.0);
        saveIngredient("Tôm", 50.0);

        mockMvc.perform(get("/ingredients"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result").isArray())
                .andExpect(jsonPath("$.result.length()").value(2));
    }

    @Test
    void testList_emptyDb_returns200() throws Exception {
        mockMvc.perform(get("/ingredients"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").isArray())
                .andExpect(jsonPath("$.result.length()").value(0));
    }

    // ─── GET ONE ──────────────────────────────────────────────────────────────

    @Test
    void testGetOne_returns200() throws Exception {
        IngredientEntity saved = saveIngredient("Thịt Bò", 100.0);

        mockMvc.perform(get("/ingredients/{ingredientId}", saved.getIngredientId())
                        .with(jwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result.name").value("Thịt Bò"))
                .andExpect(jsonPath("$.result.ingredientId").value(saved.getIngredientId().toString()));
    }

    @Test
    void testGetOne_notFound_returns404() throws Exception {
        mockMvc.perform(get("/ingredients/{ingredientId}", UUID.randomUUID())
                        .with(jwt()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(ErrorCode.INGREDIENT_NOT_EXISTED.getCode()));
    }

    // ─── PARTIAL UPDATE ───────────────────────────────────────────────────────

    @Test
    void testPartialUpdate_returns200AndUpdatesDb() throws Exception {
        IngredientEntity saved = saveIngredient("Tên Cũ", 50.0);

        IngredientDto request = IngredientDto.builder().name("Tên Mới").quantity(200.0).build();

        mockMvc.perform(patch("/ingredients/{ingredientId}", saved.getIngredientId())
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result.name").value("Tên Mới"));

        IngredientEntity updated = ingredientRepository.findById(saved.getIngredientId()).orElseThrow();
        assert "Tên Mới".equals(updated.getName());
        assert 200.0 == updated.getQuantity();
    }

    @Test
    void testPartialUpdate_unauthenticated_returns401() throws Exception {
        IngredientEntity saved = saveIngredient("Bảo Vệ", 50.0);

        mockMvc.perform(patch("/ingredients/{ingredientId}", saved.getIngredientId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                IngredientDto.builder().name("Tên Mới").quantity(1.0).build())))
                .andExpect(status().isUnauthorized());
    }

    // ─── DELETE ───────────────────────────────────────────────────────────────

    @Test
    void testDelete_returns204AndRemovesFromDb() throws Exception {
        IngredientEntity saved = saveIngredient("Sẽ Bị Xóa", 10.0);

        mockMvc.perform(delete("/ingredients/{ingredientId}", saved.getIngredientId())
                        .with(jwt().authorities(adminAuthority())))
                .andExpect(status().isNoContent())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()));

        assert !ingredientRepository.existsById(saved.getIngredientId());
    }

    @Test
    void testDelete_unauthenticated_returns401() throws Exception {
        IngredientEntity saved = saveIngredient("Bảo Vệ", 10.0);

        mockMvc.perform(delete("/ingredients/{ingredientId}", saved.getIngredientId()))
                .andExpect(status().isUnauthorized());

        assert ingredientRepository.existsById(saved.getIngredientId());
    }

    // ─── FULL CRUD FLOW ───────────────────────────────────────────────────────

    @Test
    void testFullCrudFlow() throws Exception {
        IngredientDto createReq = IngredientDto.builder().name("Flow Ingredient").quantity(100.0).build();

        String createResponse = mockMvc.perform(post("/ingredients")
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        UUID createdId = UUID.fromString(
                objectMapper.readTree(createResponse).path("result").path("ingredientId").asText()
        );

        // Read
        mockMvc.perform(get("/ingredients/{ingredientId}", createdId).with(jwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.name").value("Flow Ingredient"));

        // Patch
        IngredientDto updateReq = IngredientDto.builder().name("Flow Updated").quantity(200.0).build();
        mockMvc.perform(patch("/ingredients/{ingredientId}", createdId)
                        .with(jwt().authorities(adminAuthority()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.name").value("Flow Updated"));

        // Delete
        mockMvc.perform(delete("/ingredients/{ingredientId}", createdId)
                        .with(jwt().authorities(adminAuthority())))
                .andExpect(status().isNoContent());

        // Verify 404
        mockMvc.perform(get("/ingredients/{ingredientId}", createdId).with(jwt()))
                .andExpect(status().isNotFound());
    }
}
