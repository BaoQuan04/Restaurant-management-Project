package com.project.restaurant.unit.service;

import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.domain.enumEntity.UserRole;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.UserRepository;
import com.project.restaurant.services.impl.UserServiceImpl;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class UserServiceImplTest {

    @Mock
    PasswordEncoder passwordEncoder;

    @Mock
    UserRepository userRepository;

    @InjectMocks
    UserServiceImpl userService;

    private static final String TEST_USER = "testuser";

    @BeforeEach
    void setUpSecurityContext() {
        Authentication auth = mock(Authentication.class);
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(auth);
        when(auth.getName()).thenReturn(TEST_USER);
        SecurityContextHolder.setContext(ctx);
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    // ─── CREATE USER ──────────────────────────────────────────────────────────────

    @Test
    void createUser_success_encodesPasswordAndSetsDefaults() {
        UserEntity input = UserEntity.builder()
                .userName("newuser").password("rawpass").email("a@b.com").phone("0901234567").build();
        UserEntity saved = UserEntity.builder()
                .userID(UUID.randomUUID()).userName("newuser").password("encoded")
                .role(UserRole.CUSTOMER).validToOrder(true).validToReserve(true).build();

        when(userRepository.existsByUserName("newuser")).thenReturn(false);
        when(userRepository.existsByEmail("a@b.com")).thenReturn(false);
        when(userRepository.existsByPhone("0901234567")).thenReturn(false);
        when(passwordEncoder.encode("rawpass")).thenReturn("encoded");
        when(userRepository.save(any())).thenReturn(saved);

        UserEntity result = userService.createUser(input);

        assertThat(result.getRole()).isEqualTo(UserRole.CUSTOMER);
        assertThat(result.getValidToOrder()).isTrue();
        assertThat(result.getValidToReserve()).isTrue();
        verify(passwordEncoder).encode("rawpass");
        verify(userRepository).save(any());
    }

    @Test
    void createUser_duplicateUserName_throwsUserExisted() {
        UserEntity input = UserEntity.builder()
                .userName("dup").email("x@y.com").phone("0900000001").build();
        when(userRepository.existsByUserName("dup")).thenReturn(true);

        assertThatThrownBy(() -> userService.createUser(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.USER_EXISTED));

        verify(userRepository, never()).save(any());
    }

    @Test
    void createUser_duplicateEmail_throwsEmailExisted() {
        UserEntity input = UserEntity.builder()
                .userName("unique").email("dup@x.com").phone("0900000002").build();
        when(userRepository.existsByUserName("unique")).thenReturn(false);
        when(userRepository.existsByEmail("dup@x.com")).thenReturn(true);

        assertThatThrownBy(() -> userService.createUser(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.EMAIL_EXISTED));

        verify(userRepository, never()).save(any());
    }

    @Test
    void createUser_duplicatePhone_throwsPhoneExisted() {
        UserEntity input = UserEntity.builder()
                .userName("u1").email("u1@x.com").phone("0900000003").build();
        when(userRepository.existsByUserName("u1")).thenReturn(false);
        when(userRepository.existsByEmail("u1@x.com")).thenReturn(false);
        when(userRepository.existsByPhone("0900000003")).thenReturn(true);

        assertThatThrownBy(() -> userService.createUser(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.PHONE_EXISTED));

        verify(userRepository, never()).save(any());
    }

    // ─── FIND ALL ─────────────────────────────────────────────────────────────────

    @Test
    void findAll_returnsAllUsers() {
        UserEntity u1 = UserEntity.builder().userID(UUID.randomUUID()).userName("a").build();
        UserEntity u2 = UserEntity.builder().userID(UUID.randomUUID()).userName("b").build();
        when(userRepository.findAll()).thenReturn(List.of(u1, u2));

        List<UserEntity> result = userService.findAll();

        assertThat(result).hasSize(2);
    }

    // ─── FIND ONE ─────────────────────────────────────────────────────────────────

    @Test
    void findOne_found_returnsEntity() {
        UUID id = UUID.randomUUID();
        UserEntity entity = UserEntity.builder().userID(id).userName("john").build();
        when(userRepository.findById(id)).thenReturn(Optional.of(entity));

        UserEntity result = userService.findOne(id);

        assertThat(result.getUserID()).isEqualTo(id);
    }

    @Test
    void findOne_notFound_throwsUserNotExisted() {
        UUID id = UUID.randomUUID();
        when(userRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> userService.findOne(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.USER_NOT_EXISTED));
    }

    // ─── IS EXISTS ────────────────────────────────────────────────────────────────

    @Test
    void isExists_existingId_returnsTrue() {
        UUID id = UUID.randomUUID();
        when(userRepository.existsById(id)).thenReturn(true);

        assertThat(userService.isExists(id)).isTrue();
    }

    @Test
    void isExists_missingId_returnsFalse() {
        UUID id = UUID.randomUUID();
        when(userRepository.existsById(id)).thenReturn(false);

        assertThat(userService.isExists(id)).isFalse();
    }

    // ─── FULL UPDATE ──────────────────────────────────────────────────────────────

    @Test
    void fullUpdate_found_encodesPasswordAndSaves() {
        UUID id = UUID.randomUUID();
        UserEntity input = UserEntity.builder()
                .userID(id).userName("updated").password("newraw").build();
        when(userRepository.existsById(id)).thenReturn(true);
        when(passwordEncoder.encode("newraw")).thenReturn("newencoded");
        when(userRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UserEntity result = userService.fullUpdate(id, input);

        assertThat(result.getRole()).isEqualTo(UserRole.CUSTOMER);
        verify(passwordEncoder).encode("newraw");
        verify(userRepository).save(any());
    }

    @Test
    void fullUpdate_notFound_throwsUserNotExisted() {
        UUID id = UUID.randomUUID();
        when(userRepository.existsById(id)).thenReturn(false);

        assertThatThrownBy(() -> userService.fullUpdate(id, new UserEntity()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.USER_NOT_EXISTED));
    }

    // ─── PARTIAL UPDATE ───────────────────────────────────────────────────────────

    @Test
    void partialUpdate_updatesDisplayName_fromSecurityContext() {
        UserEntity existingUser = UserEntity.builder()
                .userID(UUID.randomUUID()).userName(TEST_USER)
                .displayName("Old Name").email("old@x.com").build();
        UserEntity patch = UserEntity.builder().displayName("New Name").build();

        when(userRepository.findByUserName(TEST_USER)).thenReturn(existingUser);
        when(userRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UserEntity result = userService.partialUpdate(patch);

        assertThat(result.getDisplayName()).isEqualTo("New Name");
        assertThat(result.getEmail()).isEqualTo("old@x.com");
    }

    @Test
    void partialUpdate_updatesPassword_encodesNewPassword() {
        UserEntity existingUser = UserEntity.builder()
                .userID(UUID.randomUUID()).userName(TEST_USER).password("oldenc").build();
        UserEntity patch = UserEntity.builder().password("newraw").build();

        when(userRepository.findByUserName(TEST_USER)).thenReturn(existingUser);
        when(passwordEncoder.encode("newraw")).thenReturn("newenc");
        when(userRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UserEntity result = userService.partialUpdate(patch);

        assertThat(result.getPassword()).isEqualTo("newenc");
    }

    @Test
    void partialUpdate_userNotFoundInContext_throwsUserNotExisted() {
        when(userRepository.findByUserName(TEST_USER)).thenReturn(null);

        assertThatThrownBy(() -> userService.partialUpdate(new UserEntity()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.USER_NOT_EXISTED));
    }

    // ─── DELETE ───────────────────────────────────────────────────────────────────

    @Test
    void delete_success_callsDeleteById() {
        UUID id = UUID.randomUUID();
        when(userRepository.existsById(id)).thenReturn(true);

        userService.delete(id);

        verify(userRepository).deleteById(id);
    }

    @Test
    void delete_notFound_throwsUserNotExisted() {
        UUID id = UUID.randomUUID();
        when(userRepository.existsById(id)).thenReturn(false);

        assertThatThrownBy(() -> userService.delete(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.USER_NOT_EXISTED));

        verify(userRepository, never()).deleteById(any());
    }

    // ─── GET MY INFO ──────────────────────────────────────────────────────────────

    @Test
    void getMyInfo_success_returnsCurrentUser() {
        UserEntity user = UserEntity.builder()
                .userID(UUID.randomUUID()).userName(TEST_USER).displayName("Test").build();
        when(userRepository.existsByUserName(TEST_USER)).thenReturn(true);
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);

        UserEntity result = userService.getMyInfo();

        assertThat(result.getUserName()).isEqualTo(TEST_USER);
    }

    @Test
    void getMyInfo_notFound_throwsUserNotExisted() {
        when(userRepository.existsByUserName(TEST_USER)).thenReturn(false);

        assertThatThrownBy(() -> userService.getMyInfo())
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.USER_NOT_EXISTED));
    }
}
