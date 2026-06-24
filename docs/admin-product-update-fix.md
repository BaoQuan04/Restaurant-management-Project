# Sửa lỗi Admin chỉnh sửa món ăn (HTTP 405 Method Not Allowed) và Lỗi tải lên hình ảnh từ máy

## Bối cảnh

Khi truy cập vào trang Admin quản lý thực đơn (Admin Menu Management) và thực hiện chỉnh sửa một món ăn:
1. **Lỗi HTTP 405:** Sau khi nhấn **"Xác nhận"**, hệ thống báo lỗi trong console: `Failed to load resource: the server responded with a status of 405 (Method Not Allowed) :5173/api/products/...`.
2. **Lỗi tải ảnh cục bộ:** Ngoài việc dán link ảnh web, khi admin chọn tải ảnh lên từ máy tính (nút "Thay hình ảnh"), dữ liệu Base64 tạo ra từ file ảnh được gửi lên backend nhưng không lưu được và xảy ra lỗi cơ sở dữ liệu.

## Nguyên nhân

### 1. Đối với lỗi HTTP 405
- **Mapping PUT bị ẩn (commented out):** Trong file [ProductController.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/controller/ProductController.java), handler `@PutMapping(path = "/products/{productId}")` bị comment.
- **Kiểm tra sự tồn tại sai logic:** Trong file [ProductServiceImpl.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/services/impl/ProductServiceImpl.java), phương thức `fullUpdate` kiểm tra sản phẩm bằng `existsByName`. Khi sửa đổi tên món, logic này sẽ ném lỗi `PRODUCT_NOT_EXISTED` thay vì tìm kiếm theo ID (`existsById`).
- **Thiếu ánh xạ dữ liệu:** Không thiết lập lại mối quan hệ của sản phẩm với danh mục và công thức nguyên liệu trong phương thức cập nhật.

### 2. Đối với lỗi không nhận được ảnh tải lên từ máy
- **Độ rộng cột dữ liệu quá nhỏ:** Trong file [ProductEntity.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/domain/entities/ProductEntity.java), trường `imageUrl` được khai báo dạng `@Column(name = "image_url")` mặc định map thành cột `VARCHAR(255)` trong cơ sở dữ liệu PostgreSQL. Khi tải ảnh cục bộ lên, Frontend mã hóa ảnh thành chuỗi Base64 dài (vài trăm KB). PostgreSQL từ chối lưu vì chuỗi này vượt quá giới hạn 255 ký tự.
- **Thiếu kiểm tra kích thước file:** Frontend không có bước kiểm soát kích thước file được chọn, dẫn tới việc gửi các payload quá lớn không cần thiết lên server.

### 3. Lỗi Bean Validation (HV000030)
- **Sử dụng sai annotation ràng buộc:** Trong file [ProductDto.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/domain/dto/ProductDto.java), các trường không phải kiểu dữ liệu String như `Long price`, các Enums `ProductUnit unitName`, `ProductStatus status` và `List<ProductIngredientDto> productIngredients` đều sử dụng annotation `@NotBlank`.
- **Hệ quả:** `@NotBlank` chỉ hỗ trợ kiểm tra kiểu dữ liệu chuỗi (`CharSequence`). Việc dùng nó cho các kiểu số, enum hay danh sách sẽ ném ra lỗi khởi tạo validator tại runtime `HV000030: No validator could be found for constraint 'jakarta.validation.constraints.NotBlank'` ngay khi kích hoạt kiểm thử ràng buộc (Bean Validation).

## Đã sửa ở đâu

### 1. Mở lại và bảo mật endpoint PUT ở Backend

File: [ProductController.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/controller/ProductController.java)

Đã mở comment cho handler `@PutMapping(path = "/products/{productId}")` và bảo mật bằng quyền admin `@PreAuthorize("hasAnyRole('ADMIN')")`.

### 2. Sửa logic cập nhật trong ProductService

File: [ProductServiceImpl.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/services/impl/ProductServiceImpl.java)

