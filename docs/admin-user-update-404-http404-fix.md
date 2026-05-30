# Khắc phục lỗi HTTP 404 khi Admin chỉnh sửa người dùng (PATCH /api/users/{userId})

Tài liệu này mô tả chi tiết quá trình phân tích nguyên nhân, đề xuất giải pháp, thay đổi mã nguồn và kết quả kiểm thử cho sự cố **HTTP 404 Not Found** xảy ra khi quản trị viên (Admin) thực hiện chỉnh sửa dữ liệu người dùng trên hệ thống.

---

## 1) Phân tích nguyên nhân gốc rễ (Root Cause Analysis)

### Hiện tượng
- Khi Admin bấm **Lưu** trên giao diện Admin để chỉnh sửa thông tin người dùng, trình duyệt gửi yêu cầu:

```http
PATCH /api/users/{userId}
```

- Tuy nhiên hệ thống trả về **HTTP 404 Not Found**.

### Nguyên nhân gốc rễ
Lỗi phát sinh do bất đồng bộ ánh xạ thuộc tính giữa **Entity** và **DTO** ở Backend (MapStruct tự ánh xạ theo tên thuộc tính, nhạy **case-sensitive**).

#### Naming mismatch: `userID` (Entity) vs `userId` (DTO)
- `UserEntity.java` (Entity, phía DB): khóa chính UUID được đặt tên là **`userID`** (chữ `D` viết hoa):

```java
@Id
@GeneratedValue(strategy = GenerationType.UUID)
@Column(name = "user_id")
private UUID userID;
```

- `UserDto.java` (DTO): ID đại diện người dùng đặt tên là **`userId`** (chữ `d` viết thường):

```java
private UUID userId;
```

#### Lỗi MapStruct tại `UserMapper.java`
Trong dự án sử dụng MapStruct, mapper ban đầu gần như rỗng:

```java
@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface UserMapper extends Mapper<UserEntity, UserDto> {
}
```

MapStruct chỉ tự động ánh xạ khi **tên thuộc tính trùng khớp hoàn toàn** (case-sensitive). Vì khác biệt `userID` vs `userId`, nên **MapStruct bỏ qua không ánh xạ**, dẫn tới:
- DTO luôn có `userId: null` khi map từ Entity sang DTO.

### Hệ quả trực tiếp
1. `GET /users` hoặc `GET /users/{id}` trả danh sách DTO trong đó **`userId` luôn null**.
2. Frontend khi “chuẩn hóa” user dùng hàm `getUserId(user)` tìm theo `user.userId` nhưng luôn null.
3. Khi Admin bấm lưu, frontend tạo request cập nhật dạng:
   - `PATCH /api/users/` (thiếu ID) hoặc
   - `PATCH /api/users/undefined` (ID undefined)
4. Spring Boot Gateway không tìm thấy endpoint khớp hoặc định dạng UUID sai ⇒ **HTTP 404 Not Found**.

---

## 2) Các thiếu sót đồng bộ thuộc tính (Additional DTO fields)

Bên cạnh lỗi ID, `UserDto` còn thiếu các thuộc tính đã tồn tại ở cơ sở dữ liệu, dẫn tới khi map ngược lại để cập nhật:
- `avatarUrl`: ảnh đại diện (thường lưu qua Cloudinary). Nếu thiếu ở DTO, ảnh dễ bị **phớt lờ** hoặc bị ghi thành **null**.
- `validToReserve`: quyền đặt bàn của khách hàng.

---

## 3) Giải pháp & quá trình triển khai

### Bước 1: Cấu hình ánh xạ tường minh trong `UserMapper.java`
Cập nhật mapper để chỉ định rõ cách map giữa `userID` (Entity) và `userId` (DTO).

```java
package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.UserDto;
import com.project.restaurant.domain.entities.UserEntity;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface UserMapper extends Mapper<UserEntity, UserDto> {

    @Override
    @Mapping(source = "userID", target = "userId")
    UserDto mapTo(UserEntity userEntity);

    @Override
    @Mapping(source = "userId", target = "userID")
    UserEntity mapFrom(UserDto userDto);
}
```

