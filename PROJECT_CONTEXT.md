# Viet Green Restaurant — Project Context

> **Cập nhật:** 2026-05-24 | **Branch hiện tại:** user-fe

---

## Tổng quan

Ứng dụng full-stack quản lý **đặt món / đặt bàn nhà hàng** tên **Viet Green Restaurant**.

| Thành phần | Công nghệ | Thư mục |
|---|---|---|
| **Backend** | Spring Boot 4 (Java 21), PostgreSQL, JWT HS512 | `restaurant/` |
| **Frontend** | React 19 + Vite 8 | `test_anti/` |

**Chi tiết flow đầy đủ của BE:** xem `FLOW.md`

---

## 1. Backend — `restaurant/`

### Tech Stack

| Thư viện / Công cụ | Phiên bản / Ghi chú |
|---|---|
| Spring Boot | `4.0.3` |
| Java | 21 |
| PostgreSQL | port 5432, DB `restaurant_db` |
| Spring Data JPA + Hibernate | 7.x |
| Spring Security OAuth2 Resource Server | JWT **HS512** |
| Nimbus JOSE+JWT | `9.48` |
| BCrypt | strength 10 |
| MapStruct | mapper interfaces |
| Lombok | latest |
| Build Tool | Maven |
| Payment | MoMo Sandbox |

### Cấu hình (`application.properties`)

```properties
spring.datasource.url=jdbc:postgresql://localhost:5432/restaurant_db?sslmode=disable
spring.datasource.username=postgres
spring.datasource.password=123
spring.jpa.hibernate.ddl-auto=update
spring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect
jwt.signerKey=fa3ad108957f358803092fb50dd2712642d4bb26c67e4191972d22ac2a2a4ad2

momo.partnerCode=...
momo.accessKey=...
momo.secretKey=...
momo.endpoint=...
momo.redirectUrl=http://localhost:5173/...
momo.ipnUrl=<ngrok-url>/payment/momo/ipn   ← cần ngrok khi test local
```

### Cấu trúc Package

```
com.project.restaurant/
├── RestaurantApplication.java
├── configuration/
│   ├── ApplicationInitConfig.java   # Khởi tạo admin + bàn + table types khi start
│   ├── CorsConfig.java              # Cho phép http://localhost:5173
│   ├── CustomJwtDecoder.java        # Kiểm tra token có bị blacklist chưa
│   ├── MapperConfig.java            # Bean MapStruct
│   └── SecurityConfig.java         # Spring Security + OAuth2 Resource Server
├── config/
│   └── MomoConfig.java              # MoMo SDK config từ application.properties
├── controller/                      # 11 controllers
├── domain/
│   ├── dto/                         # 45+ Request/Response DTOs
│   ├── entities/                    # 15 JPA entities
│   └── enumEntity/                  # 10 enums
├── exception/                       # AppException, ErrorCode (140+ codes), GlobalExceptionHandler
├── mapper/                          # MapStruct mapper interfaces
├── repositories/                    # 15 Spring Data JPA repositories
├── scanner/                         # ReservationScanner: scheduled NO_SHOW detection
└── services/
    ├── *.java                       # Service interfaces
    └── impl/                        # Implementations
```

### Entities (15)

| Entity | Table | Mô tả |
|---|---|---|
| `UserEntity` | users | User với role, `validToOrder`, `validToReserve` |
| `CategoryEntity` | categories | Danh mục món ăn (FOOD/DRINK/DESSERT) |
| `ProductEntity` | products | Món ăn (giá, ảnh, mô tả, status) |
| `IngredientEntity` | ingredients | Nguyên liệu tồn kho |
| `ProductIngredientEntity` | recipes | Công thức: Product ↔ Ingredient + requiredAmount |
| `OrderEntity` | orders | Đơn hàng |
| `OrderItemEntity` | order_items | Chi tiết item trong order |
| `OrderTableEntity` | order_table | Mapping: order ↔ table |
| `TableEntity` | tables | Bàn (AVAILABLE / OCCUPIED / RESERVED) |
| `TableTypeEntity` | table_type | Loại bàn: STANDARD(1.0) / SPECIAL(1.1) / VIP(1.2) — `additionalFee` là **hệ số nhân** (không phải %) |
| `ReservationEntity` | reservation | Đặt bàn trước |
| `ReservationTableEntity` | reservation_table | Mapping: reservation ↔ table |
| `TransactionEntity` | transactions | Giao dịch thanh toán (CASH / MOMO) |
| `ReviewEntity` | reviews | Đánh giá |
| `InvalidatedToken` | invalid_tokens | Blacklist JWT đã logout (key: jti) |

