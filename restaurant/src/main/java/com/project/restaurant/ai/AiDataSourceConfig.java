package com.project.restaurant.ai;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.jdbc.autoconfigure.DataSourceProperties;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.RestTemplate;

import javax.sql.DataSource;
import java.time.Duration;

@Configuration
public class AiDataSourceConfig {

    // ── Primary datasource (spring.datasource.*) ─────────────────────────
    // Phải khai báo tường minh vì Spring Boot DataSourceAutoConfiguration
    // sẽ back-off khi phát hiện bất kỳ DataSource bean nào trong context.
    // Dùng DataSourceProperties để URL được translate đúng sang HikariCP.jdbcUrl.

    @Bean
    @Primary
    @ConfigurationProperties(prefix = "spring.datasource")
    public DataSourceProperties primaryDataSourceProperties() {
        return new DataSourceProperties();
    }

    @Bean
    @Primary
    public DataSource primaryDataSource(
            @Qualifier("primaryDataSourceProperties") DataSourceProperties props) {
        return props.initializeDataSourceBuilder().build();
    }

    // ── AI read-only datasource (ai.datasource.*) ─────────────────────────

    @Bean("aiDataSourceProperties")
    @ConfigurationProperties(prefix = "ai.datasource")
    public DataSourceProperties aiDataSourceProperties() {
        return new DataSourceProperties();
    }

    @Bean("aiDataSource")
    public DataSource aiDataSource(
            @Qualifier("aiDataSourceProperties") DataSourceProperties props) {
        return props.initializeDataSourceBuilder().build();
    }

    @Bean("aiJdbcTemplate")
    public JdbcTemplate aiJdbcTemplate(@Qualifier("aiDataSource") DataSource ds) {
        return new JdbcTemplate(ds);
    }

    // ── RestTemplate để gọi OpenAI API ────────────────────────────────────

    @Bean("openAiRestTemplate")
    public RestTemplate openAiRestTemplate() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(30));
        return new RestTemplate(factory);
    }
}
