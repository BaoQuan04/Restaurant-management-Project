package com.project.restaurant.configuration;

import com.project.restaurant.domain.enumEntity.UserRole;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.oauth2.server.resource.OAuth2ResourceServerConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.util.matcher.AndRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final String[] PUBLIC_ENDPOINTS = {
            "/users", "/auth/token", "/auth/introspect", "/auth/logout", "/auth/google"
    };

    // GET endpoints cho phép truy cập không cần JWT (khách chưa đăng nhập vẫn xem được menu)
    // Lưu ý: pattern "/products/*" khớp 1 cấp path (vd. /products/{id}),
    //        "/products/category/*" khớp /products/category/{categoryId}
    private final String[] PUBLIC_UNAUTHORIZE_ENDPOINT = {
            "/products",             // GET /products?page=&size= — danh sách sản phẩm (có phân trang)
            "/categories",           // GET /categories — danh sách danh mục
            "/products/category/*",  // GET /products/category/{id} — lọc theo danh mục
            "/products/*",           // GET /products/{id} — chi tiết sản phẩm
            "/reviews",              // GET /reviews — danh sách đánh giá (hiển thị ở Homepage)
            "/reviews/*",            // GET /reviews/{id} — chi tiết đánh giá
            "/tables",               // GET /tables — sơ đồ bàn hiển thị cho khách chưa đăng nhập
            "/tables/*"              // GET /tables/{id}
    };

    // MoMo IPN callback: MoMo server gọi trực tiếp, không có JWT.
    // Bảo mật qua HMAC-SHA256 signature verification trong MomoPaymentServiceImpl.
    private final String[] MOMO_PUBLIC_ENDPOINTS = {
            "/payment/momo/ipn",
            "/payment/momo/return"
    };

    @Value("${cors.allowed-origins}")
    private String allowedOrigins;

    @Autowired
    private CustomJwtDecoder customJwtDecoder;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity httpSecurity){
      httpSecurity.authorizeHttpRequests(request ->{
          request.requestMatchers(HttpMethod.POST, PUBLIC_ENDPOINTS).permitAll()
                  .requestMatchers(HttpMethod.GET, PUBLIC_UNAUTHORIZE_ENDPOINT).permitAll()
                  // MoMo IPN (POST) và return URL (GET) — public, không cần JWT
                  .requestMatchers(HttpMethod.POST, "/payment/momo/ipn").permitAll()
                  .requestMatchers(HttpMethod.GET, "/payment/momo/return").permitAll()
                  // AI chatbot — public, không cần JWT
                  .requestMatchers(HttpMethod.POST, "/ai/chat").permitAll()
                  .anyRequest().authenticated();
      });

      httpSecurity.oauth2ResourceServer(oAuth2 ->
          oAuth2.jwt(JwtConfigurer ->
              JwtConfigurer
                      .decoder(customJwtDecoder)
                      .jwtAuthenticationConverter(jwtAuthenticationConverter()))
          );

      httpSecurity.csrf(AbstractHttpConfigurer::disable);
      httpSecurity.cors(Customizer.withDefaults());
      return httpSecurity.build();
    }

    @Bean
    PasswordEncoder passwordEncoder(){
        return new BCryptPasswordEncoder(10);
    }


    // Khai báo CorsConfigurationSource để httpSecurity.cors(Customizer.withDefaults())
    // tự động tìm và dùng bean này — Spring Security sẽ cho phép request từ các origin
    // được liệt kê trong biến môi trường CORS_ALLOWED_ORIGINS (ví dụ: Vercel FE URL).
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .toList();

        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    JwtAuthenticationConverter jwtAuthenticationConverter(){
        JwtGrantedAuthoritiesConverter converter = new JwtGrantedAuthoritiesConverter();

        converter.setAuthorityPrefix("ROLE_");
        converter.setAuthoritiesClaimName("scope");

        JwtAuthenticationConverter jwtConverter = new JwtAuthenticationConverter();
        jwtConverter.setJwtGrantedAuthoritiesConverter(converter);

        return jwtConverter;
    }
}