### Controllers & Endpoints

| Controller | Base Path | Endpoints chính |
|---|---|---|
| `AuthenticationController` | `/auth` | `POST /token`, `POST /logout`, `POST /introspect` |
| `UserController` | `/users` | `POST /` (đăng ký), `GET /myInfo`, `GET /` (ADMIN), `PATCH /` |
| `CategoryController` | `/categories` | CRUD |
| `ProductController` | `/products` | CRUD, `GET /category/{id}` |
| `IngredientController` | `/ingredients` | CRUD |
| `OrderController` | `/orders` | `POST /`, `GET /my`, `GET /{id}`, `PATCH /{id}/changeStatus` |
| `OrderItemController` | `/orderItem` | `POST /order/{orderId}/product/{productId}` |
| `ReviewController` | `/reviews` | CRUD |
| `TableController` | `/tables` | `GET /`, `GET /{id}`, `PATCH /{id}` |
| `TableTypeController` | `/tableTypes` | `GET /`, `GET /{id}`, `PATCH /{id}` |
| `ReservationController` | `/reservations` | `POST /`, `GET /my`, `GET /table?tableName=&date=`, `PATCH /{id}` |
| `TransactionController` | `/transactions` | `GET /order/{orderId}`, `GET /my` |
| `PaymentController` | `/payment/momo` | `POST /initiate`, `POST /ipn` (webhook), `GET /return` |

### Security Model

```
Public (không cần JWT):
  POST  /users                ← đăng ký
  POST  /auth/token           ← đăng nhập
  POST  /auth/introspect      ← kiểm tra token
  POST  /auth/logout          ← đăng xuất
  GET   /products             ← xem thực đơn
  GET   /categories           ← xem danh mục (public)
  POST  /payment/momo/ipn    ← MoMo IPN callback (HMAC verified)
  GET   /payment/momo/return  ← MoMo redirect URL

Yêu cầu JWT:
  Tất cả endpoint còn lại → Bearer token trong Authorization header

Role-based (@PreAuthorize tại method level):
  ROLE_ADMIN    → quản lý user, duyệt reservation, xem tất cả orders, CRUD sản phẩm
  ROLE_CUSTOMER → đặt món, đặt bàn, xem lịch sử cá nhân, hủy reservation
```

- **JWT:** HS512, TTL = 1 giờ, claims: `sub` (username), `scope` (role), `jti` (UUID)
- **Blacklist:** `InvalidatedToken` table — `CustomJwtDecoder` check mỗi request
- **CORS:** Origin `http://localhost:5173`, credentials enabled

---

## 2. Business Logic Quan Trọng

### 2.1 Flag `validToOrder`

Kiểm soát user có được tạo đơn hàng không.

| Trạng thái | Có thể đặt? |
|---|---|
| `true` hoặc `null` | ✅ |
| `false` | ❌ Đang có order chưa xử lý |

- Tạo order thành công → `false`
- Order `PAID` → `true` ✅
- Order `CANCELLED` → `true` ⚠️ **BUG: không gọi `userRepository.save()`**

### 2.2 Flag `validToReserve`

Kiểm soát user có được đặt bàn không.

| Trạng thái | Có thể đặt bàn? |
|---|---|
| `true` hoặc `null` | ✅ |
| `false` | ❌ Đang có reservation chưa hoàn tất |

- Tạo reservation → `false`
- `CANCELLED` → `true` ⚠️ **BUG: dirty check, không persist**
- `NO_SHOW` → `true` ✅ (scanner save riêng)
- `COMPLETED` → `true` ✅ (qua handlePaid)

### 2.3 TableStatus

| Status | Ý nghĩa | Khi nào set |
|---|---|---|
| `AVAILABLE` | Bàn trống | Khởi tạo, order PAID/CANCELLED, NO_SHOW |
| `OCCUPIED` | Đang có order | Tạo order |
| `RESERVED` | Đã đặt trước | ⚠️ **KHÔNG BAO GIỜ ĐƯỢC SET — BUG** |

