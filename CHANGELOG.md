# 📋 CHANGELOG – Lịch Sử Chỉnh Sửa Dự Án Restaurant

> Ghi lại toàn bộ các thay đổi theo thứ tự thời gian.

---

## [2026-03-29] – Thiết lập kết nối FE-BE

### Backend (`restaurant/`)

#### `src/main/resources/application.properties`
- **Sửa:** `spring.datasource.username` từ `postgres` → `admin` → `postgres` (cuối cùng dùng user PostgreSQL cài sẵn trên máy)
- **Sửa:** `spring.datasource.password` từ `Admin` → `123`
- **Sửa:** `spring.datasource.url` thêm `?sslmode=disable` để tránh lỗi JDBC SSL
- **Thêm:** `spring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect` – bắt buộc với Hibernate 7 / Spring Boot 4
- **Thêm:** comment giải thích credentials

#### `pom.xml`
- **Xoá:** dependency `nimbus-jose-jwt` version `9.37.3` bị duplicate (giữ lại `9.48`)
  - Lỗi gốc: `'dependencies.dependency' must be unique` → Maven warning → build fail

#### `docker-compose.yml`
- **Sửa:** `POSTGRES_PASSWORD` từ `123` → `admin` (thử nghiệm)
- **Lưu ý:** Cuối cùng không dùng Docker DB nữa – kết nối thẳng vào PostgreSQL cài sẵn trên máy

#### `src/main/java/.../configuration/CorsConfig.java` *(file mới)*
- **Thêm:** Cấu hình CORS cho phép `http://localhost:5173` (frontend Vite) gọi API

---

### Frontend (`test_anti/`)

#### `vite.config.js`
- **Thêm:** Proxy `/api/*` → `http://localhost:8080` để tránh CORS và đơn giản hoá URL gọi API

#### `src/services/apiService.js` *(file mới)*
- **Thêm:** API client tập trung với Axios-style fetch wrapper
- **Bao gồm các nhóm:** `auth`, `categories`, `products`, `reviews`, `ingredients`
- **Tự động extract** phần `result` từ response `{ code, message, result }`
- **Đính kèm JWT token** từ `localStorage` vào header `Authorization: Bearer <token>`

#### `src/hooks/useApi.js` *(file mới)*
- **Thêm:** Custom React hooks dùng `apiService.js`, quản lý `loading` / `error` / `data`
- **Hooks có sẵn:** `useCategories()`, `useProducts()`, `useProduct(id)`, `useProductsByCategory(id)`, `useReviews()`, `useReviewsByProduct(id)`, `useIngredients()`

#### `src/pages/MenuPageWithApi.jsx` *(file mới)*
- **Thêm:** Demo page fetch dữ liệu thực từ API (thay thế mock data tĩnh)
- **Bao gồm:** CategoryTabs động từ API, ProductList fetch theo category, Spinner, ErrorBox

---

### Tài liệu

#### `HUONG_DAN_CHAY.md` *(file mới)*
- Hướng dẫn đầy đủ: Yêu cầu hệ thống, cách chạy DB/Backend/Frontend
- Liệt kê toàn bộ API endpoints (Auth, Users, Categories, Products, Reviews, Ingredients)
- Cấu trúc JSON request mẫu
- Bảng lỗi thường gặp & cách xử lý

#### `SEED_DATA.md` *(file mới)*
- Script `curl` để tạo dữ liệu mẫu: 10 nguyên liệu, 5 categories, 8 món ăn, 3 reviews
- Hướng dẫn lấy JWT token để dùng với các API có bảo mật

---

## [2026-04-12] – Fix lỗi khởi động

### Vấn đề gặp phải & giải pháp

| Lỗi | Nguyên nhân | Giải pháp |
|---|---|---|
| `Unable to determine Dialect` | Hibernate 7 không tự detect dialect | Thêm `spring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect` |
| `dependency must be unique` | `nimbus-jose-jwt` khai báo 2 lần trong `pom.xml` | Xoá bản `9.37.3`, giữ `9.48` |
| `password authentication failed` | Sai credentials DB | Khớp user/pass với PostgreSQL cài trên máy (`postgres/123`) |
| `Port 8080 already in use` | Tiến trình Spring Boot cũ chưa dừng | Kill process PID đang giữ port 8080 |
| Docker `pipe/dockerDesktopLinuxEngine` | Docker Desktop chưa khởi động | Mở Docker Desktop và chờ engine ready |

