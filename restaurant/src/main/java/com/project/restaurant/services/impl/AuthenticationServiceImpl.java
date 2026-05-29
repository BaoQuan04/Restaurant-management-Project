package com.project.restaurant.services.impl;

import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.project.restaurant.domain.dto.request.AuthenticationRequest;
import com.project.restaurant.domain.dto.request.GoogleLoginRequest;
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
import com.project.restaurant.services.AuthenticationService;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.text.ParseException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

@Service
@Slf4j
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AuthenticationServiceImpl implements AuthenticationService {

     UserRepository userRepository;
     InvalidedTokenRepository invalidedTokenRepository;
     RestTemplate restTemplate; // [Google Login] dùng để gọi Google tokeninfo API

     @NonFinal
    @Value("${jwt.signerKey}")
    String SIGNER_KEY;

    // [Google Login] Client ID từ Google Cloud Console, dùng để verify audience của idToken
    @NonFinal
    @Value("${google.client-id}")
    String GOOGLE_CLIENT_ID;

    @Override
    public AuthenticationResponse authenticate(AuthenticationRequest request) {

        var userEntity = userRepository.findByUserName(request.getUserName());

        if(userEntity == null){
            throw new AppException(ErrorCode.USER_NOT_EXISTED);
        }

        PasswordEncoder passwordEncoder = new BCryptPasswordEncoder(10);

        boolean authenticated = passwordEncoder.matches(request.getPassword(), userEntity.getPassword());

        if(!authenticated){
            throw new AppException(ErrorCode.UNAUTHENTICATED);
        }

        var token = generateToken(userEntity);

        return AuthenticationResponse.builder()
                .token(token)
                .authenticated(true)
                .build();

    }

    @Override
    public IntrospectResponse introspect(IntrospectRequest request)
            throws JOSEException, ParseException {
        var token = request.getToken(); //lay token
        boolean isValid = true;

        try{
            verifyToken(token);
        }catch (Exception e){
            isValid = false;
        }

        return IntrospectResponse.builder()
                .valid(isValid)
                .build();
    }

    @Override
    public void logout(LogoutRequest request) throws ParseException, JOSEException {
        var signToken = verifyToken(request.getToken());

        String jit = signToken.getJWTClaimsSet().getJWTID();
        Date expiryTime = signToken.getJWTClaimsSet().getExpirationTime();

        InvalidatedToken invalidatedToken = InvalidatedToken.builder()
                .Id(jit)
                .expiryTime(expiryTime)
                .build();

        invalidedTokenRepository.save(invalidatedToken);
    }

    private SignedJWT verifyToken(String token)
            throws JOSEException, ParseException {
        JWSVerifier verifier = new MACVerifier(SIGNER_KEY.getBytes()); //kiem dinh token

        SignedJWT signedJWT = SignedJWT.parse(token); //chuyen token thanh java object

        Date expiryTime = signedJWT.getJWTClaimsSet().getExpirationTime();

        var verified = signedJWT.verify(verifier);

        if(!verified || expiryTime.before(new Date())){
            throw  new AppException(ErrorCode.UNAUTHENTICATED);
        }

        if(invalidedTokenRepository.existsById(signedJWT.getJWTClaimsSet().getJWTID())){
            throw new AppException(ErrorCode.UNAUTHENTICATED);
        }

        return signedJWT;
    }

    // [Google Login] Xác thực idToken từ Google, tìm/tạo user, trả về JWT nội bộ
    @Override
    public AuthenticationResponse loginWithGoogle(GoogleLoginRequest request) {
        Map<String, Object> googleInfo = verifyGoogleIdToken(request.getIdToken());

        String googleId  = (String) googleInfo.get("sub");
        String email     = (String) googleInfo.get("email");
        String name      = (String) googleInfo.getOrDefault("name", email);
        String avatarUrl = (String) googleInfo.get("picture");

        UserEntity user = userRepository.findByGoogleId(googleId);

        if (user == null) {
            user = userRepository.findByEmail(email);
            if (user != null) {
                // Email trùng với tài khoản thường → liên kết googleId vào tài khoản đó
                user.setGoogleId(googleId);
                user.setAvatarUrl(avatarUrl);
                userRepository.save(user);
            } else {
                // Tài khoản mới hoàn toàn — userName đặt bằng email (luôn unique qua Google)
                user = UserEntity.builder()
                        .googleId(googleId)
                        .email(email)
                        .displayName(name)
                        .avatarUrl(avatarUrl)
                        .userName(email)
                        .role(UserRole.CUSTOMER)
                        .validToOrder(true)
                        .validToReserve(true)
                        .build();
                userRepository.save(user);
            }
        }

        return AuthenticationResponse.builder()
                .token(generateToken(user))
                .authenticated(true)
                .build();
    }

    // [Google Login] Gọi Google tokeninfo endpoint để verify idToken; kiểm tra aud + email_verified
    @SuppressWarnings("unchecked")
    private Map<String, Object> verifyGoogleIdToken(String idToken) {
        String url = "https://oauth2.googleapis.com/tokeninfo?id_token=" + idToken;
        try {
            Map<String, Object> response = restTemplate.getForObject(url, Map.class);

            if (response == null || !response.containsKey("sub")) {
                throw new AppException(ErrorCode.UNAUTHENTICATED);
            }

            // Đảm bảo token được cấp cho đúng app này, không phải app Google khác
            if (!GOOGLE_CLIENT_ID.equals(response.get("aud"))) {
                throw new AppException(ErrorCode.UNAUTHENTICATED);
            }

            // Chỉ chấp nhận tài khoản Google đã xác thực email
            if (!"true".equals(String.valueOf(response.get("email_verified")))) {
                throw new AppException(ErrorCode.UNAUTHENTICATED);
            }

            return response;
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            log.error("Google token verification failed: {}", e.getMessage());
            throw new AppException(ErrorCode.UNAUTHENTICATED);
        }
    }

    private String generateToken(UserEntity user){
        JWSHeader header = new JWSHeader(JWSAlgorithm.HS512);

        JWTClaimsSet jwtClaimsSet = new JWTClaimsSet.Builder()
                .subject(user.getUserName())
                .issuer("devteria.com")
                .issueTime(new Date())
                .expirationTime(new Date(
                        Instant.now().plus(24, ChronoUnit.HOURS)
                                .toEpochMilli()
                ))
                .jwtID(UUID.randomUUID().toString())
                .claim("scope", user.getRole())
                .build();

        Payload payload = new Payload(jwtClaimsSet.toJSONObject());

        JWSObject jwsObject = new JWSObject(header, payload);

        try{
            jwsObject.sign(new MACSigner(SIGNER_KEY.getBytes()));
            return jwsObject.serialize();
        }
        catch (JOSEException e){
            log.error("Cannot create token", e);
            throw new RuntimeException(e);
        }
    }
}