### 2.4 Reservation State Machine

```
createReservation()  [validToReserve: true → false]
        │
        ▼
    PENDING ─────────────────── CANCELLED  [validToReserve = true ⚠️ dirty check]
        │
        ▼ (Admin PATCH)
    CONFIRMED ───────────────── NO_SHOW    [scanner 15ph, validToReserve=true, TableStatus=AVAILABLE]
        │
        ▼ (Admin PATCH)
    ARRIVED
        │
        ▼ (Order PAID → handlePaid → updateReservationCOMPLETEIfPresent)
    COMPLETED   [validToReserve=true, TableStatus=AVAILABLE, checkOutTime=now]
```

### 2.5 Order State Machine

```
createOrder()  [validToOrder: true → false, ingredients deducted, TableStatus=OCCUPIED]
        │
        ▼
    PENDING ─────────────────── CANCELLED  [ingredients returned, tables freed]
        │
        ▼ (Admin PATCH)
    PREPARE ─────────────────── CANCELLED
        │            │
        │(CASH)      │(MOMO)
        │            ▼
        │     AWAITING_PAYMENT ← initiate MoMo
        │            │
        │            ▼ (IPN callback)
        └────────► PAID  [validToOrder=true, tables freed, reservation → COMPLETED if ARRIVED]
```

### 2.6 Tính tổng tiền Order

```
totalPrice = Σ(item.price × item.quantity) × tableType.additionalFee
```

- `additionalFee` là **hệ số nhân** (multiplier), không phải phần trăm: `1.0` = không phụ phí, `1.1` = +10%, `0.9` = -10%
- Backend tính và lưu vào `OrderEntity.totalPrice` — frontend gửi `totalPrice: 0` và `priceInPurchase: 0`, backend **bỏ qua hoàn toàn** và tự fetch giá từ DB
- `tableFee` khởi tạo `0.0` tại `OrderServiceImpl:92` — nếu loop không chạy (vòng lặp bàn rỗng) sẽ ra kết quả `0đ` (đã có guard check nhưng là code smell)
- Nếu nhiều bàn → lấy fee của **bàn đầu tiên** (bug tiềm ẩn khi order nhiều loại bàn khác nhau)
- **Frontend hiển thị breakdown** tại `TestTablePage` — tạm tính / phụ phí bàn / tổng cộng; phần trăm suy ngược từ `(order.totalPrice / confirmedTotal - 1) × 100`

### 2.7 MoMo Payment

- `POST /payment/momo/initiate` → trả về `{ payUrl, deeplink, qrCodeUrl }`
- IPN URL phải public → dùng **ngrok** khi test local
- Bảo mật IPN: HMAC-SHA256 signature verification
- `momoOrderId` = `originalOrderId + "_" + timestamp` (để extract orderId từ callback)
- Khi MoMo fail: tạo TransactionEntity mới (PENDING), order giữ trạng thái cũ

### 2.8 Ingredient Inventory

- Mỗi Product có danh sách `ProductIngredient` (công thức, trong bảng `recipes`)
- Tạo order → deduct `requiredAmount × quantity` từ mỗi Ingredient
- Cancel order → hoàn trả về kho
- Nếu kho không đủ → `AppException(INGREDIENT_NOT_ENOUGH)`, order không được tạo

---

## 3. Khởi tạo dữ liệu mặc định

Chạy khi app start (`ApplicationInitConfig.java`):

```
Admin user:  username=admin, password=admin, role=ADMIN

TableTypes:
  STANDARD → additionalFee = 1.0
  SPECIAL  → additionalFee = 1.1
  VIP      → additionalFee = 1.2

20 bàn:
  N-01 đến N-07: STANDARD, 4 slots
  N-08, N-09:    STANDARD, 8 slots
  S-01 đến S-05: SPECIAL, 8 slots
  V-01 đến V-04: VIP, 8 slots
  V-05, V-06:    VIP, 4 slots
```

---

## 4. Frontend — `test_anti/`

### Tech Stack

| Thư viện | Phiên bản |
|---|---|
| React | `19.2.4` |
| Vite | `8.0.1` |
| React Router DOM | `7.13.1` |
| HTTP Client | Native `fetch` qua `apiService.js` |
| Styling | Vanilla CSS (per-component) |