### Cấu hình cuối cùng (`application.properties`)
```properties
spring.datasource.url=jdbc:postgresql://localhost:5432/restaurant_db?sslmode=disable
spring.datasource.username=postgres
spring.datasource.password=123
spring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect
```

---

## [2026-04-12] – Fix lỗi tích hợp Order & Menu

### 🐛 Bug & Fix

#### `OrderController.java` – ModelMapper crash khi tạo Order
- **Lỗi:** `MergingCollectionConverter failed to convert java.util.ArrayList to java.util.List`
- **Nguyên nhân:** ModelMapper (`LOOSE` mode) không tự chuyển `ArrayList<OrderItemDto>` / `ArrayList<OrderTableDto>` sang kiểu entity tương ứng.
- **Cách sửa:** Tách `items` và `orderTables` ra khỏi DTO trước khi gọi `orderMapper.mapFrom()`, sau đó dựng thủ công từng entity và gán vào `OrderEntity`.

#### `OrderServiceImpl.java` – NullPointerException khi check `validToOrder`
- **Lỗi:** `Cannot invoke "Boolean.booleanValue()" because the return value of "getValidToOrder()" is null`
- **Nguyên nhân:** Code gốc dùng `!user.getValidToOrder()` — nếu field là `null` trong DB, Java không thể unbox `Boolean null` thành `boolean`.
- **Cách sửa:** Đổi sang `Boolean.FALSE.equals(user.getValidToOrder())` — an toàn với `null`.

---

### ⚠️ Lưu ý quan trọng – Luồng `validToOrder`

**File:** `OrderServiceImpl.java`

Trường `is_valid_to_order` (kiểu `Boolean`) trong bảng `users` kiểm soát việc user có được phép đặt hàng không.

**Luồng hoạt động:**

| Thời điểm | Giá trị `validToOrder` | Ý nghĩa |
|---|---|---|
| User mới tạo (chưa đặt) | `null` hoặc `true` | Được phép đặt hàng |
| Sau khi đặt hàng thành công | `false` | Bị khóa – chờ xử lý |
| Order chuyển sang `PREPARE` | `false` | Vẫn bị khóa |
| Order chuyển sang `PAID` | `true` | Mở khóa – được đặt lại |
| Order bị `CANCELLED` | `true` | Mở khóa – được đặt lại |

**Cơ chế mở khóa (trong code):**
- `handlePaid()` → `user.setValidToOrder(true)` + lưu DB
- `handleCancelled()` → `user.setValidToOrder(true)`

**Vấn đề khi test:**
Sau lần đặt hàng đầu tiên, `validToOrder` bị set thành `false` → không đặt được nữa cho đến khi order được chuyển sang `PAID` hoặc `CANCELLED`.

> **Workaround khi test:** Vào DB update thủ công `is_valid_to_order = NULL` hoặc `true` cho user, hoặc đổi status order sang `PAID` qua API:
> ```bash
> PATCH /orders/{orderId}/changeStatus
> Body: { "orderStatus": "PAID" }
> ```

---

### ⚠️ Lưu ý quan trọng – Bàn bị chiếm (`TABLE_IS_OCCUPIED`)

**File:** `OrderServiceImpl.java` – dòng kiểm tra `TableStatus.OCCUPIED`

Khi đặt hàng thành công, backend tự động set `tableStatus = OCCUPIED` cho bàn được chọn. Lần đặt hàng tiếp theo với cùng bàn đó sẽ bị chặn bởi:
```java
if (tableEntity.getTableStatus() == TableStatus.OCCUPIED) {
    throw new AppException(ErrorCode.TABLE_IS_OCCUPIED);
}
```

Bàn chỉ được giải phóng (set lại `AVAILABLE`) khi order tương ứng ở trạng thái `PAID` hoặc `CANCELLED` (qua `freeTables()`).

> **Workaround khi test:** Vào DB update thủ công `table_status = 'AVAILABLE'` cho bàn, hoặc PAID/CANCEL order cũ trước khi đặt mới.

---

## [2026-04-12] – Thêm khung đăng nhập trên Homepage

### Tổng quan
Thêm `LoginPanel` component hiển thị ở góc phải của hero section trang chủ, cho phép người dùng **đăng nhập** hoặc **đăng ký** tài khoản và kết nối với Backend.

