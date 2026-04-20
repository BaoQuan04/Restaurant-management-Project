# 🍜 Hướng Dẫn Chạy Dự Án Restaurant

## Tổng Quan Kiến Trúc

```
test_connect_anti/
├── restaurant/          # Backend – Spring Boot 4 + PostgreSQL
└── test_anti/           # Frontend – React (Vite) + React Router
```

| Thành phần | Công nghệ | Port |
|---|---|---|
| Backend API | Spring Boot 4, Java 21, JPA | `8080` |
| Frontend | React 19, Vite 8, React Router 7 | `5173` |
| Database | PostgreSQL 16 | `5432` |

---

## Yêu Cầu Hệ Thống

| Công cụ | Phiên bản tối thiểu |
|---|---|
| Java JDK | 21 |
| Maven | 3.9+ (hoặc dùng `mvnw` có sẵn) |
| Node.js | 18+ |
| npm | 9+ |

---

## Bước 1 – Chuẩn Bị Database (PostgreSQL có sẵn trên máy)

Dự án đã được cấu hình để kết nối trực tiếp vào PostgreSQL cài sẵn trên máy bạn.

- **Username / Password:** `postgres` / `123` (Hoặc `postgre` tuỳ thiết lập pgAdmin của bạn)
- **Port:** `5432`
- **Database:** `restaurant_db`

> ⚠️ Đảm bảo bạn đã dùng pgAdmin hoặc psql để tạo một database rỗng tên là `restaurant_db` trước khi chạy Backend. Spring Boot sẽ tự động tạo bảng (tables) khi chạy.

---

## Bước 2 – Cấu Hình Backend

### File cấu hình: `restaurant/src/main/resources/application.properties`

```properties
spring.application.name=restaurant

# Kết nối PostgreSQL
spring.datasource.url=jdbc:postgresql://localhost:5432/restaurant_db
spring.datasource.username=admin
spring.datasource.password=123
spring.datasource.driver-class-name=org.postgresql.Driver

# JPA / Hibernate – tự động tạo/cập nhật bảng
spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=true
spring.jpa.properties.hibernate.format_sql=true

# JWT Secret Key (giữ nguyên hoặc thay bằng key của bạn)
jwt.signerKey=fa3ad108957f358803092fb50dd2712642d4bb26c67e4191972d22ac2a2a4ad2
```

### CORS – Cần thêm cấu hình CORS để Frontend kết nối được

Thêm file `CorsConfig.java` vào package `configuration/` (xem phần **Nối FE-BE** bên dưới).

---

## Bước 3 – Chạy Backend

> Mở terminal tại thư mục `restaurant/`

```bash
# Windows
mvnw.cmd spring-boot:run

# Mac/Linux
./mvnw spring-boot:run
```

Hoặc build JAR rồi chạy:
```bash
mvnw.cmd package -DskipTests
java -jar target/restaurant-0.0.1-SNAPSHOT.jar
```

✅ Backend thành công khi thấy log:
```
Started RestaurantApplication in X.XXX seconds
Tomcat started on port 8080
```

API base URL: `http://localhost:8080`

---

## Bước 4 – Chạy Frontend

> Mở terminal tại thư mục `test_anti/`

```bash
cd test_anti

# Cài dependencies (chỉ cần lần đầu)
npm install

# Khởi động dev server
npm run dev
```

✅ Frontend thành công khi thấy:
```
  VITE v8.x.x  ready in XXX ms
  ➜  Local:   http://localhost:5173/
```

Mở trình duyệt: `http://localhost:5173`

---

## Bước 5 – Seed Dữ Liệu Mẫu (Test FE-BE)

Sau khi cả backend lẫn database đã chạy, dùng file SQL hoặc các lệnh `curl` trong phần **Dữ Liệu Mẫu** ở cuối tài liệu này để tạo dữ liệu.

---

## Cấu Trúc API Backend

> Base URL: `http://localhost:8080`

### 🔐 Authentication
| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/auth/token` | Đăng nhập, lấy JWT |
| POST | `/auth/introspect` | Kiểm tra token hợp lệ |
| POST | `/auth/logout` | Đăng xuất |

### 👤 Users
| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/users` | Tạo user mới (public) |
| GET | `/users` | Danh sách users |
| GET | `/users/{userId}` | Chi tiết user |
| PUT | `/users/{userId}` | Cập nhật toàn bộ |
| PATCH | `/users/{userId}` | Cập nhật một phần |
| DELETE | `/users/{userId}` | Xoá user |

### 🏷️ Categories
| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/categories` | Tạo danh mục |
| GET | `/categories` | Danh sách danh mục |
| GET | `/categories/{categoryId}` | Chi tiết danh mục |
| PUT | `/categories/{categoryId}` | Sửa toàn bộ |
| PATCH | `/categories/{categoryId}` | Sửa một phần |
| DELETE | `/categories/{categoryId}` | Xoá danh mục |

### 🍜 Products (Món ăn)
| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/products/category/{categoryId}` | Tạo món ăn trong danh mục |
| GET | `/products` | Danh sách tất cả món ăn |
| GET | `/products/{productId}` | Chi tiết món ăn |
| GET | `/products/category/{categoryId}` | Món ăn theo danh mục |
| PUT | `/products/{productId}` | Sửa toàn bộ |
| PATCH | `/products/{productId}` | Sửa một phần |
| DELETE | `/products/{productId}` | Xoá món |