Đã cập nhật phương thức `fullUpdate` để:
- Kiểm tra sự tồn tại của sản phẩm theo ID (`existsById`).
- Lấy thông tin danh mục thực tế từ cơ sở dữ liệu để đảm bảo tính toàn vẹn dữ liệu.
- Thiết lập lại mối quan hệ ngược từ nguyên liệu trong công thức tới sản phẩm (`item.setProduct(productEntity)`).

### 3. Cập nhật kiểu cột `image_url` sang `TEXT` trên database

File: [ProductEntity.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/domain/entities/ProductEntity.java)

Đã sửa đổi annotation của trường `imageUrl` để Hibernate biết kiểu mong muốn là `TEXT`:

```java
    @Column(name = "image_url", nullable = false, columnDefinition = "TEXT")
    private String imageUrl;
```

> **Lưu ý quan trọng:** Hibernate `ddl-auto=update` **không tự động thay đổi kiểu cột đã tồn tại** trong database (ví dụ: từ `VARCHAR(255)` → `TEXT`). Do đó, cần có bước migration thủ công bên dưới.

### 4. Tạo `DatabaseMigration` để ALTER TABLE khi khởi động

File: [DatabaseMigration.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/configuration/DatabaseMigration.java) (**MỚI**)

Tạo một Spring `@Component` implements `CommandLineRunner` để tự động chạy lệnh SQL migration khi ứng dụng khởi động:

```java
@Component
public class DatabaseMigration implements CommandLineRunner {
    // Kiểm tra kiểu cột image_url trong information_schema
    // Nếu đang là character varying → ALTER TABLE products ALTER COLUMN image_url TYPE TEXT
}
```

- Kiểm tra `information_schema.columns` trước khi chạy để tránh chạy thừa.
- An toàn để khởi động nhiều lần — nếu cột đã là `TEXT`, migration bỏ qua.
- Log kết quả rõ ràng qua SLF4J.

### 5. Thêm kiểm tra định dạng và giới hạn kích thước ảnh tải lên ở Frontend

File: [AdminMenuManagement.jsx](file:///d:/project/test_connect_anti_test_cart/test_anti/src/pages/AdminPage/AdminMenuManagement.jsx)

Trong component `DishModal` tại phương thức `handleFileChange`, đã bổ sung:
- Kiểm tra file có phải định dạng ảnh hay không (`file.type.startsWith('image/')`).
- Giới hạn kích thước file ảnh tối đa là **1MB** (`file.size > 1024 * 1024`) nhằm tránh truyền tải payload quá tải.

### 6. Sửa đổi các annotation ràng buộc trong ProductDto

File: [ProductDto.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/domain/dto/ProductDto.java)

Đã thay thế `@NotBlank` bằng các annotation phù hợp hơn với kiểu dữ liệu của các trường:
- `@NotNull` cho `Long price`, `ProductUnit unitName` và `ProductStatus status`.
- `@NotEmpty` cho `List<ProductIngredientDto> productIngredients`.
- Nhập thêm (import) thư viện `jakarta.validation.constraints.NotNull` và `jakarta.validation.constraints.NotEmpty`.

## Đã kiểm chứng

- **Biên dịch phía Backend:** Đã chạy thử nghiệm quá trình biên dịch toàn bộ dự án backend:
  ```powershell
  .\mvnw.cmd compile
  ```
  Kết quả: **BUILD SUCCESS** (Biên dịch thành công mà không có lỗi cú pháp).
- **Migration database thành công:** Khi khởi động, `DatabaseMigration` đã tự động chạy:
  ```
  [DatabaseMigration] Đã chuyển đổi cột image_url từ character varying sang TEXT thành công.
  ```
  Điều này xác nhận cột `image_url` đã được đổi từ `VARCHAR(255)` sang `TEXT` trong PostgreSQL.
- **Khởi chạy ứng dụng:** Sau khi chạy lại, ảnh upload từ máy (Base64 data URL) có thể được lưu vào cơ sở dữ liệu mà không còn lỗi `value too long for type character varying(255)`.
- **Xác thực API:** Không còn xảy ra lỗi cấu hình validator `HV000030` khi gửi yêu cầu lưu món ăn. Yêu cầu cập nhật và tạo mới hoạt động ổn định.

