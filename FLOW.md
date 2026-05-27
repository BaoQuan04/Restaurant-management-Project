# Viet Green Restaurant — Backend Flow & Architecture

> Spring Boot 4 backend, đọc cùng với `PROJECT_CONTEXT.md` cho ngữ cảnh toàn dự án.

---

## Mục lục

1. [Kiến trúc tổng quan](#1-kiến-trúc-tổng-quan)
2. [Data Model & Quan hệ Entity](#2-data-model--quan-hệ-entity)
3. [Enums & Business Rules](#3-enums--business-rules)
4. [Bảo mật & Xác thực (JWT)](#4-bảo-mật--xác-thực-jwt)
5. [Tất cả REST Endpoints](#5-tất-cả-rest-endpoints)
6. [Flow: Authentication](#6-flow-authentication)
7. [Flow: Order (Đặt món)](#7-flow-order-đặt-món)
8. [Flow: Reservation (Đặt bàn)](#8-flow-reservation-đặt-bàn)
9. [Flow: MoMo Payment](#9-flow-momo-payment)
10. [Flow: Scanner tự động](#10-flow-scanner-tự-động)
11. [Giao điểm Order ↔ Reservation](#11-giao-điểm-order--reservation)
12. [Khởi tạo dữ liệu mặc định](#12-khởi-tạo-dữ-liệu-mặc-định)
13. [Error Codes](#13-error-codes)
14. [Điểm lỗi & Known Bugs](#14-điểm-lỗi--known-bugs)

---

## 1. Kiến trúc tổng quan

```
Frontend (React 19 / Vite :5173)
        │  REST/JSON + JWT Bearer
        ▼
Spring Boot 4 (:8080)
  ├── SecurityConfig         JWT OAuth2 Resource Server (HS512)
  ├── Controllers (11)       REST endpoints
  ├── Services (12)          Business logic
  ├── Repositories (15)      JPA / Spring Data
  └── Entities (15)          MySQL schema

External:
  └── MoMo Payment Gateway   HMAC-SHA256 signed requests/webhooks
```

**Package root:** `com.project.restaurant`

| Sub-package | Nội dung |
|---|---|
| `controller/` | 11 REST controllers |
| `services/` | 12 service interfaces + impls |
| `repositories/` | 15 JPA repositories |
| `domain/entities/` | 15 JPA entities |
| `domain/enumEntity/` | 10 enums |
| `domain/dto/` | 45+ DTOs (request/response) |
| `configuration/` | Security, CORS, JWT, ApplicationInit |
| `config/` | MomoConfig |
| `mapper/` | MapStruct mappers |
| `exception/` | GlobalExceptionHandler + ErrorCode |
| `scanner/` | Scheduled reservation tasks |

---

## 2. Data Model & Quan hệ Entity

### Sơ đồ quan hệ (text)

```
UserEntity ─────────────────────────────────────────────┐
  │ 1-N OrderEntity                                      │
  │ 1-N ReservationEntity                                │ 1-N TransactionEntity
  │ 1-N ReviewEntity                                     │ 1-N TransactionEntity
  │
OrderEntity
  │ 1-N OrderItemEntity  (M-1 ProductEntity)
  │ 1-N OrderTableEntity (M-1 TableEntity)
  └ 1-N TransactionEntity

ReservationEntity
  └ 1-N ReservationTableEntity (M-1 TableEntity)

TableEntity
  └ M-1 TableTypeEntity  (STANDARD / SPECIAL / VIP)

ProductEntity
  │ M-1 CategoryEntity
  └ 1-N ProductIngredientEntity (M-1 IngredientEntity)  → bảng "recipes"

InvalidatedToken  (logout token blacklist)
```

### Chi tiết từng entity

| Entity | Table | PK | Trường chính |
|---|---|---|---|
| UserEntity | users | UUID user_id | userName(unique), password(bcrypt), displayName, email(unique), phone(unique), role, validToOrder, validToReserve |
| ProductEntity | products | UUID product_id | name, unit, status, imageUrl, price, description |
| CategoryEntity | categories | UUID category_id | name(unique), type(CategoryType) |
| OrderEntity | orders | UUID order_id | totalPrice, orderStatus |
| OrderItemEntity | order_items | UUID order_item_id | note, priceInPurchase, quantity |
| OrderTableEntity | order_table | UUID orderTableId | (mapping: order ↔ table) |
| ReservationEntity | reservation | UUID reservation_id | reservedDate, startTime, endTime, checkOutTime, numberOfGuests, note, depositAmount, reservationStatus |
| ReservationTableEntity | reservation_table | UUID reservation_table_id | (mapping: reservation ↔ table) |
| TableEntity | tables | UUID table_id | tableName(unique), maxSlot, tableStatus |
| TableTypeEntity | table_type | UUID table_type_id | tableStyle, additionalFee |
| TransactionEntity | transactions | UUID transaction_id | amount, paymentMethod, paymentTime, transactionStatus, momoTransactionId, momoRequestId |
| IngredientEntity | ingredients | UUID ingredient_id | name, quantity, createdDate |
| ProductIngredientEntity | recipes | UUID recipe_id | requiredAmount |
| ReviewEntity | reviews | UUID reviewId | title, comment, imageUrl |
| InvalidatedToken | invalid_tokens | String Id (jti) | expiryTime |

---

## 3. Enums & Business Rules

### UserRole
```
ADMIN     — quản trị viên
CUSTOMER  — khách hàng (self-register)
```

### OrderStatus
```
PENDING          → vừa tạo, chờ xác nhận
PREPARE          → admin xác nhận, đang chuẩn bị
AWAITING_PAYMENT → link MoMo đã tạo, chờ thanh toán
PAID             → đã thanh toán thành công
CANCELLED        → đã hủy
```

### ReservationStatus
```
PENDING    → chờ nhà hàng xác nhận
CONFIRMED  → nhà hàng xác nhận
ARRIVED    → khách đã đến
COMPLETED  → khách đã dùng xong (thanh toán order)
CANCELLED  → đã hủy
NO_SHOW    → quá giờ 30 phút không đến
EXPIRED    → (dự phòng, hiện chưa dùng)
```

### PaymentMethod
```
CASH  — tiền mặt
MOMO  — ví MoMo
```

### TransactionStatus
```
PENDING  SUCCESS  FAILED
```

### TableStatus
```
AVAILABLE  RESERVED  OCCUPIED
```

### TableStyle & phí phụ
```
STANDARD → additionalFee = 1.0x
SPECIAL  → additionalFee = 1.1x
VIP      → additionalFee = 1.2x
```

Tổng tiền order = Σ(item.price × qty) × table.tableType.additionalFee

### ProductUnit
```
PLATE  BOWL  CUP  BOTTLE  PIECE  PORTION
```

### ProductStatus
```
AVAILABLE  OUT_OF_STOCK
```

### CategoryType
```
FOOD  DRINK  DESSERT
```

---

## 4. Bảo mật & Xác thực (JWT)

### Thuật toán
- HS512 (HMAC-SHA256), TTL = 1 giờ
- Claims: subject (username), issuer, iat, exp, jti (UUID), scope (role)

### Public endpoints (không cần JWT)
```
POST  /users                  — đăng ký
POST  /auth/token             — đăng nhập
POST  /auth/introspect        — kiểm tra token
POST  /auth/logout            — đăng xuất
GET   /products               — xem menu
POST  /payment/momo/ipn       — MoMo webhook (HMAC verified)
GET   /payment/momo/return    — MoMo redirect URL
```

### CORS
- Origin: `http://localhost:5173`
- Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS
- Credentials: enabled

### Luồng xác thực
```
Client            SecurityFilter          CustomJwtDecoder       InvalidatedToken DB
  │                     │                        │                       │
  ├── Bearer <token> ──►│                        │                       │
  │                     ├── decode(token) ──────►│                       │
  │                     │                        ├── check blacklist ────►│
  │                     │                        │◄──────────────────────┤
  │                     │◄── JwtAuthToken ────────┤                       │
  │◄── 200 / 401 ────────┤                        │                       │
```

---

## 5. Tất cả REST Endpoints

### Auth `/auth`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | /auth/token | Public | Đăng nhập, nhận JWT |
| POST | /auth/introspect | Public | Kiểm tra token hợp lệ |
| POST | /auth/logout | Authenticated | Đăng xuất (blacklist token) |

### User `/users`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | /users | Public | Đăng ký tài khoản CUSTOMER |
| GET | /users | ADMIN | Danh sách tất cả user |
| GET | /users/{userId} | ADMIN | Chi tiết user |
| PATCH | /users | ADMIN/CUSTOMER | Cập nhật thông tin bản thân |
| GET | /users/myInfo | ADMIN/CUSTOMER | Thông tin user hiện tại |

### Product `/products`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | /products/category/{categoryId} | ADMIN | Tạo sản phẩm |
| GET | /products | Public | Danh sách tất cả sản phẩm |
| GET | /products/{productId} | Public | Chi tiết sản phẩm |
| PATCH | /products/{productId} | ADMIN | Cập nhật sản phẩm |
| DELETE | /products/{productId} | ADMIN | Xóa sản phẩm |
| GET | /products/category/{categoryId} | ADMIN/CUSTOMER | Sản phẩm theo danh mục |

### Category `/categories`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | /categories | ADMIN | Tạo danh mục |
| GET | /categories | Public | Danh sách danh mục |
| GET | /categories/{categoryId} | Public | Chi tiết danh mục |
| PATCH | /categories/{categoryId} | ADMIN | Cập nhật danh mục |
| DELETE | /categories/{categoryId} | ADMIN | Xóa danh mục |

### Order `/orders`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | /orders | ADMIN/CUSTOMER | Tạo order mới |
| GET | /orders | ADMIN | Tất cả orders |
| GET | /orders/{orderId} | ADMIN/CUSTOMER | Chi tiết order |
| GET | /orders/my | ADMIN/CUSTOMER | Orders của user hiện tại |
| PATCH | /orders/{orderId}/changeStatus | ADMIN/CUSTOMER | Chuyển trạng thái order |

### Order Item `/orderItem`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | /orderItem/order/{orderId}/product/{productId} | — | Thêm item vào order |

### Reservation `/reservations`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | /reservations | ADMIN/CUSTOMER | Tạo đặt bàn |
| GET | /reservations | ADMIN | Tất cả reservations |
| GET | /reservations/{reservationId} | ADMIN | Chi tiết reservation |
| GET | /reservations/my | ADMIN/CUSTOMER | Reservations của user hiện tại |
| GET | /reservations/table?tableName=&date= | ADMIN/CUSTOMER | Reservations của bàn theo ngày |
| PATCH | /reservations/{reservationId} | ADMIN/CUSTOMER | Chuyển trạng thái |

### Table `/tables`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| GET | /tables | ADMIN/CUSTOMER | Danh sách bàn |
| GET | /tables/{tableId} | ADMIN/CUSTOMER | Chi tiết bàn |
| PATCH | /tables/{tableId} | ADMIN | Cập nhật bàn |

### TableType `/tableTypes`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| GET | /tableTypes | ADMIN/CUSTOMER | Danh sách loại bàn |
| GET | /tableTypes/{tableTypeId} | ADMIN/CUSTOMER | Chi tiết loại bàn |
| PATCH | /tableTypes/{tableTypeId} | ADMIN | Cập nhật loại bàn |

### Ingredient `/ingredients`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | /ingredients | ADMIN | Tạo nguyên liệu |
| GET | /ingredients | Public | Danh sách nguyên liệu |
| GET | /ingredients/{ingredientId} | Public | Chi tiết |
| PUT | /ingredients/{ingredientId} | — | Cập nhật đầy đủ |
| PATCH | /ingredients/{ingredientId} | ADMIN | Cập nhật một phần |
| DELETE | /ingredients/{ingredientId} | ADMIN | Xóa |

### Review `/reviews`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | /reviews | CUSTOMER | Viết đánh giá |
| GET | /reviews | Public | Tất cả đánh giá |
| GET | /reviews/{reviewId} | Public | Chi tiết đánh giá |
| PATCH | /reviews/{reviewId} | ADMIN/CUSTOMER | Cập nhật đánh giá |
| DELETE | /reviews/{reviewId} | ADMIN/CUSTOMER | Xóa đánh giá |

### Payment `/payment/momo`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | /payment/momo/initiate | ADMIN/CUSTOMER | Tạo link thanh toán MoMo |
| POST | /payment/momo/ipn | Public (HMAC) | Webhook từ MoMo |
| GET | /payment/momo/return | Public | Redirect URL sau thanh toán |

### Transaction `/transactions`
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| GET | /transactions/order/{orderId} | ADMIN/CUSTOMER | Transactions của order |
| GET | /transactions/my | ADMIN/CUSTOMER | Transactions của user hiện tại |

---

## 6. Flow: Authentication

### Đăng nhập
```
POST /auth/token  { username, password }
│
├── UserRepository.findByUserName()
├── BCrypt.verify(password, user.password)
├── Tạo JWT: sub=username, scope=ROLE_xxx, jti=UUID, exp=now+1h
└── return { token, authenticated: true }
```

### Đăng xuất
```
POST /auth/logout  { token }
│
├── Decode token lấy jti và exp
├── InvalidatedToken.save({ id: jti, expiryTime: exp })
└── return 200
```

### Xác thực mỗi request
```
CustomJwtDecoder.decode(token)
├── JwtDecoder.decode() — kiểm tra chữ ký & exp
├── InvalidatedTokenRepository.existsById(jti)
│   └── nếu có → throw AppException(UNAUTHENTICATED)
└── return JwtAuthenticationToken
```

---

## 7. Flow: Order (Đặt món)

### Tạo Order

```
POST /orders
  {
    "totalPrice": 0,
    "items": [
      { "priceInPurchase": 0, "quantity": 2, "product": { "productId": "<uuid>" } }
    ],
    "orderTables": [{ "table": { "tableId": "<uuid>" } }]
    // "transactions": [{ "paymentMethod": "CASH" }]  ← chưa gửi → BE default CASH
  }
  // totalPrice và priceInPurchase gửi 0 → BE tự tính lại

createOrder()
  ├─[1] Kiểm tra user.validToOrder == true
  │      ✗ → AppException(USER_NOT_VALID_TO_ORDER)
  │
  ├─[2] Kiểm tra có ít nhất 1 item và 1 bàn
  │
  ├─[3] Với mỗi OrderItem:
  │       ├── Lấy product → priceInPurchase = product.price
  │       └── Với mỗi ProductIngredient của product:
  │             ├── ingredient.quantity -= requiredAmount × qty
  │             └── Nếu quantity < 0 → AppException(INGREDIENT_NOT_ENOUGH)
  │
  ├─[4] Với mỗi bàn:
  │       ├── table.tableStatus = OCCUPIED
  │       └── Tạo OrderTableEntity
  │
  ├─[5] Tính totalPrice:
  │       Σ(item.price × qty) × table.tableType.additionalFee
  │       (Nếu nhiều bàn → lấy fee của bàn đầu tiên)
  │
  ├─[6] Tạo TransactionEntity { status: PENDING, paymentMethod }
  │
  ├─[7] user.validToOrder = false  (chặn tạo order khi còn order đang mở)
  │
  └─[8] Save order, items, tables, transaction, user
```

### Chuyển trạng thái Order

```
PATCH /orders/{orderId}/changeStatus  { newStatus }

PENDING → PREPARE
  └── Admin xác nhận đơn

PREPARE → PAID  (chỉ dùng cho CASH)
  └── handlePaid()
        ├── transaction.status = SUCCESS, paymentTime = now
        ├── order.status = PAID
        ├── freeTables() → table.status = AVAILABLE
        ├── updateReservationCOMPLETEIfPresent()  [xem mục 11]
        └── user.validToOrder = true

ANY → CANCELLED
  └── handleCancelled()
        ├── returnIngredients()  ← hoàn trả nguyên liệu
        ├── freeTables()         ← trả bàn về AVAILABLE
        └── user.validToOrder = true  ⚠️ (dirty check, xem bug mục 14)
```

---

## 7b. Flow: OrderItem (Thêm món vào Order đang mở)

### Khi nào dùng

Dùng khi order đã tồn tại và đang ở trạng thái `PENDING` hoặc `PREPARE` — khách muốn gọi thêm món mà không tạo order mới.

```
POST /orderItem/order/{orderId}/product/{productId}
  {
    "quantity": 2,
    "priceInPurchase": 75000.0,
    "note": ""          (optional)
  }
```

- `orderId` và `productId` truyền qua **URL path**
- `product` **không** cần trong body (lấy từ path)
- Trả về `OrderItemDto` của item vừa thêm (không trả lại toàn bộ order)
- Sau khi thêm → gọi `GET /orders/{orderId}` để refresh `totalPrice` mới

### FE Logic — TestTablePage `handleThanhToan`

```
Click "Tạo đơn hàng" / "Thêm vào đơn"
  │
  ├── order == null  →  Tạo order mới
  │     ├── api.orders.create({ totalPrice:0, items, orderTables })
  │     │     BE tự tính totalPrice & priceInPurchase, tạo CASH transaction
  │     ├── setOrder(result)
  │     ├── api.reservations.changeStatus(id, 'ARRIVED')  [try/catch riêng]
  │     └── setActiveView('info')
  │
  └── order != null (PENDING / PREPARE)  →  Thêm vào order hiện có
        ├── for each cartItem:
        │     api.orderItems.addToOrder(orderId, productId, { quantity, priceInPurchase })
        ├── update confirmedItems (merge qty nếu trùng món)
        ├── api.orders.getById(orderId)  ← refresh totalPrice
        └── setActiveView('info')
```

### Cart button

| Trạng thái | Label | Hành động |
|---|---|---|
| Chưa có order | **Tạo đơn hàng** | Tạo order mới + set ARRIVED |
| Có order PENDING/PREPARE | **Thêm vào đơn** | Gọi OrderItem API từng món |
| Đang loading | **Đang xử lý...** | `disabled` |
| Có order nhưng AWAITING/PAID/CANCELLED | `undefined` (không hiện nút +) | Không cho thêm |

### Fix đã áp dụng — StackOverflowError trong OrderMapper

`OrderTableDto` có field `private OrderDto order` → khi map `OrderEntity → OrderTableDto → mapTo(OrderEntity)` → vòng lặp vô hạn → `StackOverflowError`.

**Fix:** Xóa field `order` khỏi `OrderTableDto` (giống fix `ReservationTableDto.reservation` trước đó).

```java
// OrderTableDto.java — sau fix
public class OrderTableDto {
    private TableDto table;
    // private OrderDto order;  ← đã xóa
}
```

Sau fix cần rebuild: `mvn clean compile`

---

## 8. Flow: Reservation (Đặt bàn)

### Tạo Reservation

```
POST /reservations
  {
    reservedDate, startTime, endTime,
    numberOfGuests, note, depositAmount,
    reservationTables: [{ table: { tableId } }]
  }

createReservation()
  ├─[1] Kiểm tra user.validToReserve == true
  │      ✗ → AppException(USER_NOT_VALID_TO_RESERVE)
  │
  ├─[2] endTime > startTime
  │      ✗ → AppException(RESERVATION_INVALID_TIME)
  │
  ├─[3] startTime > now
  │      ✗ → AppException(RESERVATION_PAST_TIME)
  │
  ├─[4] Với mỗi bàn:
  │       ├── countOverlappingReservation(tableId, startTime, endTime+10min,
  │       │     [PENDING, CONFIRMED, ARRIVED])
  │       │   > 0 → AppException(RESERVATION_TABLE_CONFLICT)
  │       │
  │       ├── Kiểm tra numberOfGuests ≤ table.maxSlot
  │       │   ✗ → AppException(RESERVATION_TABLE_FULL)
  │       │
  │       └── Kiểm tra table.status ≠ OCCUPIED
  │           ✗ → AppException(TABLE_OCCUPIED)
  │           ⚠️ KHÔNG chặn RESERVED
  │
  ├─[5] reservation.status = PENDING
  ├─[6] user.validToReserve = false
  └─[7] Save (TableStatus KHÔNG đổi)
```

### State Machine Reservation

```
                ┌──────────────────────────────────────────┐
                │           createReservation()             │
                │        validToReserve: true → false       │
                └─────────────────┬────────────────────────┘
                                  ▼
                            ┌──────────┐
                            │  PENDING  │
                            └─────┬─────┘
                   ┌──────────────┼─────────────────┐
                   ▼              ▼                  ▼
            Admin confirm   cancel (≤ now+2h)   (không có action)
                   │              │
                   ▼              ▼
             ┌──────────┐   ┌──────────┐
             │CONFIRMED │   │CANCELLED │
             └────┬─────┘   └──────────┘
         ┌────────┼────────────────────┐
         ▼        ▼                    ▼
    customer   cancel              startTime + 30min
     arrives  (KHÔNG được)         → Scanner (15ph)
         │                              │
         ▼                              ▼
    ┌──────────┐                   ┌──────────┐
    │  ARRIVED │                   │ NO_SHOW  │
    └────┬─────┘                   └──────────┘
         │                    validToReserve=true, TableStatus=AVAILABLE
    Order PAID
    [xem mục 11]
         │
         ▼
    ┌──────────┐
    │COMPLETED │
    └──────────┘
    validToReserve=true, TableStatus=AVAILABLE, checkOutTime=now
```

### Side Effects theo từng transition

| Transition | validToReserve | TableStatus | Thực hiện bởi |
|---|---|---|---|
| Tạo reservation | `true → false` | **KHÔNG ĐỔI** | `createReservation()` |
| PENDING → CONFIRMED | không đổi | **KHÔNG ĐỔI** | Admin PATCH |
| CONFIRMED → ARRIVED | không đổi | **KHÔNG ĐỔI** | Admin PATCH |
| P/C → CANCELLED | `true` ⚠️ dirty check | không đổi | `changeStatus()` |
| CONFIRMED → NO_SHOW | `true` explicit | `AVAILABLE` | `ReservationScanner` |
| ARRIVED → COMPLETED | `true` explicit | `AVAILABLE` | `handlePaid()` via order |

---

## 9. Flow: MoMo Payment

### Khởi tạo thanh toán

```
POST /payment/momo/initiate  { orderId }

initPayment()
  ├── Lấy order, kiểm tra status ≠ CANCELLED/PAID
  ├── Tạo momoOrderId = orderId + "_" + timestamp
  ├── Tạo rawSignature:
  │     accessKey=...&amount=...&extraData=...&ipnUrl=...
  │     &orderId=momoOrderId&orderInfo=...&partnerCode=...
  │     &redirectUrl=...&requestId=...&requestType=...
  ├── HMAC-SHA256(rawSignature, secretKey)
  ├── POST đến MoMo endpoint → nhận payUrl
  ├── order.status = AWAITING_PAYMENT
  ├── transaction.momoRequestId = requestId
  └── return { payUrl }
```

### Xử lý IPN (webhook từ MoMo)

```
POST /payment/momo/ipn  { resultCode, orderId, signature, ... }

handleIpnCallback()
  ├── verifyIpnSignature() — HMAC-SHA256 lại raw string
  │     ✗ → AppException(MOMO_INVALID_SIGNATURE)
  │
  ├── extractOriginalOrderId(momoOrderId)
  │     momoOrderId = originalOrderId + "_" + timestamp
  │
  ├── resultCode == 0  (thành công)
  │     └── orderService.processMomoPaymentSuccess(orderId, momoTxnId)
  │           ├── transaction.status = SUCCESS
  │           ├── transaction.momoTransactionId = momoTxnId
  │           ├── order.status = PAID
  │           ├── freeTables()
  │           ├── updateReservationCOMPLETEIfPresent()
  │           └── user.validToOrder = true
  │
  └── resultCode ≠ 0  (thất bại)
        └── orderService.processMomoPaymentFailed(orderId)
              ├── transaction.status = FAILED
              ├── Tạo transaction mới { status: PENDING }
              └── order giữ nguyên status (AWAITING_PAYMENT)
```

---

## 10. Flow: Scanner tự động

```java
@Scheduled(fixedRate = 900_000)  // chạy mỗi 15 phút
scanNoShowReservation()
```

```
├── Query: reservations WHERE status=CONFIRMED AND startTime < (now - 30min)
│
└── Với mỗi reservation:
      ├── status = NO_SHOW
      ├── freeTable()
      │     └── table.status = AVAILABLE  (save riêng)
      │         ⚠️ user.validToReserve = true bên trong freeTable()
      │            KHÔNG được save ở đây
      │
      └── user.validToReserve = true  (explicit save ở scanner → đúng)

reservationRepository.saveAll(list)
```

---

## 11. Giao điểm Order ↔ Reservation

Khi khách đặt bàn (ARRIVED) rồi đặt món và thanh toán xong:

```
Order PAID
  └── handlePaid()
        └── updateReservationCOMPLETEIfPresent()
              ├── Lấy tất cả tableId từ order.orderTables
              ├── Query: ReservationTable JOIN Reservation
              │         WHERE tableId IN (...) AND status = ARRIVED
              └── Với mỗi reservation tìm được:
                    ├── status = COMPLETED
                    ├── checkOutTime = now
                    ├── user.validToReserve = true
                    └── freeTable() → table.status = AVAILABLE
```

Điều kiện để flow này hoạt động: khách phải ở trạng thái **ARRIVED** trước khi tạo order.

---

## 12. Khởi tạo dữ liệu mặc định

**File:** `ApplicationInitConfig.java` — chạy khi app start

```
1. Tạo admin user (nếu chưa có):
     username: "admin", password: "admin" (bcrypt), role: ADMIN

2. Tạo TableType (nếu chưa có):
     STANDARD → additionalFee: 1.0
     SPECIAL  → additionalFee: 1.1
     VIP      → additionalFee: 1.2

3. Tạo 20 bàn (nếu chưa có):
     STANDARD: N-01 đến N-07 (4 slots), N-08/N-09 (8 slots)
     SPECIAL:  S-01 đến S-05 (8 slots)
     VIP:      V-01 đến V-04 (8 slots), V-05/V-06 (4 slots)
```

---

## 13. Error Codes

| Range | Module |
|---|---|
| 1000–1019 | User (tồn tại, xác thực, validate) |
| 2000–2004 | Category |
| 3000–3004 | Ingredient |
| 4000–4009 | Product |
| 5000–5004 | Review |
| 6000–6005 | OrderItem |
| 7000–7011 | Order (status, nguyên liệu, thanh toán) |
| 8000–8005 | TableType |
| 9000–9006 | Table |
| 10000–10005 | OrderTable (mapping) |
| 11000–11011 | Reservation (conflict, thời gian, sức chứa) |
| 12000–12005 | ReservationTable (mapping) |
| 13000–13004 | MoMo (init thất bại, chữ ký sai, state sai) |
| 14000–14001 | Transaction |

---

## 14. Điểm lỗi & Known Bugs

| Vị trí | Vấn đề | Hậu quả |
|---|---|---|
| `createReservation()` | TableStatus **KHÔNG** set `RESERVED` | Walk-in order vẫn chiếm được bàn đã đặt |
| `createOrder()` | Chỉ chặn `OCCUPIED`, **không chặn** `RESERVED` | Bàn có reservation bị order đè lên |
| `changeStatus()` CANCELLED | `user.validToReserve = true` qua dirty check | Có thể không persist nếu entity detached |
| `freeTable()` | `user.setValidToReserve(true)` không save trong method | Scanner phải explicit save bên ngoài |
| `TableBookingModal` (FE) | Nút `‹ ›` điều hướng ngày chưa implement | Không xem được lịch ngày khác |
| `Cart.placeOrder` (FE) | `tableId` hardcode, thiếu `paymentMethod` | Không thể chọn bàn / phương thức thanh toán linh hoạt |
| Nhiều bàn trong 1 order | `additionalFee` chỉ lấy bàn đầu tiên | Tính sai giá nếu order có nhiều bàn style khác nhau |