---

### Các file đã tạo / chỉnh sửa

#### `src/components/LoginPanel.jsx` *(file mới)*
Component UI cho khung đăng nhập & đăng ký.

**Props:**
| Prop | Kiểu | Mô tả |
|---|---|---|
| `currentUser` | `string \| null` | Username đang đăng nhập. Nếu có → hiển thị avatar + nút logout |
| `onLoginSuccess(username)` | `function` | Callback sau khi login/register thành công |
| `onLogout()` | `function` | Callback khi nhấn nút đăng xuất |

**Tính năng:**
- Tab chuyển đổi **Đăng nhập / Đăng ký**
- Cập nhật tab Đăng ký: bổ sung thêm trường yêu cầu **Tên hiển thị** (`displayName`), **Email** (`email`), **Số điện thoại** (`phone`) để gửi lên BE.
- Validate form (trường rỗng, mật khẩu không khớp, độ dài)
- Hiển thị loading spinner khi đang gọi API
- Hiển thị thông báo lỗi inline từ backend
- Nút toggle ẩn/hiện mật khẩu
- Sau đăng ký → tự động đăng nhập luôn

#### `src/components/LoginPanel.css` *(file mới)*
CSS cho `LoginPanel`:
- Glassmorphism card trắng với box-shadow
- Tab switch animation
- Input focus glow màu xanh lá
- Spinner animation khi loading
- Hiển thị avatar initials khi đã đăng nhập
- Responsive: trên mobile panel xuống dưới hero content

#### `src/components/Navbar.jsx` & `Navbar.css` *(chỉnh sửa)*
- Tích hợp `LoginPanel` dưới dạng dropdown.
- Trạng thái chưa đăng nhập: Nút **Register / Login** (click mở `LoginPanel`).
- Trạng thái đã đăng nhập: Nút **Avatar + Username** (click mở menu Đăng xuất / Về trang chủ).

#### `src/pages/HomePage.jsx` & `HomePage.css` *(chỉnh sửa)*
- Đã gỡ bỏ `LoginPanel` cứng khỏi màn hình hero section để tập trung vào navbar.

#### `src/services/apiService.js` *(chỉnh sửa)*
Thêm nhóm `users`:
```js
api.users.register(username, password, displayName, email, phone, role)  // POST /users – public, không cần token
api.users.getMyInfo()                          // GET /users/myInfo – cần token
api.users.getAll()                             // GET /users – cần ADMIN
```

#### `src/App.jsx` *(chỉnh sửa)*
- Thêm `currentUser` state (username đang đăng nhập)
- Thêm `showToast(username)` helper: set `currentUser` + hiển thị toast 3s
- Thêm `handleLoginSuccess(username)` → gọi `showToast`
- Thêm `handleLogout()` → gọi `api.auth.logout()` + xóa `currentUser`
- Loại bỏ logic tự động đăng nhập khi load trang. Các route sẽ mặc định ở trạng thái chưa đăng nhập (`currentUser = null`) nếu không tìm thấy thẻ JWT.
- Cung cấp `currentUser`, `onLoginSuccess`, `onLogout` cho tất cả các View có chứa Component `Navbar`.

---

### Flow xác thực hoàn chỉnh

```
1. App khởi động
   ├─ Có token trong localStorage → decode JWT lấy username → set currentUser
   └─ Không có token → set currentUser = null (đã gỡ bỏ auto-login)

2. Navbar Header hiển thị Nút Đăng nhập / User Profile
   ├─ currentUser != null → hiển thị avatar + username (nhấn vào mở dropdown có nút Logout)
   └─ currentUser == null → hiển thị nút "Register / Login" (nhấn mở dropdown form Đăng nhập/Đăng ký)

3. Đăng nhập thành công
   └─ api.auth.login() → lưu JWT vào localStorage
      → onLoginSuccess(username) → set currentUser
      → hiển thị toast "Đã đăng nhập: [username]" (3 giây)
      → LoginPanel chuyển sang trạng thái "đã đăng nhập"

4. Đăng ký thành công
   └─ api.users.register() → api.auth.login() → onLoginSuccess()
      (tương tự bước 3)

5. Đăng xuất
   └─ api.auth.logout() → xóa JWT
      → setCurrentUser(null)
      → LoginPanel quay về form đăng nhập
```

---

*Cập nhật lần cuối: 2026-04-12*