### Cấu trúc `src/`

```
src/
├── App.jsx                    # Root: routing + auth state + cart state
├── main.jsx                   # Entry point (BrowserRouter wrapper)
├── services/
│   └── apiService.js          # Centralized API client
├── components/
│   ├── Navbar.jsx             # Header + login dropdown
│   ├── LoginPanel.jsx         # Form đăng nhập / đăng ký
│   ├── Cart.jsx               # Sidebar giỏ hàng
│   ├── CategoryTabs.jsx       # Tab lọc danh mục + search
│   ├── FoodCard.jsx           # Card món ăn trong menu
│   ├── FoodDetail.jsx         # Modal chi tiết món + reviews
│   └── TableBookingModal.jsx  # Modal đặt bàn + timeline; toàn bộ label tiếng Việt; hiển thị chiết khấu/phụ phí bàn
└── pages/
    ├── HomePage.jsx           # Trang chủ
    ├── AllReviews.jsx         # Trang tất cả đánh giá
    ├── ReservationPage.jsx    # Sơ đồ bàn (click → TableBookingModal)
    ├── ProfilePage.jsx        # Thông tin cá nhân + lịch sử đặt bàn
    └── TestTablePage.jsx      # Dev tool: test luồng đầy đủ cho bàn N-01
```

### Routing (`App.jsx`)

| Route | Component | Ghi chú |
|---|---|---|
| `/` | `HomePageRoute` | Trang chủ |
| `/menu` | `MenuPageRoute` | Thực đơn từ API |
| `/menu/:itemId` | `DetailPageRoute` | Chi tiết món + reviews |
| `/menu/:itemId/reviews` | `ReviewsPageRoute` | Tất cả reviews của món |
| `/reservation` | `ReservationPageRoute` | Sơ đồ bàn + đặt bàn |
| `/profile` | `ProfilePageRoute` | Thông tin cá nhân |
| `/table/:tableName` | `TestTablePage` | Dev tool end-to-end theo tên bàn (vd `/table/N-01`) |
| `*` | `HomePageRoute` | Fallback |

### Cart Component (`Cart.jsx`)

Props:

| Prop | Kiểu | Mô tả |
|---|---|---|
| `items` | array | Danh sách cart items |
| `onOrder` | function | Gọi khi nhấn nút submit |
| `orderLoading` | boolean | Disabled nút khi đang gửi request |
| `hasOrder` | boolean | `true` → label "Thêm vào đơn"; `false` → "Tạo đơn hàng" |
| `orderLocked` | boolean | `true` → disabled + label "Đơn không nhận thêm món" |
| `tables` | array | Danh sách bàn (từ `api.tables.getAll()`); hiện dropdown khi truyền vào |
| `selectedTableId` | string | Bàn đang chọn |
| `onTableChange` | function | Callback khi đổi bàn |

### Navbar Component (`Navbar.jsx`)

Props mở rộng:

| Prop | Kiểu | Mô tả |
|---|---|---|
| `tabs` | array | Khi truyền vào, render tab buttons thay nav links. Mỗi tab: `{label, active, badge?, onClick}` |
| `links` | array | Override nav links mặc định (khi không dùng `tabs`) |

**Ưu tiên:** `tabs` > `links` > `navLinks` mặc định.

### API Service (`apiService.js`)

- **Base URL:** `/api` → Vite proxy → `http://localhost:8080`
- **Auth:** JWT lưu tại `localStorage['jwt_token']`
- **Auto-logout:** Nhận `401` → xóa token → `window.location.reload()`
- **Response format BE:** `{ code, message, result }` → chỉ trả về `result`
- **Lưu ý login:** BE nhận field `userName` (chữ N hoa), không phải `username`

**Tất cả methods:**