### ⭐ Reviews (Đánh giá)
| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/reviews/products/{productId}/users/{userId}` | Tạo đánh giá |
| GET | `/reviews` | Danh sách tất cả đánh giá |
| GET | `/reviews/{reviewId}` | Chi tiết đánh giá |
| GET | `/reviews/product/{productId}` | Đánh giá theo món |
| PUT | `/reviews/{reviewId}` | Sửa toàn bộ |
| PATCH | `/reviews/{reviewId}` | Sửa một phần |
| DELETE | `/reviews/{reviewId}` | Xoá đánh giá |

### 🧂 Ingredients (Nguyên liệu)
| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/ingredients` | Tạo nguyên liệu |
| GET | `/ingredients` | Danh sách nguyên liệu |
| GET | `/ingredients/{ingredientId}` | Chi tiết nguyên liệu |
| PUT | `/ingredients/{ingredientId}` | Sửa toàn bộ |
| PATCH | `/ingredients/{ingredientId}` | Sửa một phần |
| DELETE | `/ingredients/{ingredientId}` | Xoá nguyên liệu |

---

## Nối Frontend với Backend

### 1. Thêm CORS Config vào Backend

Tạo file mới: `restaurant/src/main/java/com/project/restaurant/configuration/CorsConfig.java`

```java
package com.project.restaurant.configuration;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

import java.util.List;

@Configuration
public class CorsConfig {
    @Bean
    public CorsFilter corsFilter() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of("http://localhost:5173"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return new CorsFilter(source);
    }
}
```

### 2. Cập nhật Vite để proxy API (xem `test_anti/vite.config.js`)

Sau khi thêm proxy, tất cả request `/api/*` từ frontend sẽ được chuyển tiếp đến backend `8080`.

---

## Enum Reference

### ProductUnit
```
PLATE | BOWL | CUP | BOTTLE | PIECE | PORTION
```

### ProductStatus
```
AVAILABLE | OUT_OF_STOCK
```

### CategoryType
```
FOOD | DRINK | DESSERT
```

---

## Cấu Trúc JSON

### Request: Tạo Category
```json
{
  "name": "Phở",
  "type": "FOOD"
}
```

### Request: Tạo Product (POST `/products/category/{categoryId}`)
```json
{
  "name": "Phở Đặc Biệt",
  "unitName": "BOWL",
  "status": "AVAILABLE",
  "imageUrl": "/pho_dac_biet.png",
  "price": 120000,
  "description": "Phở bò đặc sản với nước dùng hầm 24 tiếng",
  "productIngredients": [
    {
      "ingredient": { "ingredientId": "<uuid-nguyên-liệu>" },
      "requiredAmount": 200.0
    }
  ]
}
```

### Request: Tạo Ingredient
```json
{
  "name": "Xương bò",
  "quantity": 500
}
```

### Request: Tạo Review (POST `/reviews/products/{productId}/users/{userId}`)
```json
{
  "title": "Tuyệt vời!",
  "comment": "Phở ngon nhất mà tôi từng ăn, nước dùng đậm đà.",
  "imageUrl": null
}
```

---

## Lỗi Thường Gặp & Cách Xử Lý

| Lỗi | Nguyên nhân | Cách sửa |
|---|---|---|
| `Connection refused 5432` | PostgreSQL chưa chạy | Mở PostgreSQL Server hoặc pgAdmin trên Windows của bạn |
| `database "restaurant_db" does not exist` | DB chưa được tạo | Mở pgAdmin, tạo database tên `restaurant_db` |
| `Access denied for user 'postgres'` | Sai credentials DB | Khớp user/pass trong `application.properties` theo PostgreSQL trên máy bạn |
| `CORS policy blocked` | Backend chưa có CORS config | Thêm `CorsConfig.java` như hướng dẫn |
| `401 Unauthorized` | Thiếu JWT token | Đăng nhập qua `/auth/token` trước |
| Port `5173` đã dùng | Vite conflict | Thêm `--port 3000` vào `npm run dev` |
| Port `8080` đã dùng | Backend conflict | Thêm `server.port=8081` vào `application.properties` |

---

## Kiểm Tra Nhanh (Health Check)

```bash
# Test backend đang chạy (cần JWT token hoặc dùng public endpoint)
curl -X POST http://localhost:8080/auth/token \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "admin"}'

# Lấy danh sách categories (sau khi có token)
curl http://localhost:8080/categories \
  -H "Authorization: Bearer <your-token>"
```

---

> 📁 Dữ liệu mẫu và script seed xem file `SEED_DATA.md` trong cùng thư mục.
