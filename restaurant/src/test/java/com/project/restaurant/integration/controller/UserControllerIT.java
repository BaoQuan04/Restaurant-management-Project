package com.project.restaurant.integration.controller;

import tools.jackson.databind.ObjectMapper;
import com.project.restaurant.domain.dto.UserDto;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.stream.StreamSupport;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class UserControllerIT {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    // Xóa chỉ user có userName bắt đầu "test" — giữ lại admin seed
    @BeforeEach
    void setUp() {
        StreamSupport.stream(userRepository.findAll().spliterator(), false)
                .filter(u -> u.getUserName() != null && u.getUserName().startsWith("test"))
                .forEach(userRepository::delete);
    }

    private UserDto validUserDto(String username) {
        return UserDto.builder()
                .userName(username)
                .password("password123")
                .displayName("Test User")
                .email(username + "@example.com")
                .phone("0901234567")
                .build();
    }

    private UserEntity saveTestUser(String username) {
        return userRepository.save(UserEntity.builder()
                .userName(username)
                .password(passwordEncoder.encode("password123"))
                .displayName("Test User")
                .email(username + "@example.com")
                .phone("0901234567")
                .build());
    }

    private static SimpleGrantedAuthority adminAuthority() {
        return new SimpleGrantedAuthority("ROLE_ADMIN");
    }

    private static SimpleGrantedAuthority customerAuthority() {
        return new SimpleGrantedAuthority("ROLE_CUSTOMER");
    }

    // ─── CREATE ───────────────────────────────────────────────────────────────

    @Test
    void testCreateUser_returnsHttp201AndPersists() throws Exception {
        UserDto request = validUserDto("testuser01");

        mockMvc.perform(post("/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()));

        assert userRepository.existsByUserName("testuser01");
    }

    @Test
    void testCreateUser_blankUserName_returns400() throws Exception {
        UserDto request = validUserDto("testblank");
        request.setUserName("");

        mockMvc.perform(post("/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(ErrorCode.USERNAME_NOT_BLANK.getCode()));
    }

    @Test
    void testCreateUser_duplicateUserName_returns400() throws Exception {
        saveTestUser("testduplicate");

        UserDto request = validUserDto("testduplicate");
        // email phải khác để không bị lỗi email unique
        request.setEmail("another@example.com");

        mockMvc.perform(post("/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(ErrorCode.USER_EXISTED.getCode()));
    }

    @Test
    void testCreateUser_publicEndpoint_returns201() throws Exception {
        // POST /users là public endpoint — không cần JWT
        UserDto request = validUserDto("testpublic01");

        mockMvc.perform(post("/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());
    }

    // ─── LIST USERS ───────────────────────────────────────────────────────────

    @Test
    void testListUsers_admin_returns200() throws Exception {
        mockMvc.perform(get("/users")
                        .with(jwt().authorities(adminAuthority())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result").isArray());
    }

    @Test
    void testListUsers_customer_returns401() throws Exception {
        mockMvc.perform(get("/users")
                        .with(jwt().authorities(customerAuthority())))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void testListUsers_unauthenticated_returns401() throws Exception {
        mockMvc.perform(get("/users"))
                .andExpect(status().isUnauthorized());
    }

    // ─── GET MY INFO ──────────────────────────────────────────────────────────

    @Test
    void testGetMyInfo_authenticated_returns200() throws Exception {
        saveTestUser("testmyinfo");

        mockMvc.perform(get("/users/myInfo")
                        .with(jwt()
                                .jwt(j -> j.subject("testmyinfo"))
                                .authorities(customerAuthority())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.result.userName").value("testmyinfo"));
    }
}