```js
api.auth.login(username, password)          // POST /auth/token → lưu JWT
api.auth.logout()                           // POST /auth/logout + xóa JWT

api.users.register(username, password, displayName, email, phone, role?)
api.users.getMyInfo()                       // GET /users/myInfo
api.users.getAll()                          // GET /users (ADMIN)

api.categories.getAll() / .getById(id) / .create(data) / .patch(id, data) / .delete(id)

api.products.getAll() / .getById(id) / .getByCategory(categoryId)
api.products.create(categoryId, data) / .patch(id, data) / .delete(id)

api.reviews.getAll() / .getById(id) / .getByProduct(productId)
api.reviews.create(productId, userId, data) / .patch(id, data) / .delete(id)

api.ingredients.getAll() / .getById(id) / .create(data) / .update(id, data) / .patch(id, data) / .delete(id)

api.orders.getAll()                         // GET /orders (ADMIN)
api.orders.getMy()                          // GET /orders/my
api.orders.getById(id)
api.orders.create(payload)
api.orders.changeStatus(id, status)         // PATCH /orders/{id}/changeStatus {orderStatus}

api.tables.getAll()                         // GET /tables

api.reservations.getMyReservations()        // GET /reservations/my
api.reservations.getAll()                   // GET /reservations (ADMIN)
api.reservations.getById(id)
api.reservations.getByTableAndDate(tableName, date)  // GET /reservations/table?...
api.reservations.create(payload)
api.reservations.changeStatus(id, status)   // PATCH /reservations/{id} {reservationStatus}
api.reservations.cancel(id)                 // shorthand → changeStatus CANCELLED
api.reservations.update(id, data)

api.transactions.getByOrder(orderId)        // GET /transactions/order/{id}
api.transactions.getMy()                    // GET /transactions/my

api.payment.momo.initiate(orderId)          // POST /payment/momo/initiate → { payUrl }
```

### useCart Hook (`App.jsx`)

State dùng chung cho tất cả route có cart:

- `cartItems`, `addToCart`, `removeFromCart`, `changeQty`, `clearCart`, `totalCount`
- `cartOpen`, `setCartOpen`
- `allTables` — fetch từ `api.tables.getAll()` khi mount
- `selectedTableId`, `setSelectedTableId` — bàn user chọn trong Cart dropdown

