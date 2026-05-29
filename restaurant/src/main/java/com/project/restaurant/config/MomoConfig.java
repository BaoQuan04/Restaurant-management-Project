package com.project.restaurant.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * Config MoMo Payment Gateway.
 * Các giá trị được bind từ application.properties với prefix "momo".
 * Sandbox credentials sẵn có để test, thay bằng production credentials khi deploy.
 */
@Data
@Configuration
@ConfigurationProperties(prefix = "momo")
public class MomoConfig {

    /** Partner code cấp bởi MoMo (MOMO trong sandbox) */
    private String partnerCode;

    /** Access key cấp bởi MoMo */
    private String accessKey;

    /** Secret key dùng để tạo chữ ký HMAC-SHA256 */
    private String secretKey;

    /** URL endpoint API của MoMo (sandbox hoặc production) */
    private String endpoint;

    /** URL redirect sau khi user thanh toán xong (trang kết quả frontend) */
    private String redirectUrl;

    /** URL webhook nhận IPN callback từ MoMo (phải là public URL) */
    private String ipnUrl;

    /** Loại request thanh toán (payWithMethod cho nhiều phương thức) */
    private String requestType;
}