- `mapTo`: lấy `userID` từ Entity gán vào `userId` của DTO.
- `mapFrom`: lấy `userId` từ DTO (frontend gửi lên) gán vào `userID` của Entity để lưu xuống DB.

### Bước 2: Đồng bộ hóa cấu trúc dữ liệu trong `UserDto.java`
Thêm các field thiếu để dữ liệu truyền tải toàn vẹn.

```java
private Boolean validToOrder;

private Boolean validToReserve;

private String avatarUrl;

private UserRole role;
```

---

## 4) Sơ đồ luồng dữ liệu (Data Flow)

```mermaid
graph TD
  A[DB: users(user_id, ...)] -->|mapTo (Entity -> DTO)| B[UserDto: userId, validToReserve, avatarUrl, ...]
  B -->|API Response| C[Frontend Admin]
  C -->|Form Save| D[UserDto Payload (có userId hợp lệ)]
  D -->|mapFrom (DTO -> Entity)| E[Entity: userID, validToReserve, avatarUrl]
  E -->|save| A
```

---

## 5) Kết quả xác minh hệ thống (Testing)

### Kiểm thử API: `GET /users`
Kỳ vọng: DTO có `userId` đúng UUID (không null), đồng thời có các field đồng bộ.

Kết quả mẫu:

```json
{
  "code": 1000,
  "message": "Success",
  "result": [
    {
      "userId": "de68a4ca-fadd-4beb-a578-618ee2306f02",
      "userName": "customer_1",
      "displayName": "Customer 1 Updated",
      "email": "customer1@test.com",
      "phone": "0123456789",
      "validToOrder": true,
      "validToReserve": true,
      "avatarUrl": "http://example.com/avatar.jpg",
      "role": "CUSTOMER"
    }
  ]
}
```

### Kiểm thử API: `PATCH /users/{userId}`
Kỳ vọng: cập nhật thành công và phản hồi dữ liệu có đầy đủ các field.

Kết quả mẫu:

```json
{
  "code": 1000,
  "message": "Success",
  "result": {
    "userId": "de68a4ca-fadd-4beb-a578-618ee2306f02",
    "userName": "customer_1",
    "displayName": "Customer 1 Updated",
    "email": "customer1@test.com",
    "phone": "0123456789",
    "validToOrder": true,
    "validToReserve": true,
    "avatarUrl": "http://example.com/avatar.jpg",
    "role": "CUSTOMER"
  }
}
```

### Kiểm thử tự động: Unit/Integration
Chạy lệnh:

```bash
./mvnw.cmd test
```

Kết quả:
- `BUILD SUCCESS`
- `tests passed: 2/2`

---

## 6) Lỗi thường gặp & cách khắc phục (Troubleshooting)

### (1) HTTP 502 (Bad Gateway) hoặc trang Admin trống
**Hiện tượng**:
- Trang Admin trống, báo lỗi HTTP 502.
- Console có thể hiển thị lỗi kiểu: `Failed to load resource: the server responded with status of 502` khi gọi `/api/users` hoặc `/api/tables`.

**Nguyên nhân**:
- Backend Spring Boot (cổng 8080) chưa khởi động hoặc bị dừng.
- Vite proxy (5173) không chuyển tiếp được request tới backend 8080.

**Cách khắc phục**:
1. Mở terminal tại thư mục `restaurant`.
2. Khởi chạy backend:

```bash
./mvnw.cmd spring-boot:run
```

3. Đợi ~8–10 giây cho backend lên cổng 8080.
4. Quay lại trình duyệt và F5.

---

## 7) Khuyến nghị đặt tên để tránh tái phát lỗi
- Với bất kỳ Entity/DTO nào, hãy cố gắng **đồng nhất cách viết tên thuộc tính** (ví dụ: dùng cùng dạng `userId` giữa Entity và DTO).
- Nếu bắt buộc khác tên do chuẩn CSDL/JSON, luôn cấu hình MapStruct `@Mapping` tường minh.