`placeOrder()`: kiểm tra `selectedTableId` rồi gọi `api.orders.create()`. Không gửi `transactions` trong payload. Đã fix hardcode UUID (Bug #10 đã giải quyết).

### Auth Flow (App.jsx)

```
App mount
├── Có JWT trong localStorage → decode JWT payload → lấy sub → setCurrentUser(username)
└── Không có JWT → currentUser = null

Đăng nhập thành công:
└── api.auth.login() → lưu JWT → setCurrentUser → toast 3 giây

Đăng xuất:
└── api.auth.logout() + localStorage.removeItem('jwt_token') + setCurrentUser(null)
```

### ProfilePage

Hai tab: **Thông tin cá nhân** và **Lịch sử đặt bàn**

- **Info tab:** hiển thị user info (email, phone, role), preview 3 reservation gần nhất
- **History tab:** danh sách toàn bộ reservation với badge status, nút Hủy bàn / Chi tiết / Đặt lại
- **EditProfileModal:** form sửa displayName/email/phone — ⚠️ **TODO: chưa gọi API** (chỉ update state local)
- **ReservationDetailModal:** chi tiết reservation + danh sách món đã đặt
- **Cancel flow:** `api.reservations.cancel(id)` → optimistic update state

### TestTablePage (`/table/:tableName`)

Dev tool end-to-end cho **bất kỳ bàn nào** (vd `/table/N-01`). Chỉ hoạt động khi đăng nhập.

**Luồng:**
1. Tự động load bàn và tìm reservation `CONFIRMED` hoặc `ARRIVED` đang diễn ra hôm nay cho bàn đó.
2. Nếu reservation là `ARRIVED` → tự động fetch và load order đang mở (`PENDING/PREPARE/AWAITING_PAYMENT`) gắn với bàn.
3. Tab **Thực đơn:** chọn món → thêm vào cart local (mọi trạng thái đều dùng `addToCart` local).
4. **Floating checkout button (✓):** xác nhận → `handleThanhToan()` → 2 nhánh:
   - **Chưa có order:** `api.orders.create(...)` → set reservation `ARRIVED` → chuyển tab Info
   - **Đã có order (PENDING/PREPARE):** gọi `api.orderItems.addToOrder()` từng món → refresh order
5. Tab **Thông tin bàn** — 2 cột:
   - Cột trái: danh sách món đã đặt (`order.items`) + breakdown tổng tiền (tạm tính → phụ phí bàn → tổng cộng)
   - Cột phải: thông tin reservation + card **Thanh toán**
6. **Card Thanh toán** (hiện khi có order):
   - `PENDING` → nút ▶ Bắt đầu nấu + ✕ Hủy đơn
   - `PREPARE` → chip CASH / MoMo → nút thanh toán tương ứng + ✕ Hủy đơn
   - `AWAITING_PAYMENT` → link MoMo + nút ↺ Kiểm tra trạng thái
   - `PAID` → banner thành công (reservation → COMPLETED tự động qua BE)
   - `CANCELLED` → banner đỏ + nút ↺ Đặt lại
   - Bảng giao dịch hiện khi `txList.length > 0`

**Navbar trong TestTablePage:** Dùng `tabs` prop với 2 tab "Thực đơn" / "Thông tin bàn". Cart badge hiện trên tab Thực đơn khi chưa có order.

**Payload tạo Order:**
```json
{
  "totalPrice": 0,
  "items": [
    { "priceInPurchase": 0, "quantity": 2, "product": { "productId": "<uuid>" } }
  ],
  "orderTables": [{ "table": { "tableId": "<uuid>" } }]
}
```
Không gửi `transactions` — BE tự tạo TransactionEntity CASH. `priceInPurchase: 0` → BE tự tính lại.

### Vite Proxy (`vite.config.js`)

```js
proxy: {
  '/api': {
    target: 'http://localhost:8080',
    rewrite: (path) => path.replace(/^\/api/, '')
  }
}
```

FE gọi `/api/products` → Vite forward sang BE `/products` → không bị CORS.

### TableBookingModal (`TableBookingModal.jsx`)

- Toàn bộ label **tiếng Việt** (không còn tiếng Anh)
- Hiển thị **chiết khấu / phụ phí bàn** phía dưới "Phí đặt bàn":
  - Ẩn khi `additionalFee = 1.0` (không có chênh lệch)
  - "Chiết khấu bàn −X%" (xanh) khi `additionalFee < 1.0`
  - "Phụ phí bàn +X%" (xanh) khi `additionalFee > 1.0`
- `additionalFee` được truyền qua `mapTable()` ở `ReservationPage.jsx` → prop `table.additionalFee`

### Payload mẫu — Tạo Reservation

```json
{
  "reservedDate": "2026-05-10T19:00:00",
  "startTime": "2026-05-10T19:00:00",
  "endTime": "2026-05-10T21:00:00",
  "numberOfGuests": 3,
  "note": "Name: Nguyễn Văn A | Phone: 0901234567",
  "reservationTables": [
    { "table": { "tableId": "<uuid>" } }
  ]
}
```

---

## 5. Cơ sở hạ tầng

### Database

- **Engine:** PostgreSQL (port 5432)
- **DB name:** `restaurant_db` / user `postgres` / password `123`
- **DDL:** `ddl-auto=update` — tự migrate schema nhưng không backfill default values

### Scanner (Scheduled Task)

```java
@Scheduled(fixedRate = 900_000)   // mỗi 15 phút
scanNoShowReservation()
// Tìm reservation CONFIRMED có startTime < (now - 30 phút) → set NO_SHOW
// freeTable() + user.validToReserve = true (explicit save)
```

---

## 6. Workaround Khi Test

```sql
-- Reset validToOrder để đặt lại đơn
UPDATE users SET is_valid_to_order = NULL WHERE user_name = 'myuser';

-- Reset validToReserve để đặt bàn lại
UPDATE users SET is_valid_to_reserve = NULL WHERE user_name = 'myuser';

-- Giải phóng bàn
UPDATE tables SET table_status = 'AVAILABLE' WHERE table_name = 'N-01';
```

```bash
# Đổi status order để mở khóa user (thay vì sửa DB)
PATCH /api/orders/{orderId}/changeStatus
Body: { "orderStatus": "PAID" }
```

---

## 8. Tài liệu Kèm Theo

| File | Nội dung |
|---|---|
| `FLOW.md` | Flow đầy đủ BE: auth, order, reservation, momo, scanner, state machines |
| `CHANGELOG.md` | Lịch sử toàn bộ thay đổi theo ngày |
| `/table/:tableName` route | Dev tool test end-to-end luồng reservation → order → payment theo bàn bất kỳ |
