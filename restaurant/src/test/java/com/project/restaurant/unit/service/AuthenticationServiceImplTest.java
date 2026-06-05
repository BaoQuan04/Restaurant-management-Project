package com.project.restaurant.unit.service;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.JWSObject;
import com.nimbusds.jose.Payload;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.project.restaurant.domain.dto.request.AuthenticationRequest;
import com.project.restaurant.domain.dto.request.IntrospectRequest;
import com.project.restaurant.domain.dto.request.LogoutRequest;
import com.project.restaurant.domain.dto.response.AuthenticationResponse;
import com.project.restaurant.domain.dto.response.IntrospectResponse;
import com.project.restaurant.domain.entities.InvalidatedToken;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.domain.enumEntity.UserRole;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.InvalidedTokenRepository;
import com.project.restaurant.repositories.UserRepository;
import com.project.restaurant.services.impl.AuthenticationServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AuthenticationServiceImplTest {

    @Mock
    UserRepository userRepository;

    @Mock
    InvalidedTokenRepository invalidedTokenRepository;

    @Mock
    RestTemplate restTemplate;

    @InjectMocks
    AuthenticationServiceImpl authService;

    private static final String SIGNER_KEY =
            "fa3ad108957f358803092fb50dd2712642d4bb26c67e4191972d22ac2a2a4ad2";
    private static final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(10);

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(authService, "SIGNER_KEY", SIGNER_KEY);
        ReflectionTestUtils.setField(authService, "GOOGLE_CLIENT_ID", "test-client-id");
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────────

    private String createValidJwt(String username) throws Exception {
        JWSHeader header = new JWSHeader(JWSAlgorithm.HS512);
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject(username)
                .jwtID(UUID.randomUUID().toString())
                .expirationTime(new Date(Instant.now().plus(1, ChronoUnit.HOURS).toEpochMilli()))
                .build();
        JWSObject jws = new JWSObject(header, new Payload(claims.toJSONObject()));
        jws.sign(new MACSigner(SIGNER_KEY.getBytes()));
        return jws.serialize();
    }

    private String createExpiredJwt(String username) throws Exception {
        JWSHeader header = new JWSHeader(JWSAlgorithm.HS512);
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject(username)
                .jwtID(UUID.randomUUID().toString())
                .expirationTime(new Date(Instant.now().minus(1, ChronoUnit.HOURS).toEpochMilli()))
                .build();
        JWSObject jws = new JWSObject(header, new Payload(claims.toJSONObject()));
        jws.sign(new MACSigner(SIGNER_KEY.getBytes()));
        return jws.serialize();
    }

    // ─── AUTHENTICATE ─────────────────────────────────────────────────────────────

    @Test
    void authenticate_success_returnsTokenAndAuthenticated() {
        String rawPassword = "secret123";
        String hashed = encoder.encode(rawPassword);

        UserEntity user = UserEntity.builder()
                .userID(UUID.randomUUID()).userName("alice")
                .password(hashed).role(UserRole.CUSTOMER).build();

        when(userRepository.findByUserName("alice")).thenReturn(user);

        AuthenticationRequest request = new AuthenticationRequest();
        request.setUserName("alice");
        request.setPassword(rawPassword);

        AuthenticationResponse response = authService.authenticate(request);

        assertThat(response.isAuthenticated()).isTrue();
        assertThat(response.getToken()).isNotBlank();
    }

    @Test
    void authenticate_userNotFound_throwsUserNotExisted() {
        when(userRepository.findByUserName("ghost")).thenReturn(null);

        AuthenticationRequest request = new AuthenticationRequest();
        request.setUserName("ghost");
        request.setPassword("pass");

        assertThatThrownBy(() -> authService.authenticate(request))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.USER_NOT_EXISTED));
    }

    @Test
    void authenticate_wrongPassword_throwsUnauthenticated() {
        String hashed = encoder.encode("correctPass");
        UserEntity user = UserEntity.builder()
                .userName("bob").password(hashed).role(UserRole.CUSTOMER).build();

        when(userRepository.findByUserName("bob")).thenReturn(user);

        AuthenticationRequest request = new AuthenticationRequest();
        request.setUserName("bob");
        request.setPassword("wrongPass");

        assertThatThrownBy(() -> authService.authenticate(request))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.UNAUTHENTICATED));
    }

    // ─── INTROSPECT ───────────────────────────────────────────────────────────────

    @Test
    void introspect_validToken_returnsValid() throws Exception {
        String token = createValidJwt("alice");
        when(invalidedTokenRepository.existsById(any())).thenReturn(false);

        IntrospectResponse response = authService.introspect(new IntrospectRequest(token));

        assertThat(response.isValid()).isTrue();
    }

    @Test
    void introspect_expiredToken_returnsInvalid() throws Exception {
        String token = createExpiredJwt("alice");

        IntrospectResponse response = authService.introspect(new IntrospectRequest(token));

        assertThat(response.isValid()).isFalse();
    }

    @Test
    void introspect_blacklistedToken_returnsInvalid() throws Exception {
        String token = createValidJwt("alice");
        when(invalidedTokenRepository.existsById(any())).thenReturn(true);

        IntrospectResponse response = authService.introspect(new IntrospectRequest(token));

        assertThat(response.isValid()).isFalse();
    }

    @Test
    void introspect_malformedToken_returnsInvalid() throws Exception {
        IntrospectResponse response = authService.introspect(new IntrospectRequest("not.a.valid.jwt"));

        assertThat(response.isValid()).isFalse();
    }

    // ─── LOGOUT ───────────────────────────────────────────────────────────────────

    @Test
    void logout_validToken_savesInvalidatedToken() throws Exception {
        String token = createValidJwt("alice");
        when(invalidedTokenRepository.existsById(any())).thenReturn(false);

        authService.logout(new LogoutRequest(token));

        verify(invalidedTokenRepository).save(any(InvalidatedToken.class));
    }

    @Test
    void logout_expiredToken_throwsUnauthenticated() throws Exception {
        String token = createExpiredJwt("alice");

        assertThatThrownBy(() -> authService.logout(new LogoutRequest(token)))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.UNAUTHENTICATED));

        verify(invalidedTokenRepository, never()).save(any());
    }

    @Test
    void logout_alreadyBlacklistedToken_throwsUnauthenticated() throws Exception {
        String token = createValidJwt("alice");
        when(invalidedTokenRepository.existsById(any())).thenReturn(true);

        assertThatThrownBy(() -> authService.logout(new LogoutRequest(token)))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.UNAUTHENTICATED));

        verify(invalidedTokenRepository, never()).save(any());
    }
}
