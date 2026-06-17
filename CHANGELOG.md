# 📋 CHANGELOG – Lịch Sử Chỉnh Sửa Dự Án Restaurant

> Ghi lại toàn bộ các thay đổi theo thứ tự thời gian.
---

## [2026-06-17 #99] – Fix search icon CategoryTabs trên mobile

### Frontend (`test_anti/`)

#### `src/components/CategoryTabs.jsx`
- Thêm `useRef` gắn vào `<input>` search.
- Icon SVG tìm kiếm có thêm `onClick={() => inputRef.current?.focus()}` — click/tap vào icon sẽ focus input và hiện khung nhập (trước đây icon không có handler, input ẩn hoàn toàn và không thể tương tác).

#### `src/components/CategoryTabs.css`
- Trong `@media (max-width: 768px)`: thêm rule `.search-input { width: calc(100% - 44px); opacity: 1; }` — trên mobile input luôn hiển thị đầy đủ thay vì ẩn theo kiểu expand-on-click của desktop.

---

## [2026-06-17 #98] – Fix skeleton card menu + duplicate ingredient case-insensitive

### Frontend (`test_anti/`)

#### `src/App.jsx`
- Refactor `SkeletonCard`: bỏ inline `<style>` inject lặp 12 lần, chuyển sang dùng CSS class `sk-*`.
- Image placeholder dùng `padding-top: 72%` khớp đúng tỉ lệ thực của `FoodCard` (thay vì height cứng 180px).
- Price row skeleton có layout `space-between` với nút tròn bên phải — phản ánh đúng nút `+` trong card thật.

#### `src/App.css`
- Thêm `@keyframes sk-shimmer` và các class `.sk-card`, `.sk-img`, `.sk-body`, `.sk-line`, `.sk-name`, `.sk-price`, `.sk-price-row`, `.sk-btn`.
- Media query `≤768px` điều chỉnh padding và kích thước skeleton cho mobile.

### Backend (`restaurant/`)

#### `IngredientRepository.java`
- Thêm `existsByNameIgnoreCase(String name)` — dùng khi tạo nguyên liệu mới.
- Thêm `existsByNameIgnoreCaseAndIngredientIdNot(String name, UUID ingredientId)` — dùng khi cập nhật, bỏ qua chính bản ghi đang sửa.

#### `IngredientServiceImpl.java`
- `createIngredient()`: trim tên trước khi lưu; đổi sang `existsByNameIgnoreCase` → "Cà Chua" và "cà chua" bị từ chối trùng.
- `fullUpdate()`: trim tên + kiểm tra trùng case-insensitive với ingredient khác trước khi lưu.
- `partialUpdate()`: khi tên được cập nhật, trim + kiểm tra trùng case-insensitive; ném `INGREDIENT_EXISTED` nếu vi phạm.

---

## [2026-06-17 #96] – Navbar hamburger menu cho mobile

### Frontend (`test_anti/`)

#### `src/components/Navbar.jsx`
- Thêm state `mobileMenuOpen` và ref `mobileMenuRef` để quản lý trạng thái mở/đóng mobile menu.
- Nút hamburger (3 gạch → ✕ khi mở) được đặt **bên trái logo** — luôn render, ẩn trên desktop bằng CSS.
- Áp dụng cho **cả 2 mode**: `tabs` (TestTablePage) và `links` (các trang thường) — trên mobile đều thu vào hamburger.
- Mobile drawer (`nb-mobile-menu`) xuất hiện bên dưới navbar khi mở, liệt kê tab/link theo chiều dọc; tab active có border-left xanh; badge số món vẫn hiển thị trong drawer.
- Tự đóng khi: chọn item, bấm ra ngoài, nhấn Escape, hoặc đổi route.

#### `src/components/Navbar.css`
- `@media ≤ 768px`: ẩn `.navbar-links` và `.navbar-tabs`, hiện `.nb-hamburger`.
- `.navbar-right` được thêm `margin-left: auto` trên mobile để đẩy thông báo và tài khoản sang phải.
- Thêm styles: `.nb-hamburger` (animation 3 gạch → ✕), `.nb-mobile-menu` (drawer slide-down), `.nb-mobile-link` (item dọc + active state), `.nb-mobile-badge` (badge trong drawer).
- Hỗ trợ variant trong suốt `.home-navbar-wrapper` (trang chủ nền tối).

---

## [2026-06-16 #95] – Hỗ trợ thanh toán MoMo cho bill tổng nhiều bàn

### Backend (`restaurant/`)

#### `OrderService.java` / `OrderServiceImpl.java`
- Tách logic validate dùng chung cho mọi hình thức thanh toán gộp nhiều bàn thành `validateBulkPayable(orderIds)`: kiểm tra order tồn tại, đang `PREPARE`, và người gọi là chủ reservation đa bàn (hoặc ADMIN). `bulkCheckout()` (CASH) refactor lại để gọi hàm này thay vì lặp logic inline.
- Thêm `processMomoBulkPaymentSuccess(orderIds, momoTransId)`: đánh `PAID` cho từng order trong nhóm (bỏ qua order đã `CANCELLED`).
- Thêm `processMomoBulkPaymentFailed(orderIds)`: với mỗi order — đánh `FAILED` transaction cũ, tạo transaction `PENDING` mới (MOMO) để thử lại, trả order về `PREPARE`.

#### `MomoPaymentServiceImpl.java` / `MomoPaymentService.java`
- Refactor phần gọi API MoMo (build signature + request body + gọi `restTemplate`) thành helper riêng `callMomoApi()`, dùng chung cho cả thanh toán đơn lẻ và gộp nhiều bàn.
- Thêm `initBulkPayment(orderIds)`: validate qua `orderService.validateBulkPayable()`, tính `amount` = tổng `totalPrice` của tất cả order, sinh `momoOrderId` dạng `BULK_<uuid>_<timestamp>` (không gắn với 1 order thật), nhúng danh sách orderId thật vào `extraData` (comma-joined) để MoMo echo lại trong IPN. Set `paymentMethod = MOMO` + `momoRequestId` + `AWAITING_PAYMENT` cho từng order trong nhóm.
- `handleIpnCallback()`: nhận diện `momoOrderId` bắt đầu bằng `BULK_` → parse `extraData` để lấy lại danh sách orderId thật, gọi `processMomoBulkPaymentSuccess`/`processMomoBulkPaymentFailed` tương ứng; giữ nguyên luồng cũ (`uuid_timestamp`) cho thanh toán 1 bàn.

#### `PaymentController.java`
- Thêm endpoint `POST /payment/momo/initiate-bulk` (role CUSTOMER/ADMIN) nhận `MomoBulkPaymentRequest { orderIds }`, trả về `payUrl` như endpoint đơn lẻ.

#### `MomoBulkPaymentRequest.java` (mới)
- DTO `{ List<UUID> orderIds }` cho request thanh toán MoMo gộp nhiều bàn.

### Frontend (`test_anti/`)

#### `src/services/apiService.js`
- Thêm `api.payment.momo.initiateBulk(orderIds)` → `POST /payment/momo/initiate-bulk`.

#### `src/pages/TestTablePage.jsx`
- Thêm `handleMultiTableMomo()`: gọi `initiateBulk` với toàn bộ `allActiveOrders`, set `momoUrl` từ kết quả, refresh lại order hiện tại.
- Section thanh toán khi `canBulkCheckout` (tất cả bàn trong reservation đã `PREPARE`): thêm lại selector **Tiền mặt / MoMo** (trước đó MoMo bị disable vì BE chưa hỗ trợ) — chọn MoMo sẽ tạo link thanh toán cho **tổng tiền cả nhóm bàn**, dùng lại UI `AWAITING_PAYMENT`/`PAID` có sẵn.

---

## [2026-06-16 #94] – Thanh toán nhiều bàn: bỏ tự xác nhận, bắt buộc qua xác nhận của nhân viên

### Backend (`restaurant/`)

- Không đổi rule backend — `bulkCheckout()` (CASH) trước đó cho phép role CUSTOMER gọi trực tiếp và tự đánh `PAID` ngay, không qua bước nhân viên xác nhận thực tế đã thu tiền. Đây là lỗ hổng nghiệp vụ: khách có thể tự "xác nhận" đã trả tiền mà chưa thực sự trả.

### Frontend (`test_anti/`)

#### `src/pages/TestTablePage.jsx`
- Xóa `handleBulkCheckout()` — hàm gọi `api.orders.bulkCheckout()` trực tiếp từ phía khách, tự đánh `PAID` toàn bộ nhóm bàn mà không cần nhân viên xác nhận ("đơn phương xác nhận").
- Nút "Thanh toán tất cả N bàn (Tiền mặt)" khi `canBulkCheckout` được thay bằng đúng luồng của khách walk-in 1 bàn: bấm "🔔 Gọi nhân viên thu tiền (N bàn)" → gọi `handlePay('CASH')` — chỉ đặt cờ "đã yêu cầu thu tiền" (`cashRequested` + `localStorage`) và hiển thị màn hình chờ, **không** tự đánh `PAID`. Việc xác nhận thật vẫn do nhân viên thực hiện qua trang admin (`AdminReservationManagement` → modal "Xác nhận thu tiền" → `bulkCheckout`/`checkoutV2`).

---

## [2026-06-16 #93] – Bỏ trạng thái PENDING khi tạo order: order vào thẳng PREPARE, sẵn sàng thanh toán ngay

### Backend (`restaurant/`)

#### `OrderServiceImpl.java`
- `createOrder()`: order mới tạo được gán thẳng `OrderStatus.PREPARE` thay vì `PENDING` — không cần admin/bếp xác nhận "bắt đầu nấu" trước, đơn sẵn sàng thanh toán ngay sau khi đặt món.
- Hệ quả cho **reservation đa bàn**: tất cả order trong cụm đều ở `PREPARE` ngay từ đầu nên `canBulkCheckout` (FE) thoả điều kiện ngay, không còn bị kẹt ở màn hình chỉ có nút "Hủy đơn" chờ xác nhận thủ công như trước.
- Hệ quả phụ: khách không còn hủy được đơn ở bất kỳ trường hợp nào, vì state machine hiện tại chỉ cho phép CUSTOMER chuyển sang `CANCELLED` khi `oldStatus = PENDING` (`changeStatus()`), và order giờ không bao giờ ở trạng thái đó.

---

## [2026-06-16 #92] – Bảo mật thanh toán: chỉ chủ reservation đa bàn mới được thanh toán, và phải thanh toán toàn bộ đơn

### Backend (`restaurant/`)

#### `ErrorCode.java`
- Thêm `MULTI_TABLE_PAYMENT_REQUIRES_OWNER` (7012) và `MULTI_TABLE_ORDER_MUST_PAY_ALL` (7013).

#### `OrderServiceImpl.java`
- Thêm helper `isMultiTableReservation(order)` — kiểm tra order có thuộc reservation đặt từ 2 bàn trở lên.
- `changeStatus()`: chặn CUSTOMER chuyển 1 order sang `PAID` riêng lẻ nếu order thuộc reservation đa bàn — bắt buộc phải thanh toán qua `bulkCheckout` (toàn bộ đơn cùng lúc).
- `bulkCheckout()`: với mỗi order trong batch, nếu thuộc reservation đa bàn thì chỉ cho phép user hiện tại == chủ reservation (`reservation.user`) mới được gọi (ném `MULTI_TABLE_PAYMENT_REQUIRES_OWNER`); ADMIN vẫn bypass như cũ. Order không thuộc reservation đa bàn giữ rule cũ (chỉ chủ order).

#### `OrderCheckoutTemplate.java` (`/checkout/v2` — CASH & MOMO)
- `loadAndValidateOrder()`: thêm cùng rule — chặn thanh toán đơn lẻ cho order thuộc reservation đa bàn (`MULTI_TABLE_ORDER_MUST_PAY_ALL`), và kiểm tra ownership (`order.user`) cho trường hợp 1 bàn. ADMIN bypass.

#### `CheckoutControllerV2.java`
- Thêm `@PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")` bị thiếu trên `/checkout/v2` — trước đây endpoint này không yêu cầu xác thực/role nào.

#### `PaymentController.java`
- `initiatePayment()` (MoMo): chặn khởi tạo thanh toán MoMo riêng lẻ cho order thuộc reservation đa bàn (`MULTI_TABLE_ORDER_MUST_PAY_ALL`) — MoMo multi-table chưa hỗ trợ bulk nên buộc dùng CASH bulk checkout.

### Frontend (`test_anti/`)

#### `src/pages/TestTablePage.jsx`
- Thêm computed `isMultiTableReservation` (dựa trên `reservation.reservationTables.length > 1`), `isReservationOwner` (so `reservation.user.userName` với `currentUser`), `canPayMultiTable`.
- Section "Thanh toán": nếu reservation đa bàn và user hiện tại không phải chủ reservation → ẩn toàn bộ control thanh toán, hiện cảnh báo "Chỉ [chủ đặt bàn] mới có quyền thanh toán, và sẽ thanh toán toàn bộ đơn".
- Trạng thái `PENDING`: với reservation đa bàn, ẩn nút chọn phương thức/thanh toán riêng lẻ — chỉ còn nút "Hủy đơn", kèm ghi chú phải chờ tất cả bàn vào `PREPARE` rồi thanh toán gộp.
- Trạng thái `PREPARE` (khi chưa đủ điều kiện `canBulkCheckout`): với reservation đa bàn, bỏ fallback "thanh toán đơn bàn này" — chỉ hiện thông báo chờ các bàn khác sẵn sàng, không cho thanh toán lẻ nữa.

---

## [2026-06-16 #91] – Fix: Multi-table order tách theo bàn + chặn xóa nguyên liệu đang dùng + tối ưu màn xác nhận thu tiền admin

### Backend (`restaurant/`)

#### `OrderServiceImpl.java`
- `createOrder()`: thêm validate — nếu order có `reservationId`, mọi `tableId` trong `orderTables` phải thuộc đúng `reservation.reservationTables`, nếu không trả lỗi `INVALID_TABLE_FOR_ORDER`. Tránh client tự gửi tableId không liên quan để "chiếm" bàn ngoài ý muốn (đi kèm với thay đổi tách order theo bàn ở FE).
- `updateReservationCOMPLETEIfPresent()`: **fix bug "bàn mồ côi"** — trước đây hễ 1 bàn trong reservation nhiều bàn được thanh toán là lập tức đánh `COMPLETED` cho cả reservation và giải phóng (AVAILABLE) **toàn bộ** các bàn trong cụm, kể cả bàn khác còn order chưa thanh toán. Bàn bị thả lỏng đó sau đó có người ghé/F5 (`api.tables.occupy()` tự gọi) sẽ quay lại OCCUPIED nhưng không còn gắn reservation nào → admin thấy thành "Khách Vãng Lai" mồ côi, không thao tác được. Giờ chỉ hoàn tất reservation (và giải phóng cả cụm bàn) khi **không còn order nào khác của chính reservation đó đang active** (PENDING/PREPARE/AWAITING_PAYMENT).

### Frontend (`test_anti/`)

#### `src/pages/TestTablePage.jsx`
- Tạo order: `orderTables` giờ luôn chỉ gửi đúng 1 bàn hiện tại (`[{ table: { tableId: targetTable.tableId } }]`) thay vì gửi cả `reservation.reservationTables`. Trước đây gửi cả cụm khiến 1 order "nuốt" hết các bàn trong reservation, làm chết hẳn tính năng multi-table (breakdown từng bàn, bulk checkout) — nay mỗi bàn trong 1 reservation nhiều bàn sẽ luôn có order riêng.
- `wrongUser` (kiểm tra đúng tài khoản đặt bàn): nới lỏng cho reservation **từ 2 bàn trở lên** khi đã `ARRIVED` — cho phép bất kỳ tài khoản nào (kể cả tài khoản bàn mặc định qua quét QR) gọi món tại bàn đó, không cần đúng tài khoản đã đứng ra đặt. Reservation 1 bàn vẫn giữ rule cũ.
- `fmt()`: làm tròn về đơn vị đồng (`Math.round`) trước khi format — tránh hiện số lẻ kiểu "31.716,3 đ" do cộng phụ phí %.
- Dọn comment lỗi cũ khi set `ARRIVED` thất bại (silent thay vì toast gây nhiễu, vì không ảnh hưởng tới việc đơn đã tạo thành công).

#### `src/pages/AdminPage/AdminStorageManagement.jsx`
- Thêm `loadProductUsage()`: tải toàn bộ sản phẩm (`api.products.getAll()`), build map `ingredientId → [tên sản phẩm dùng nguyên liệu đó]` dựa trên `productIngredients`.
- `deleteIngredient()`: nếu nguyên liệu đang được dùng trong công thức của ít nhất 1 sản phẩm → chặn xóa, hiện **toast cảnh báo** (không dùng `window.alert`) liệt kê tối đa 3 món + số món còn lại; ngược lại vẫn `window.confirm` rồi xóa như cũ.
- Thêm `useToast`/`toastEl` vào component.

#### `src/pages/AdminPage/AdminReservationManagement.jsx` + `.css`
- **Đổi cách lấy order cho panel "Đang Phục Vụ"**: `findActiveOrdersForTables()` mới gom **tất cả** order active (PENDING/PREPARE/AWAITING_PAYMENT) của cả cụm bàn/reservation, thay vì dừng lại ở order đầu tiên tìm được như trước — cần thiết vì giờ mỗi bàn có order riêng (xem fix multi-table ở trên).
- Thêm `ExpandedOrdersPanel`: hiển thị breakdown từng bàn (tên bàn, status, items, phụ phí/chiết khấu riêng) + dòng "TỔNG TẤT CẢ (N bàn)" khi có nhiều order, cảnh báo nếu có bàn chưa yêu cầu thanh toán, và nút "Xác nhận thu tiền".
- Đổi UI hiển thị từ **mở rộng ngay trong thẻ** (inline) sang **modal căn giữa màn hình** (dùng lại style `admin-res-modal` có sẵn) khi bấm vào thẻ "Đang Phục Vụ" — modal có header riêng (tên bàn + tên khách/SĐT/giờ/số người hoặc "Khách vãng lai"), nút đóng, và breakdown bên trong.
- Thêm **modal xác nhận thanh toán** (`payConfirmModal`): bấm "Xác nhận thu tiền" không gọi API ngay mà mở bảng liệt kê chi tiết từng bàn (món, tạm tính, phụ phí, tổng từng bàn, tổng cộng) để admin xem lại rồi mới xác nhận — 1 bàn gọi `checkoutV2.checkout`, nhiều bàn gọi `orders.bulkCheckout`.
- Thêm `fmtMoney()` (`Math.round` trước khi format) — áp dụng toàn bộ giá tiền trong panel + modal xác nhận, tránh số lẻ kiểu ".3 đ".
- Fix CSS: `.admin-serving-order-items` chỉ set `overflow-y: auto` khiến trục còn lại tự bị đẩy thành `overflow-x: auto` theo spec CSS → sinh thanh kéo ngang không cần thiết. Thêm `overflow-x: hidden` để chặn.
- Thêm các class CSS mới: `.admin-serving-order-block/table-name/fee-row/grand-total/warning`, `.admin-pay-confirm-*`, `.admin-serving-modal-subtitle`.

---

## [2026-06-16 #90] – Fix & UI: Bugfix trang trắng + UI Legend + ProfilePage

### Frontend (`test_anti/`)

#### `src/pages/TestTablePage.jsx`
- Fix **trang trắng** `/table/:tableName`: `const isGuest` bị Temporal Dead Zone vì khai báo sau `useEffect` có dùng nó trong dependency array → dời lên trước useEffect.

#### `src/pages/ProfilePage.jsx`
- Vùng "Lịch sử đặt bàn gần đây" (preview): thêm nút **Hủy bàn** cho reservation `PENDING` / `CONFIRMED`, dùng lại dialog confirm sẵn có qua prop `onCancel={setCancelConfirm}`.
- Cả preview lẫn tab lịch sử đầy đủ: hiển thị **tất cả tên bàn** của reservation thay vì chỉ bàn đầu tiên — dùng `.map().join(', ')` thay vì `[0]`.

#### `src/pages/AdminPage/AdminReservationManagement.jsx` + `.css`
- Legend sơ đồ bàn (admin): dời ra khỏi `.admin-res-floor` (bỏ `position: absolute`) → nằm bên dưới sơ đồ dưới dạng flow thường với `border-top`.
- Tăng kích thước legend: dot 8px → 11px, font 11px → 13px, gap 16px → 20px.

#### `src/pages/ReservationPage.css`
- Legend sơ đồ bàn (user): đồng bộ kích thước với admin (font 13px, dot 11px, gap 20px).
- Thêm `background: #ffffff`, `border-radius: 8px`, `border: 1px solid #e8ede9` để làm nổi bật.
- Đổi `display: flex` → `display: inline-flex` — co đúng kích thước nội dung, không kéo full width.

---

## [2026-06-16 #89] – Fix: Free bàn sau thanh toán + Guest auto-logout + Bảo mật thanh toán

### Backend (`restaurant/`)

#### `ReservationRepository.java`
- Thêm query `findByTableIdsAndStatusIn()` — tìm reservation theo list table IDs và nhiều status cùng lúc.

#### `OrderServiceImpl.java`
- `updateReservationCOMPLETEIfPresent()`: đổi từ chỉ tìm status `ARRIVED` sang tìm cả `ARRIVED` lẫn `CONFIRMED` → đảm bảo free đủ tất cả bàn trong reservation khi thanh toán, kể cả khi reservation chưa kịp chuyển sang ARRIVED.
- `changeStatus()`: thêm ownership check cho CUSTOMER — chỉ chủ order mới được đổi trạng thái; ADMIN bypass như cũ.

#### `OrderItemServiceImpl.java`
- `resolveTableFee()`: đổi từ lấy fee của bàn đầu tiên sang tích lũy surcharge tất cả bàn trong `orderTables` — nhất quán với công thức mới khi thêm món vào order đa bàn.

#### `PaymentController.java`
- `initiatePayment()`: thêm ownership check — chỉ chủ order mới tạo được link MoMo; User khác gọi API trực tiếp nhận `UNAUTHORIZED`.

---

## [2026-06-16 #88] – Feature: Đặt nhiều loại bàn + Guest ordering flow

### Backend (`restaurant/`)

#### `OrderServiceImpl.java`
- Xóa constraint `TABLE_TYPE_MUST_BE_SAME` — cho phép tạo 1 order chứa nhiều loại bàn (STANDARD + SPECIAL + VIP).
- Đổi tính phụ phí từ `totalPrice * tableFee` (lấy bàn đầu tiên) sang `totalPrice * (1 + totalSurchargeRate)` với `totalSurchargeRate` tích lũy qua từng bàn.
- Ví dụ: SPECIAL (×1.1) + VIP (×1.2) → surcharge = 0.1 + 0.2 = 0.3 → total = subtotal × 1.3.

### Frontend (`test_anti/`)

#### `src/pages/ReservationPage.jsx`
- Xóa `typeError` state, `selectedStyle` derived variable, block check cùng loại trong `handleSelect`.
- Xóa `isDimmed` khỏi `renderSeat`, `renderBorderedSeat`, VIP left column.
- Xóa toast cảnh báo "Chỉ được chọn bàn cùng loại".

#### `src/components/TableBookingModal.jsx`
- Phụ phí hiển thị: từ dùng `primaryTable.additionalFee` → tổng `.reduce()` tất cả bàn trong `tableList` → hiện đúng khi chọn nhiều loại bàn khác nhau.

#### `src/pages/TestTablePage.jsx`
- Tạo order: `orderTables` gộp tất cả bàn từ `reservation.reservationTables` thay vì chỉ bàn hiện tại → 1 order cover toàn bộ bàn trong reservation.
- Thêm `isGuest = wrongUser && !!order` — phân biệt "sai bàn hoàn toàn" vs "người đi chung có order đang mở".
- Guest (User B): thấy menu, chọn và thêm món được; tab thanh toán hiển thị "Đơn hàng đang được quản lý bởi [User A]" thay vì nút thanh toán/hủy.
- Owner check: `handleThanhToan`, `canUseTable`, overlay wrongUser đều phân biệt guest vs blocked.
- Polling guest: mỗi 5 giây check order status; khi PAID/CANCELLED → toast + tự navigate về `/` sau 2.5 giây.

---

## [2026-06-15 #87] – Frontend: Đăng xuất tài khoản bàn qua dropdown

### Frontend (`test_anti/`)

#### `src/components/Navbar.jsx`
- Bỏ `disableDropdown` chặn click: user button của tài khoản bàn giờ mở dropdown bình thường (arrow chevron luôn hiển thị).
- Dropdown tài khoản bàn hiện menu tối giản: chỉ hiển thị tên + label **"Tài khoản bàn"** + nút **Đăng xuất** (ẩn Trang cá nhân, Trang chủ, Site admin).
- Nút Đăng xuất trong dropdown: khi `disableDropdown=true` gọi `onLogout?.()` trực tiếp (không `navigate('/')`) → người dùng tiếp theo thấy màn pre-login ngay tại trang bàn; tài khoản thường vẫn dùng `handleLogout()` cũ.

#### `src/components/Navbar.css`
- Xóa class `.nb-table-logout` / `.nb-table-logout-label` (không còn dùng nút riêng biệt nữa).

---

## [2026-06-15 #86] – Frontend: Tối ưu giao diện mobile TestTablePage + fix chatbot đè nút giỏ hàng

### Frontend (`test_anti/`)

#### `src/App.css`
- **Fix bug floating buttons chồng nhau:** `.floating-cart-btn` đổi từ `position: fixed` (tự định vị) sang `position: relative` — nút cart và nút checkout giờ stack đúng trong flex group, không còn đè nhau.
- `.floating-cart-group`: dịch vị trí về `bottom: 24px; right: 20px`, thêm gap hợp lý.
- `.category-bar-wrapper`: thêm `position: sticky; top: 0; z-index: 40` — thanh danh mục giữ nguyên khi cuộn thực đơn.
- `menu-grid` ở `≤768px` và `≤480px`: giữ **2 cột** (trước đây 480px xuống 1 cột) — hiển thị nhiều món hơn trên điện thoại.
- `main-content` mobile: tăng `padding-bottom` lên `88px` để nội dung không bị che bởi nút floating.

#### `src/components/CategoryTabs.css`
- Mobile (`≤768px`): `.category-tabs` thêm `overflow-x: auto; scrollbar-width: none` — cuộn ngang mượt, không bị cắt khi nhiều danh mục.
- Search box chuyển xuống hàng riêng (border-top), mở rộng `calc(100% - 44px)` khi focus.

#### `src/components/Cart.css`
- Mobile (`≤480px`): giỏ hàng đổi từ drawer bên phải sang **bottom sheet** — animation `slideUp`, `border-radius: 20px 20px 0 0`, handle bar ở đầu, `max-height: 88vh`.

#### `src/components/FoodCard.jsx` + `FoodCard.css`
- Thêm hàm `handleQuickAdd` — thêm 1 món vào giỏ ngay lập tức mà không cần mở overlay.
- Thêm nút **"+"** tròn (`fc-quick-add`) luôn hiển thị ở góc phải dưới thẻ món — giảm từ 2 tap xuống **1 tap** trên mobile.
- Đổi `<p className="food-card-price">` sang layout `.food-card-price-row` (flex) để chứa giá + nút "+".
- Mobile: thu nhỏ padding card, font-size tên/giá để vừa 2 cột.

#### `src/components/ChatWidget.jsx` + `ChatWidget.css`
- Import `useLocation`; tính `isTablePage = pathname.startsWith('/table/')`.
- Khi ở trang bàn: FAB và panel chatbot dịch sang **bottom-left** (`left: 20px`) tránh đè lên floating cart buttons ở bottom-right.
- Mobile: panel vẫn full-width; FAB `left: 14px; bottom: 16px` đối xứng với cart buttons bên phải.

#### `src/pages/TestTablePage.css`
- Mobile: nút thanh toán full-width, `padding: 13px` tăng touch target; pay chips lớn hơn (`padding: 8px 16px`); spacing thông tin đặt bàn thoáng hơn.

---

## [2026-06-15 #84] – Backend: Fix NPE trong updateProductStatuses

### Backend (`restaurant/`)

#### `src/main/java/com/project/restaurant/services/impl/OrderServiceImpl.java`
- `updateProductStatuses()`: thêm null check `if (ing == null) return false` — phòng thủ trường hợp `pi.getIngredient()` trả về `null` do `@SQLRestriction("is_deleted = 0")` trên `IngredientEntity` filter ra ingredient đã bị soft-delete, gây NPE khi gọi `ing.getIngredientId()`. Xử lý: product có recipe trỏ đến ingredient đã xóa sẽ bị đánh `OUT_OF_STOCK`.

> **Lưu ý:** Cơ chế cascade soft-delete recipe trong `IngredientServiceImpl.delete()` đã có từ #83 — null guard này chỉ là lớp phòng thủ cho data cũ trước khi có cascade. Để dứt điểm, chạy SQL cleanup:
> ```sql
> UPDATE recipes SET is_deleted = extract(epoch from now()) * 1000
> WHERE ingredient_id IN (SELECT ingredient_id FROM ingredients WHERE is_deleted != 0)
> AND is_deleted = 0;
> ```

---

## [2026-06-15 #83] – Backend + Frontend: Nhiều fix đồng thời

### Backend (`restaurant/`)

#### `src/main/java/com/project/restaurant/services/impl/ProductServiceImpl.java`
- Thêm import `Sort`.
- `findAllPaged()` (cả 2 overload): thêm `Sort.by("name").ascending()` vào `PageRequest` → danh sách "Tất cả" luôn sắp xếp A→Z, ổn định sau mỗi lần sửa/thêm món.

#### `src/main/java/com/project/restaurant/domain/entities/ProductEntity.java`
- Trường `description`: thêm `columnDefinition = "TEXT"` → đổi kiểu cột từ `VARCHAR(255)` sang `TEXT` trong PostgreSQL, không giới hạn độ dài mô tả.

#### `src/main/java/com/project/restaurant/configuration/SecurityConfig.java`
- Thêm `/tables` và `/tables/*` vào `PUBLIC_UNAUTHORIZE_ENDPOINT` → `GET /tables` public, user chưa đăng nhập vẫn thấy sơ đồ bàn.

#### `src/main/java/com/project/restaurant/repositories/ProductIngredientRepository.java`
- Xóa import thừa `RequestBody`.
- Thêm method `findByIngredient_IngredientId(UUID ingredientId)` để tìm tất cả recipe dùng một ingredient.

#### `src/main/java/com/project/restaurant/services/impl/IngredientServiceImpl.java`
- Inject `ProductIngredientRepository`.
- `delete()`: trước khi soft-delete ingredient, soft-delete tất cả `ProductIngredientEntity` (recipe) tham chiếu đến ingredient đó → tránh NPE trong `updateProductStatuses` khi JPA load ingredient đã xóa trả về `null`.

#### `src/main/java/com/project/restaurant/services/impl/OrderServiceImpl.java`
- `updateProductStatuses()`: thêm null check `if (ing == null) return false` để phòng thủ trường hợp recipe còn tham chiếu ingredient đã xóa (data cũ trước khi áp dụng cascade soft-delete).

### Frontend (`test_anti/`)

#### `src/pages/AdminPage/AdminMenuManagement.jsx`
- **Fix search chỉ tìm trên trang hiện tại:** thêm `debouncedSearch` state (debounce 300ms), truyền từ khóa vào `getAllPaged` / `getByCategoryPaged` → BE search server-side qua `?name=`, tìm được toàn bộ sản phẩm chứ không chỉ trang đang xem.
- **Fix item "nảy" sau khi chỉnh:** khi edit sản phẩm, thay vì reload từ server (gây re-order), cập nhật trực tiếp phần tử trong `products` state tại đúng vị trí cũ (optimistic update). Chỉ reload khi tạo mới.
- `loadData()`: thêm param `skipLoading` — khi `true` không set `loading=true`, tránh skeleton flash không cần thiết.
- Xóa `filteredProducts` useMemo (client-side filter), thay bằng `products` trực tiếp vì search giờ là server-side.

#### `src/pages/ReservationPage.jsx`
- **Hiện sơ đồ bàn cho user chưa đăng nhập nhưng chặn tương tác:**
  - `handleSelect()`: thêm guard `if (!currentUser) return` ở đầu.
  - `renderSeat`, `renderBorderedSeat`, VIP left column: `isClickable = !!currentUser && t.status === 'available'` → bàn không có `onClick` khi chưa đăng nhập.
  - Thêm banner vàng "🔒 Đăng nhập để chọn và đặt bàn" bên dưới sơ đồ khi chưa đăng nhập.

---

## [2026-06-15 #82] – Backend + Frontend: Ingredient — Thêm phân trang, đồng bộ size = 13

### Backend (`restaurant/`)

#### `src/main/java/com/project/restaurant/repositories/IngredientRepository.java`
- Đổi extend từ `CrudRepository` → `JpaRepository` để dùng `findAll(Pageable)`.
- Thêm method `findByNameContainingIgnoreCase(String name, Pageable pageable)` cho tìm kiếm theo tên.

#### `src/main/java/com/project/restaurant/services/IngredientService.java`
- Thêm method mới: `Page<IngredientEntity> findAllPaged(int page, int size, String name)`.

#### `src/main/java/com/project/restaurant/services/impl/IngredientServiceImpl.java`
- Thêm import `Page`, `PageRequest`.
- Implement `findAllPaged()`: dùng `PageRequest.of(page, size)`, nếu `name` không rỗng thì lọc theo tên.

#### `src/main/java/com/project/restaurant/controller/IngredientController.java`
- `GET /ingredients` đổi từ trả `List<IngredientDto>` sang `Page<IngredientDto>`.
- Nhận thêm `@RequestParam`: `page` (default 0), `size` (default 13), `name` (optional, tìm kiếm).
- Thêm import `Page`.

### Frontend (`test_anti/`)

#### `src/services/apiService.js`
- `ingredients.getAll`: đổi default `size = 10` → `size = 13`.

#### `src/services/adminApiService.js`
- `ingredients.getAll`: thêm tham số `(page = 0, size = 13)`, URL → `/ingredients?page=${page}&size=${size}`.
- Thêm `ingredients.getAllFlat()`: gọi `size=10000` để lấy toàn bộ danh sách dùng cho dropdown.

#### `src/pages/AdminPage/AdminStorageManagement.jsx`
- Đổi `ITEMS_PER_PAGE` từ `8` → `13`.
- Đổi badge đếm trong tiêu đề từ `items.length` (số item trang hiện tại) → `totalElements` (tổng toàn bộ).

---

## [2026-06-14 #81] – Frontend: AdminReservationManagement — Fix layout combined-main + tách FloorPlanBg thành shared component

### Frontend (`test_anti/`)

#### `src/components/FloorPlanBg.jsx` *(file mới)*
- Tách 3 hàm `Plant`, `Window`, `FloorPlanBg` từ `ReservationPage.jsx` ra thành shared component.
- Nhận prop `className` để mỗi nơi dùng có thể style riêng.

#### `src/pages/ReservationPage.jsx`
- Xóa định nghĩa local của `Plant`, `Window`, `FloorPlanBg`.
- Thêm `import FloorPlanBg from '../components/FloorPlanBg'`.

#### `src/pages/AdminPage/AdminReservationManagement.jsx`
- **Fix `ALL_ROWS` thừa cột:** mỗi hàng có thêm `null` ở đầu (8 cột) so với ReservationPage (7 cột) → gây layout giãn ngang và N-04 bị đẩy ra ngoài màn hình. Sửa về đúng 7 cột.
- Thêm `import FloorPlanBg from '../../components/FloorPlanBg'`.
- Thay 2 div `.admin-res-wall` (top/bottom) bằng `<FloorPlanBg className="admin-floor-plan-bg" />`.
- Thêm `style={{ position: 'relative', zIndex: 1 }}` cho `combined-wrapper` để nổi trên SVG.

#### `src/pages/AdminPage/AdminReservationManagement.css`
- Xóa style `.admin-res-wall` (không còn dùng).
- Thêm `.admin-floor-plan-bg`: `position: absolute; inset: 0; width/height: 100%; z-index: 0`.
- Đổi `background: #fbfdfb` → `#faf7f0` và thêm `overflow: hidden` cho `.admin-res-floor`.
- Thêm `.admin-res-floor .combined-main { flex: 1; min-width: 0 }` — kéo dài grid bàn fill hết chiều ngang còn lại sau cột VIP.
- Thêm `.admin-res-floor .mhall-row { grid-template-columns: repeat(7, minmax(70px, 1fr)) }` — 7 cột co giãn thay vì cố định 88px, xóa khoảng trắng thừa bên phải sơ đồ.

---

## [2026-06-14 #80] – Backend: AiService — Nhấn mạnh N-04 có 2 mặt cửa sổ

### Backend (`restaurant/`)

#### `src/main/java/com/project/restaurant/ai/AiService.java`
- Cập nhật mô tả N-04: ghi rõ "BÀN DUY NHẤT CÓ 2 MẶT CỬA SỔ" (tường trên + tường phải) để phân biệt với N-01/N-02/N-03 chỉ có 1 mặt cửa sổ.
- Thêm dòng nhắc ở phần QUAN TRỌNG: khi được hỏi so sánh, AI **bắt buộc** đề cập điểm này.

---

## [2026-06-14 #79] – Backend: AiService — Hiệu chỉnh mô tả sơ đồ bàn theo layout thực tế

### Backend (`restaurant/`)

#### `src/main/java/com/project/restaurant/ai/AiService.java`

**Sửa mô tả sai lệch so với `ReservationPage.jsx`:**
- **N-01**: bỏ "gần cây trang trí góc trái" (không tồn tại) → "góc trái khu sảnh chính (giáp khu VIP)".
- **N-02**: làm rõ chậu cây ở "giữa cửa sổ 1 và 2", không phải phía trên N-02.
- **N-03**: bổ sung "có chậu cây trang trí ngay phía trên" (plant tại `cx=690` trong SVG được ghi rõ là gần N-03).
- **N-04**: đổi "sát cửa sổ thứ 4" → "gần cửa sổ thứ 4" (N-04 ở col 6, x≈794–900; cửa sổ 4 ở x=720–800, N-04 nằm về bên phải cửa sổ chứ không sát trực tiếp).
- **N-08/N-09**: đổi "giữa sảnh" → "nửa trái sảnh" (N-08 ở col 0, N-09 ở col 2 — không phải trung tâm ngang).
- **S-01**: tách riêng mô tả "nửa phải sảnh, bàn lớn Special".
- **S-02**: tách riêng, bổ sung rõ "góc phải hàng giữa, gần cửa sổ tường phải".
- **V-05/V-06 (sửa quan trọng)**: bỏ hoàn toàn "nằm ngay phía trên lối vào" (sai — lối vào ở x=620–820, V-05/V-06 ở x≈423–529, lệch trái). Thay bằng mô tả đúng: "phía dưới sảnh, lệch về bên trái so với lối vào"; V-05 có chậu cây bên trái (`cx=225`); V-06 gần chậu cây trái cổng vào (`cx=602`).
- Cập nhật phần QUAN TRỌNG: ghi rõ lối vào ở giữa-phải tường dưới; V-05/V-06 không phải ngay trên cổng.
- Cập nhật tóm tắt nhanh: "Muốn gần lối vào, không gian VIP nhỏ" → "Muốn không gian VIP nhỏ, phía dưới sảnh (gần lối vào)".

---

## [2026-06-14 #78] – Backend: AiService — Bổ sung mô tả sơ đồ bàn + chuẩn hóa format liệt kê

### Backend (`restaurant/`)

#### `src/main/java/com/project/restaurant/ai/AiService.java`

**Thêm mô tả sơ đồ bàn vào `SYSTEM_PROMPT_TEMPLATE`:**
- Bổ sung toàn bộ layout 20 bàn (3 khu: VIP trái, sảnh chính 5 hàng, V-05/V-06 gần lối vào).
- Mô tả từng bàn kèm: loại (Standard/Special/VIP), số chỗ, hệ số phụ phí, vị trí, đặc điểm.
- Ghi rõ các bàn **gần cửa sổ**: chỉ N-01–N-04 (tường trên, 4 cửa sổ) và S-02 (tường phải).
- Ghi rõ các bàn **gần cây trang trí**: N-01/N-02/N-03 (cây tường trên), N-04 (cây góc), V-05/V-06 (cây 2 bên cổng lối vào).
- Nhấn mạnh khu VIP (V-01–V-06) **KHÔNG CÓ CỬA SỔ** để AI không gợi ý sai khi khách hỏi bàn gần cửa sổ.
- Thêm dòng QUAN TRỌNG tổng kết bàn gần cửa sổ ở cuối phần sơ đồ.
- Thêm bảng tóm tắt nhanh theo nhu cầu (ánh sáng / riêng tư / gần lối vào / nhóm đông / loại bàn).

**Thêm quy tắc format liệt kê bàn:**
- Bắt buộc liệt kê tên từng bàn cụ thể (không được chỉ nói "có X bàn còn trống").
- Format mỗi bàn một dòng: `• **Tên bàn** — X chỗ — [đặc điểm nổi bật]`.

---

## [2026-06-13 #77] – Frontend: ReservationPage — Bố trí cây xanh SVG + tinh chỉnh layout grid

### Frontend (`test_anti/`)

#### `src/pages/ReservationPage.jsx`

**Thêm prop `opacity` cho component `Plant`:**
- Cho phép điều chỉnh độ mờ từng cây; mặc định `0.82` như cũ.

**Bổ sung và tinh chỉnh chậu cây SVG:**
- Thêm cây lối vào trái `(602,524)` đối xứng với cây phải `(838,524)`.
- Thêm cây tường trên: `(330,22)` giữa N-01 và N-02.
- Thêm cây tường đáy gần V-05: `(225,526)`.
- Xóa các cây gây nhiễu hoặc sai vị trí: góc trái VIP `(68,42/508)`, vách ngăn VIP `(170,130/225/318)`, góc bổ sung `(36,24/526)`, privacy screen V-06 `(576/598)`, island V-05 `(370/392)`, tường phải `(856,268)`, giữa N-09–S-01 `(574,278)`, giữa N-02–N-03 `(520,22)`.
- Dịch cây lối vào trái: `622` → `580` → `602` (căn đối xứng với cây phải).
- Dịch cây tường trên: `356` → `330` (giữa N-01 và N-02 sau khi xóa cột trống).
- Dịch cây tường đáy: `460` → `310` → `225` (ra xa V-05, gần góc trái).

**Xóa cột trống (col 0) khỏi `ALL_ROWS`:**
- Mọi hàng đều có `null` ở index 0 → loại bỏ để grid gọn hơn.
- 5 hàng giảm từ 8 ô xuống 7 ô mỗi hàng.

#### `src/pages/ReservationPage.css`

**Cập nhật `.mhall-row` và tất cả breakpoints:**
- `grid-template-columns`: `repeat(8, ...)` → `repeat(7, ...)` ở 4 breakpoints (88px / 72px / 60px / 46px).

---

## [2026-06-13 #76] – Frontend: ReservationPage — Tinh chỉnh SVG background (lối vào, cửa sổ, cây)

### Frontend (`test_anti/`)

#### `src/pages/ReservationPage.jsx`

**Dịch lối vào sang phải:**
- Gap tường đáy: `320–520` → `620–820` (dịch +300) để tránh đè lên V-05/V-06.
- Cập nhật đồng bộ: 2 cột cửa, 2 arc swing, thảm (`rect`), 2 đường kẻ thảm, nhãn "LỐI VÀO" (center x: 420 → 720).

**Thêm cửa sổ tường trên:**
- Thêm `Window x1={720} x2={800}` — lấp khoảng trống giữa cửa sổ cũ (640) và góc tường phải.

**Làm lại bố cục chậu cây (4 → 7 cây, 3 kích cỡ):**
- Xóa toàn bộ 4 cây cũ, thay bằng 7 cây bố trí có chủ đích:
  - `r=12`: góc trên phải `(876,22)` sát giao tường trên–phải; góc phải lối vào `(838,524)`.
  - `r=11`: góc trên trái VIP `(68,42)`; góc dưới trái VIP `(68,508)`.
  - `r=10`: tường trên gần N-03 `(690,42)`; tường phải giữa 2 cửa sổ `(856,268)`.
- Xóa cây cạnh trái lối vào (cx=602) — nằm lấn vào khu bàn.

---

## [2026-06-12 #75] – Frontend: ReservationPage — Làm lại giao diện khu VIP + khôi phục SVG background

### Frontend (`test_anti/`)

#### `src/pages/ReservationPage.jsx`

**Khôi phục SVG background (`FloorPlanBg`):**
- Thêm lại component `Plant` và `FloorPlanBg` sau khi bị xóa ở phiên trước.
- Tách component `Window` riêng để tái sử dụng cho cửa sổ tường trên và tường phải.
- SVG background gồm: nền sàn tile, vùng VIP tô `#fdf6e3`, tường ngoài 4 cạnh, 3 cửa sổ tường trên, 2 cửa sổ tường phải, 4 chậu cây, lối vào có arc cửa + thảm + nhãn "LỐI VÀO".

**Xóa 2 chậu cây lấn vào vị trí bàn:**
- Xóa `Plant cx={840} cy={60}` — nằm đè lên khu vực bàn N-04.
- Xóa `Plant cx={560} cy={520}` — nằm đè lên khu vực bàn V-06.

#### `src/pages/ReservationPage.css`

**Đổi style `.rmap-left-cell` từ card sang phòng:**
- Xóa `border: 2px solid #d1a520` và `border-radius: 10px` — ô không còn trông như card nổi.
- Đổi thành `border: 2px solid transparent` + `border-radius: 0` + `background: transparent`.
- `.rmap-left-cell-selected`: chuyển từ `border-color` sang `box-shadow: inset 0 0 0 2px #F59E0B` + `background: rgba(245,158,11,0.07)`.

**Thêm nền cho khu VIP:**
- `.rmap-left`: thêm `background: #fdf6e3` — khớp màu vùng VIP trong SVG background.

---

## [2026-06-12 #74] – Frontend: ReservationPage — Refactor vách VIP sang CSS + fix layout

### Frontend (`test_anti/`)

#### `src/pages/ReservationPage.jsx`

**Xóa khu bếp khỏi SVG:**
- Xóa constants `kitX`, `kitH`; xóa 2 rect nền bếp, pattern `fpHatch`, 2 đường vách tường bếp, text label "BẾP".

**Chuyển vách phòng VIP từ SVG sang CSS:**
- Xóa toàn bộ phần SVG phức tạp: 5 đoạn tường phải VIP, 4 cửa arc, 3 vách ngang (`vipDivY`), constants `vipDivY`/`dSz`/`vipDoorY`.
- SVG `FloorPlanBg` giờ chỉ còn: nền sàn, tường ngoài, cửa sổ, chậu cây, lối vào — không có phần nào cần khớp với DOM.

**Fix class `.floor-plan-bg` bị linter xóa:**
- Thêm lại rule `.floor-plan-bg { position: absolute; inset: 0; ... }` vào CSS.

**Fix `.floor-map` mất `position: relative`:**
- Linter đã xóa `position: relative` khỏi `.floor-map`, khiến SVG thoát khỏi container và bàn render bên dưới thay vì overlay. Đã khôi phục.

#### `src/pages/ReservationPage.css`

**Vách phòng VIP bằng CSS:**
- `.rmap-left`: `gap: 0`, `padding-right: 0`, `border-right: 4px solid #1c1c1c` làm tường phải VIP; `align-self: stretch` để column kéo dài bằng cột chính.
- `.rmap-left-cell`: thêm `flex: 1` — 4 phòng chia đều chiều cao, tự căn theo layout thực mà không cần tính tọa độ SVG.
- `.rmap-left-cell:not(:last-child)`: `border-bottom: 3px solid #1c1c1c` làm vách ngăn giữa các phòng.
- Cập nhật responsive breakpoints (max-width: 768px, 480px): `gap: 0`, `padding-right: 0`.
- `.combined-wrapper`: `align-items: flex-start` → `align-items: stretch` để cột VIP stretch đồng bộ với cột chính.

---

## [2026-06-12 #73] – Frontend: ReservationPage — Cải thiện sơ đồ phòng VIP

### Frontend (`test_anti/`)

#### `src/pages/ReservationPage.jsx`

**Dọn nhãn khu vực trên SVG:**
- Xóa text label `PHÒNG VIP` và `KHU VỰC CHÍNH` khỏi SVG background (giữ lại `BẾP` và `LỐI VÀO`).
- Xóa `<p className="rmap-section-label">VIP Room</p>` khỏi cột trái JSX.

**Legend:**
- Chuyển `<div className="floor-legend">` ra ngoài `floor-map` div, đặt bên dưới bản đồ thay vì overlay lên trên.

**Phòng VIP riêng biệt (`FloorPlanBg`):**
- Xóa 2 chậu cây trong khu VIP (`cx=68, cy=42` và `cx=68, cy=508`).
- Thay tường phải VIP nguyên khối (có 1 cửa 80px) → 5 đoạn tường + **4 cửa nhỏ 32px** (mỗi phòng 1 cửa).
- Thêm 3 vách ngang (`vipDivY`) chia khu VIP thành **4 phòng riêng bằng nhau**.
- Vị trí vách: `[140, 275, 411]` — chia đều SVG từ y=4 đến y=546 (135–136 units/phòng).
- Vị trí cửa (`vipDoorY`): `[56, 192, 327, 463]` — mỗi cửa nằm chính giữa tường phòng tương ứng.

#### `src/pages/ReservationPage.css`

**Bỏ viền mặc định bàn VIP:**
- `.rmap-left-cell`: đổi `border: 2px solid #d1a520` → `transparent`, `background: #fffbf0` → `transparent`. Viền vàng chỉ hiện qua `.rmap-left-cell-selected` khi được chọn.
- `.rmap-bordered-cell`: tương tự — border và background về transparent. Viền chỉ hiện qua `.rmap-bordered-cell-selected`.

---

## [2026-06-10 #72] – Frontend: AdminStatisticsPage — Tab switch Bán Chạy/Chậm + Fix Hour Chart

### Frontend (`test_anti/`)

#### `src/pages/AdminPage/AdminStatisticsPage.jsx`

**Top món — 1 section tab switch (thay 2 panel cạnh nhau):**
- Gộp "Top Bán Chạy" và "Top Bán Chậm" vào 1 `st-section` duy nhất thay vì `st-row-equal-2col`.
- Header section có 2 nút tab dạng pill: `🔥 Bán Chạy` và `🐌 Bán Chậm`; active xanh / đỏ tương ứng.
- `dishTab` state (`'fast'` | `'slow'`) — switch nội dung bảng tại chỗ, không refetch.
- Tiêu đề section tự đổi theo tab đang chọn.

**Fix Hour Chart — bars không hiện:**
- Nguyên nhân: `HourChart` cũ dùng `BarChart` với `height: ${pct}%` bên trong flex container không có chiều cao xác định — bars collapse về 0.
- Viết lại `HourChart` với component riêng `.st-hc`:
  - `.st-hc` dùng `align-items: stretch; height: 130px` → tất cả cột kéo đủ chiều cao.
  - `.st-hc-track` (`flex: 1; display: flex; align-items: flex-end`) — track xám tự giãn, bar nổi từ dưới lên.
  - `.st-hc-bar` dùng `height: ${pct}%` của track (không phụ thuộc flex container nữa).
  - Tooltip `title` hiển thị giờ và số lần khi hover.
- 2 chart (đặt bàn tím / đặt order xanh dương) xếp dọc trong `st-hour-grid`.

#### `src/pages/AdminPage/AdminStatisticsPage.css`

- `.st-dish-header` — flex row căn giữa title + tabs.
- `.st-dish-tabs` / `.st-dish-tab` — pill tabs với background #f4f7f5, active state riêng cho fast (xanh) và slow (đỏ).
- `.st-rank.rank-slow` / `.rank-slow-1` — rank đỏ, hàng đầu hiện emoji 🐌.
- `.st-hc`, `.st-hc-col`, `.st-hc-track`, `.st-hc-bar`, `.st-hc-val`, `.st-hc-lbl` — styles cho hour chart mới.
- `.st-hour-grid` — flex column gap 20px chứa 2 panel khung giờ.

---

## [2026-06-10 #71] – Frontend: AdminStatisticsPage — Thêm Top Bán Chậm + Phân tích khung giờ

### Frontend (`test_anti/`)

#### `src/pages/AdminPage/AdminStatisticsPage.jsx`

**Dữ liệu mới:**
- Fetch `api.products.getAll()` song song với orders/reservations khi load.
- `slowDishes` — join tất cả sản phẩm active với `dishMap` tháng được chọn; sản phẩm chưa bán được `qty: 0`; sort ascending, lấy bottom 10.
- `resByHour[0..23]` — đếm reservation theo `startTime.getHours()` trong tháng.
- `ordersByHour[0..23]` — đếm order theo `createdAt.getHours()` trong tháng.
- Thêm `products` vào dependency array của `useMemo`.

**Top 10 Món Bán Chậm:** bảng cùng format với bán chạy; hàng đầu icon 🐌; số lượng 0 màu xám; doanh thu hiển thị `—` khi chưa bán.

**Phân tích khung giờ:** 2 biểu đồ bar (6h–23h) đặt cạnh nhau — đặt bàn (tím) và đặt order (xanh dương); label mỗi 3 tiếng (6h, 9h, 12h, ...).

---

## [2026-06-10 #70] – Fix: ProfilePage tab Gọi món không hiển thị danh sách món

### Backend (`restaurant/`)

#### `OrderController.java` — `GET /orders/my`

**Lỗi:** Tab "Lịch sử gọi món" hiển thị "Không có món nào." dù `totalPrice > 0`.

**Nguyên nhân:** Trong `getMyOrders()`, sau khi `orderMapper.mapTo(entity)` đã map items đúng, dòng tiếp theo `dto.setItems(Collections.emptyList())` ghi đè thành danh sách rỗng trước khi trả về FE. Đây là code copy từ admin list endpoint (cố tình bỏ items để tránh N+1 với hàng nghìn đơn), nhưng áp nhầm vào `/orders/my` — endpoint này chỉ trả 5 đơn/trang nên không cần tối ưu đó.

**Fix:** Xóa dòng `dto.setItems(Collections.emptyList())` khỏi `getMyOrders()`. `orderMapper.mapTo()` giữ nguyên items.

---

## [2026-06-10 #69] – Frontend: ProfilePage — Skeleton loading cho tab Đặt bàn & Gọi món

### Frontend (`test_anti/`)

#### `src/pages/ProfilePage.jsx`

**Component `ReservationSkeleton`:**
- Giả lập layout đúng shape của `prof-res-card`: icon vuông tròn (42×42) + 2 dòng text (tên bàn + meta) + 2 nút placeholder.
- Render 4 skeleton khi `loadingRes = true` thay vì spinner `prof-loading-inline` cũ.

**Component `OrderSkeleton`:**
- Giả lập layout `prof-order-card`: header 2 cột (tên bàn + badge) + 3 hàng item (tên / số lượng / giá với width 90%/70%/80%) + footer 2 cột (ngày & tổng tiền).
- Render 3 skeleton khi `loadingOrders = true`.

#### `src/pages/ProfilePage.css`

**Keyframe `skelShimmer`:** gradient `#f0f2f5 → #e4e8ee → #f0f2f5` trượt ngang `800px` trong 1.4s linear infinite.

**Class base `.prof-skel`:** áp dụng shimmer + `border-radius: 6px`.

**Class kích thước:**
- `.prof-skel-icon` — 42×42, `border-radius: 12px` (khớp icon reservation)
- `.prof-skel-title` — cao 14px, rộng 100px
- `.prof-skel-badge` — cao 20px, rộng 80px, `border-radius: 20px` (dạng pill)
- `.prof-skel-meta` — cao 11px, rộng 160px, `margin-top: 6px`
- `.prof-skel-btn` — cao 30px, rộng 64px (khớp nút Hủy bàn / Chi tiết)

`.prof-skel-card` thêm `pointer-events: none` để skeleton không tương tác được trong khi loading.

---

## [2026-06-10 #68] – BE + FE: BE-driven pagination/filter cho `/orders/my` & `/reservations/my` + các API mới

### Backend (`restaurant/`)

#### `OrderRepository.java`
- Thêm JPQL `findMyOrdersPaged()` — phân trang + filter theo `status`, `createdAt` (khoảng `from`/`to`); dùng boolean-guard `useFrom`/`useTo` để tránh null param trong JPQL (giống pattern của `searchOrders()`).
- Mở rộng `searchOrders()` — thêm filter theo `paymentTime` qua EXISTS subquery vào `TransactionEntity`.
- Thêm `existsByOrderTables_Table_TableIdAndOrderStatusIn()` — kiểm tra bàn có đơn hàng active không (thay cho check `tableStatus == OCCUPIED`).
- Thêm `findFirstActiveByTableName()` — tìm order active của một bàn bất kể ai tạo, dùng `tableName` thay `tableId`.

#### `OrderService.java` + `OrderServiceImpl.java`
- Thêm `getMyOrdersPaged(page, size, sortDir, fromDate, toDate, status)` — phân trang BE cho `/orders/my`, sort theo `createdAt`.
- Mở rộng `searchOrders()` — thêm params `payFrom`, `payTo`.
- Thêm `getActiveOrderByTableName(tableName)` — trả về `Optional<OrderEntity>` order active của bàn.
- Thêm `bulkCheckout(orderIds)` — thanh toán CASH nhiều đơn cùng lúc, tất cả phải ở `PREPARE`.
- Thêm `deleteOrder(orderId)` — [ADMIN] xóa vĩnh viễn order, hoàn nguyên ingredients + bàn nếu còn active.
- **Fix**: Đổi check tạo order từ `tableStatus == OCCUPIED` sang `existsByOrderTables...AndOrderStatusIn()` — tránh chặn nhầm khi bàn được `occupy()` trước khi tạo đơn.
- **Admin bypass**: `changeStatus()` thêm nhánh ADMIN — bỏ qua state machine, tự xử lý side-effects (bàn, validToOrder, transaction) cho từng trạng thái đích.

#### `OrderController.java`
- `GET /orders/my` đổi return type từ `List<OrderDto>` → `Page<OrderDto>`; thêm params `page`, `size`, `sort`, `from`, `to`, `status`.
- `GET /orders` (admin): thêm params `includeItems`, `payFrom`, `payTo`; thêm `displayName` + `email` vào `UserDto` trong DTO; gán `paymentMethod` + `paymentTime` từ transaction gần nhất (batch-fetch tránh N+1); thêm `createdAt` vào DTO.
- `DELETE /orders/{orderId}` — [ADMIN] xóa order.
- `POST /orders/bulk-checkout` — thanh toán CASH nhiều bàn, nhận `BulkCheckoutRequest`.
- `GET /orders/table/{tableName}/active` — trả order active của bàn.

#### `ReservationRepository.java`
- Mở rộng `findByUserNamePaged()` — thêm filter `status`, `startTime` (khoảng `from`/`to`).
- Thêm `findArrivedByTableName(tableName)` — tìm reservation `ARRIVED` của một bàn theo tên.

#### `ReservationService.java` + `ReservationServiceImpl.java`
- `getMyReservationsPaged()` thêm params `fromDate`, `toDate`, `status`.
- `findAllPaged()` đổi từ in-memory sort sang `JpaRepository.findAll(Pageable)` — fix hiệu năng.
- Thêm `deleteReservation(reservationId)` — [ADMIN] xóa vĩnh viễn reservation.
- **Admin bypass**: `changeStatus()` thêm nhánh ADMIN — xử lý đầy đủ side-effects (bàn, validToReserve, checkOutTime) cho CONFIRMED / ARRIVED / CANCELLED / COMPLETED / NO_SHOW.
- **Fix BUG-1**: Bỏ check `TABLE_IS_OCCUPIED` khi tạo reservation — bàn đang occupied có thể trống ở khung giờ trong tương lai; time-conflict đã được `countOverlappingReservation` xử lý.

#### `ReservationController.java`
- `GET /reservations/my` thêm params `from`, `to`, `status`.
- `GET /reservations` (admin): đổi return type sang `Page<ReservationDto>`, thêm params `page`, `size`.
- `DELETE /reservations/{reservationId}` — [ADMIN] xóa reservation.

#### `TableController.java` + `TableService.java` + `TableServiceImpl.java`
- `POST /tables/{tableId}/occupy` — set bàn `OCCUPIED` (khách đăng nhập vào trang bàn).
- `POST /tables/{tableId}/release` — set bàn `AVAILABLE` (khách đăng xuất chưa tạo đơn).

---

### Frontend (`test_anti/`)

#### `src/services/apiService.js`
- `api.orders.getMy()` — đổi sang BE-driven: thêm params `page`, `size`, `sort`, `from`, `to`, `status`.
- `api.orders.getAll()` — thêm params `includeItems`, `payFrom`, `payTo`.
- `api.orders.delete(id)` — `DELETE /orders/{id}`.
- `api.orders.bulkCheckout(orderIds)` — `POST /orders/bulk-checkout`.
- `api.orders.getActiveByTable(tableName)` — `GET /orders/table/{tableName}/active`.
- `api.reservations.getMyReservations()` — thêm params `from`, `to`, `status`.
- `api.reservations.getAll()` — thêm param `sort`.
- `api.reservations.cancelWithNote(id, adminNote, existingNote)` — hủy kèm lý do, ghi vào field `note`.
- `api.reservations.delete(id)` — `DELETE /reservations/{id}`.
- `api.tables.occupy(tableId)` — `POST /tables/{tableId}/occupy`.
- `api.tables.release(tableId)` — `POST /tables/{tableId}/release`.

#### `src/pages/ProfilePage.jsx`
**Tab mới "Lịch sử gọi món":**
- Thêm tab `orders` hiển thị danh sách đơn hàng của user, BE-driven phân trang.
- State mới: `ordersContent`, `orderTotalPages`, `orderPage`, `orderDateFrom`, `orderDateTo`, `orderSortDir`, `orderStatus`.
- `useEffect` fetch `api.orders.getMy()` khi `activeTab === 'orders'`, re-fetch khi bất kỳ param thay đổi.

**Tab "Lịch sử đặt bàn" — BE-driven hoàn toàn:**
- Xóa toàn bộ client-side sort/filter/page (`sortedReservations`, `filteredReservations` useMemo).
- State đổi từ `reservations[]` → `resContent`, `resTotalPages`.
- Thêm filter `resDateFrom`, `resDateTo`, `resStatus` — UI gộp 1 hàng filter bar.
- `totalPages` lấy từ BE thay vì `Math.ceil(...)` client.
- Cancel flow: sau khi hủy, refetch thay vì optimistic update.

**`ReservationIcon`:** thêm icon + màu cho status `ARRIVED` (tím) và `NO_SHOW` (xám).

---

## [2026-06-10 #67] – Frontend: AdminReservationManagement — Cải tiến modal + sơ đồ bàn

### Frontend (`test_anti/`)

#### `AdminReservationManagement.jsx`

**`StatusChangeModal` viết lại hoàn toàn:**
- Trước: dropdown chọn trạng thái → nhấn "Cập nhật".
- Sau: hiển thị tóm tắt thông tin đặt bàn + các nút hành động trực tiếp theo trạng thái hiện tại.
- Thêm flow **Hủy với lý do**: khi chọn hủy, modal chuyển sang form nhập lý do; gọi `api.reservations.cancelWithNote()` thay vì `changeStatus()`. Lý do được ghi vào `note` của reservation.
- Nút đóng modal đổi từ `x` sang `✕`.

**Hàm `getElapsedTime(startStr)`:** tính thời gian đã trôi qua kể từ `startTime` → hiển thị dưới dạng "X phút" hoặc "Xg Yphút".

**Sơ đồ bàn (AdminFloorSeat):**
- Thêm visual status `'cash'` — hiển thị màu riêng (`rmap-seat-cash`) cho bàn đang chờ thu tiền mặt.
- Bỏ label "Đang chọn" khỏi bàn đang selected (không còn `isSelected` highlight logic).

**Label trạng thái:** `PENDING` → đổi label hiển thị thành **"Chờ Thanh Toán"**.

---

## [2026-06-10 #66] – Frontend: AdminOrderManagement — Bộ lọc ngày + chip status + copy ID

### Frontend (`test_anti/`)

#### `AdminOrderManagement.jsx`

**Bộ lọc ngày thanh toán (`payFrom` / `payTo`):**
- Thêm 2 input `<input type="date">` lọc theo ngày thanh toán (truyền vào `api.orders.getAll()`).
- `hasDateFilter` — flag kiểm tra có đang dùng bộ lọc ngày không (dùng cho UI).
- `useEffect` phụ thuộc vào `payFrom`, `payTo` → tự reload khi thay đổi.

**Chip filter trạng thái:**
- Bỏ `<select>` dropdown → thay bằng dãy button chip (bo tròn, màu theo từng status).
- Chip active có border đậm + background màu tương ứng.

**`CopyButton` component:**
- Nút nhỏ `⎘` bên cạnh order ID — click copy UUID vào clipboard; đổi thành `✓` trong 1.5 giây.

**Modal chi tiết đơn hàng:**
- `shortId` — 6 ký tự đầu UUID (uppercase, bold) + phần còn lại nhỏ hơn + `CopyButton`.
- Hiển thị `displayName` thay vì `userName` (fallback sang `userName` nếu không có).
- Bỏ comment block stats (đã comment-out) và biến `filteredOrders` không dùng.

---

## [2026-06-10 #65] – Frontend: TestTablePage — Cải tiến lớn luồng walk-in + multi-table

### Frontend (`test_anti/`)

#### `TestTablePage.jsx`

**Phát hiện bàn bị chiếm bởi người khác (`tableOccupiedByOther`):**
- Khi load: nếu bàn ở trạng thái `OCCUPIED` nhưng không tìm được order của user hiện tại → set `tableOccupiedByOther = true`.
- Ngoại lệ: tài khoản bàn (`table_<tên>`) luôn được bỏ qua vì trạng thái OCCUPIED có thể do chính họ để lại từ lần refresh trước.

**`loadOpenOrderForTable` — fallback 2 bước:**
- Bước 1: tìm trong orders của user hiện tại (như cũ).
- Bước 2 (mới): nếu không tìm được → gọi `api.orders.getActiveByTable(tableName)` để lấy order active của bàn (bất kể ai tạo). Hỗ trợ tài khoản bàn mặc định.

**`loadReservationOrders(reservationId)`:** fetch tất cả orders của một reservation → lưu vào `allReservationOrders`.

**Đánh dấu bàn occupied khi đăng nhập:**
- Gọi `api.tables.occupy(tableId)` ngay khi `loadReservationAndTable` chạy (fire-and-forget).

**Reservation ARRIVED không giới hạn thời gian:**
- Trước: ARRIVED cũng bị kiểm tra time-window như CONFIRMED.
- Sau: ARRIVED luôn hiển thị (khách đang ngồi cho đến khi thanh toán).

**Tài khoản bàn auto-logout khi có ARRIVED reservation:**
- Nếu `currentUser.startsWith('table_')` và `wrongUser = true` → tự logout → chuyển sang form đăng nhập cá nhân với thông báo hướng dẫn.

**Google Sign-In trong form đăng nhập cá nhân:**
- Khi `loginMode === 'personal'`: khởi tạo nút Google Sign-In qua `window.google.accounts.id.initialize()` sau 300ms.

**Cash payment polling:**
- `cashRequested` state + `localStorage` persistence (`cashReq_<orderId>`).
- Poll `api.orders.getById()` mỗi 3 giây khi `cashRequested = true` và order ở `PREPARE`.
- Khi PAID: xóa flag, hiện toast, auto-navigate về `/` (hoặc logout nếu là tài khoản bàn).

**`userOrderSnapshotRef`:** snapshot Map `productId → quantity` tại thời điểm load order — dùng để phân biệt món gốc vs món thêm sau.

---

## [2026-06-10 #64] – Frontend: apiService.js — Thêm các API mới

### Frontend (`test_anti/`)

#### `src/services/apiService.js`

**`api.orders`:**
- `getAll()` — thêm params `includeItems` (boolean), `payFrom` (date string), `payTo` (date string).
- `delete(id)` — `DELETE /orders/{id}` (admin xóa order).
- `bulkCheckout(orderIds)` — `POST /orders/bulk-checkout` thanh toán CASH nhiều bàn.
- `getActiveByTable(tableName)` — `GET /orders/table/{name}/active` lấy order active của bàn.

**`api.tables`:**
- `occupy(tableId)` — `POST /tables/{id}/occupy` đánh dấu bàn OCCUPIED.
- `release(tableId)` — `POST /tables/{id}/release` trả bàn về AVAILABLE.

**`api.reservations`:**
- `getAll()` — thêm param `sort` (mặc định `'createdAt,desc'`).
- `cancelWithNote(id, adminNote, existingNote)` — `PATCH` với `{ reservationStatus: 'CANCELLED', note }` ghi lý do vào note.
- `delete(id)` — `DELETE /reservations/{id}` (admin xóa reservation).

---

## [2026-06-10 #63] – Backend: Order list cải tiến — lọc ngày, N+1 fix, trường mới

### Backend (`restaurant/`)

#### `OrderController.java`

**Tham số mới cho `GET /orders`:**
- `payFrom` / `payTo` (date string `yyyy-MM-dd`) — lọc orders theo ngày thanh toán.
- `includeItems` (boolean, default `false`) — bao gồm `items` trong response khi `true`; mặc định trả về danh sách rỗng để tránh N+1.

**N+1 fix — batch-fetch transactions:**
- Sau khi query page orders, collect tất cả `orderIds` trên trang → gọi `TransactionRepository.findByOrder_OrderIdIn(orderIds)` 1 lần duy nhất.
- Dùng `Collectors.toMap` với merge function ưu tiên transaction `SUCCESS`, sau đó lấy gần nhất theo `paymentTime`.
- Gán `paymentMethod` và `paymentTime` vào DTO từ transaction kết quả.

**Thêm `createdAt`, `displayName`, `email` vào DTO trong list view.**

**Sắp xếp mặc định:** đổi từ `orderId DESC` sang `createdAt DESC NULLS LAST`.

#### `OrderDto.java`
- Thêm trường `createdAt` (`LocalDateTime`).
- Thêm `paymentMethod` (`PaymentMethod`) và `paymentTime` (`LocalDateTime`) — populated từ transaction gần nhất trong list view.

#### `OrderRepository.java`
- `searchOrders()` — thêm params `usePayFrom`, `payFrom`, `usePayTo`, `payTo` và điều kiện JPQL lọc transaction theo thời gian.
- `findFirstActiveByTableName(tableName, statuses)` — JPQL query lấy order active đầu tiên của một bàn.
- `existsByOrderTables_Table_TableIdAndOrderStatusIn()` — kiểm tra bàn có order active không.

#### `TransactionRepository.java`
- `findByOrder_OrderIdIn(orderIds)` — batch fetch transactions cho nhiều orders (tránh N+1).
- `findFirstByOrder_OrderIdOrderByPaymentTimeDesc()` — viết lại bằng JPQL với filter `transactionStatus = PENDING` và sort theo `transactionId DESC` để tránh vấn đề null sort khi `paymentTime` là null với transaction PENDING.

---

## [2026-06-10 #62] – Backend: Endpoint mới — occupy/release bàn, bulk checkout, delete

### Backend (`restaurant/`)

#### `TableController.java`
- `POST /tables/{tableId}/occupy` — đánh dấu bàn OCCUPIED (khách đăng nhập vào trang bàn).
- `POST /tables/{tableId}/release` — trả bàn về AVAILABLE (khách đăng xuất chưa tạo đơn).
- Cả 2 endpoint yêu cầu `ADMIN` hoặc `CUSTOMER`.

#### `TableService.java` + `TableServiceImpl.java`
- Thêm `markOccupied(UUID tableId)` và `releaseTable(UUID tableId)`.

#### `OrderController.java`
- `DELETE /orders/{orderId}` — admin xóa đơn hàng (soft delete, hoàn nguyên ingredients + bàn nếu còn active).
- `GET /orders/table/{tableName}/active` — lấy order active của một bàn bất kể ai tạo (PENDING / PREPARE / AWAITING_PAYMENT).
- `POST /orders/bulk-checkout` — thanh toán CASH cho nhiều bàn cùng lúc.

#### `ReservationController.java`
- `DELETE /reservations/{reservationId}` — admin xóa vĩnh viễn một reservation; tự dọn side-effects (giải phóng bàn nếu ARRIVED, reset `validToReserve`, null FK trong orders liên quan).
- `GET /reservations` — chuyển từ `List` sang `Page` response; sử dụng Spring Data `Pageable` thay vì phân trang in-memory.

#### `ReservationRepository.java`
- `findArrivedByTableName(tableName)` — tìm reservation đang ở trạng thái ARRIVED của một bàn (không giới hạn ngày).

---

## [2026-06-10 #61] – Backend: Admin bypass state machine — Order + Reservation

### Backend (`restaurant/`)

#### `OrderServiceImpl.java` — `changeStatus()`

**Admin bypass:**
- Khi caller có role `ADMIN`, bỏ qua toàn bộ customer state machine.
- `PAID`: gọi `handlePaid()` nếu order chưa PAID (tránh side-effect kép), sau đó save.
- `CANCELLED`: gọi `handleCancelled()` chỉ khi order còn active (bỏ qua nếu đã PAID hoặc đã CANCELLED để tránh hoàn nguyên sai).
- Các trạng thái khác: set trực tiếp và save.

**Customer state machine — sửa lỗi:**
- `PAID` flow: thêm `return orderRepository.save(order)` sau `handlePaid()` (trước đây bị thiếu, fall-through sang cuối hàm).
- `CANCELLED` flow: set `order.setOrderStatus(CANCELLED)` rõ ràng, thêm `return` sớm.

#### `ReservationServiceImpl.java` — `changeStatus()`

**Admin bypass:**
- `CONFIRMED`: set trực tiếp.
- `ARRIVED`: set + mark all tables OCCUPIED.
- `CANCELLED`: giải phóng bàn nếu đang ARRIVED; reset `validToReserve` nếu chưa phải terminal status.
- `COMPLETED`: set + mark tables AVAILABLE + set `checkOutTime` + reset `validToReserve`.
- `NO_SHOW`: set + mark tables AVAILABLE + reset `validToReserve`.
- Default: set trực tiếp.

**Customer state machine — sửa lỗi:**
- `ARRIVED`: khi CONFIRMED → ARRIVED, mark tất cả bàn trong reservation về OCCUPIED (trước đây bỏ qua).
- Thêm `else throw AppException(RESERVATION_STATUS_INVALID)` cho các transition không hợp lệ (trước đây im lặng).

**`handleCancelled()` — sửa điều kiện:**
- Trước: `LocalDateTime.now().isAfter(reservedDate.plusHours(2))` — sai (cộng 2 giờ vào ngày đặt, không phải giờ bắt đầu).
- Sau: `!isAdmin && LocalDateTime.now().isAfter(startTime.minusHours(2))` — đúng: chặn nếu còn dưới 2 tiếng trước giờ nhận bàn (admin bypass).

**`ErrorCode.RESERVATION_CANNOT_CANCEL`:** cập nhật message sang tiếng Việt, phản ánh đúng logic mới.

---

## [2026-06-10 #60] – Backend: Sửa các bug quan trọng (BUG-1 đến BUG-5)

### Backend (`restaurant/`)

#### BUG-1 — Reservation: Không cho đặt bàn khi bàn đang OCCUPIED
**File:** `ReservationServiceImpl.java`
- **Bug:** `createReservation()` kiểm tra `tableStatus == OCCUPIED` → throw `TABLE_IS_OCCUPIED`. Sai: bàn có thể đang bận nhưng sẽ trống vào khung giờ được yêu cầu.
- **Fix:** Bỏ check `TABLE_IS_OCCUPIED`. Conflict time đã được kiểm tra chính xác bởi `countOverlappingReservation()`.

#### BUG-2 — MoMo retry: Reset về PENDING thay vì PREPARE
**File:** `OrderServiceImpl.java` — `retryMomoPayment()`
- **Bug:** Khi MoMo thất bại, order reset về `PENDING` — buộc admin phải xác nhận lại từ đầu.
- **Fix:** Reset về `PREPARE` — bếp đã xác nhận rồi, chỉ cần thanh toán lại.

#### BUG-3 — MoMo IPN: Xử lý callback khi order đã bị hủy
**File:** `OrderServiceImpl.java` — `handleMomoIpnSuccess()`
- **Bug:** Nếu IPN SUCCESS đến sau khi order đã bị admin hủy → order trở thành PAID nhưng bàn/ingredients đã được hoàn trả → state không nhất quán.
- **Fix:** Guard check `if (order.orderStatus == CANCELLED) { log.warn(...); return order; }`.

#### BUG-4 — ReservationScanner: Double save user entity
**File:** `ReservationScanner.java`
- **Bug:** Sau khi gọi `reservationService.freeTable(reservation)` (đã save user bên trong), scanner còn gọi thêm `userRepository.save(user)` trên proxy entity → có thể ghi đè dữ liệu mới.
- **Fix:** Bỏ đoạn `userRepository.save(user)` dư thừa.

#### BUG-5 — TransactionRepository: Sort null paymentTime sai kết quả
**File:** `TransactionRepository.java`
- **Bug:** `findFirstByOrder_OrderIdOrderByPaymentTimeDesc()` sort theo `paymentTime DESC`, nhưng transaction PENDING có `paymentTime = null` → một số DB đặt null lên đầu hoặc cuối không nhất quán → có thể trả về transaction FAILED.
- **Fix:** Viết lại bằng JPQL với filter `transactionStatus = PENDING` và sort theo `transactionId DESC` (UUID tăng dần, đảm bảo nhất quán trên mọi DB).

#### BUG-MISC — Tạo order: Block nhầm bàn đang walk-in
**File:** `OrderServiceImpl.java` — `createOrder()`
- **Bug:** Kiểm tra `tableStatus == OCCUPIED` để block tạo order. Sai: `api.tables.occupy()` cũng set OCCUPIED khi khách đăng nhập vào trang bàn (trước khi tạo đơn).
- **Fix:** Đổi sang `orderRepository.existsByOrderTables_Table_TableIdAndOrderStatusIn(tableId, activeStatuses)` — chỉ block khi bàn đang có đơn hàng active thực sự.

---

## [2026-06-10 #59] – Frontend: ProfilePage — Dọn dẹp UI lịch sử đặt bàn

### Frontend (`test_anti/`)

#### `ProfilePage.jsx`
- Bỏ tiêu đề `<h2>Lịch sử đặt bàn</h2>` khỏi header row.
- Chuyển thanh chọn ngày (TỪ NGÀY / ĐẾN NGÀY) lên trên cùng, trước sort button.
- Header row giờ chỉ còn nút sort (↓ Mới nhất / ↑ Cũ nhất).

#### `ProfilePage.css`
- `.prof-history-header`: đổi `justify-content` từ `space-between` → `flex-end`, bỏ `flex-wrap` và `gap` không còn cần thiết.

---

## [2026-06-10 #58] – Frontend: ReservationPage — Bỏ spinner trên tab + Ẩn bàn không khớp loại

### Frontend (`test_anti/`)

#### `ReservationPage.jsx`
- Bỏ spinner `reservationLoading` khỏi tab header "Tìm kiếm".
- Ẩn hoàn toàn bàn không khớp `filterStyle` (kể cả occupied/reserved) thay vì chỉ dim.

#### `ReservationPage.css`
- Thêm `.rmap-left-cell-placeholder` giữ chiều cao 88px cho VIP cột trái khi bị ẩn.

---

## [2026-06-10 #57] – Frontend: ReservationPage — Ẩn bàn không khớp loại khi lọc

### Frontend (`test_anti/`)

#### `ReservationPage.jsx`

**Trước:** khi `filterStyle` được chọn, chỉ dim (làm mờ) các bàn available không khớp loại. Bàn đang dùng (occupied/reserved) vẫn hiển thị bình thường bất kể loại.

**Sau:** khi `filterStyle` được chọn, **ẩn hoàn toàn** mọi bàn không khớp loại (kể cả occupied/reserved), thay bằng ô trống giữ nguyên layout lưới.

- `renderSeat()` — thêm guard: `if (filterStyle && t.style !== filterStyle) return <div className="rmap-empty" />`.
- `renderBorderedSeat()` — tương tự.
- VIP cột trái — thêm guard: render `<div className="rmap-left-cell-placeholder" />` thay vì seat khi không khớp loại.
- Bỏ `filterStyle` ra khỏi điều kiện `isDimmed` (không còn cần thiết vì bàn không khớp đã bị ẩn).

#### `ReservationPage.css`
- Thêm `.rmap-left-cell-placeholder` — placeholder giữ chiều cao 88px cho VIP cột trái khi bị ẩn.

---

## [2026-06-10 #56] – Frontend: ReservationPage — Nút Tìm kiếm / Reset + Filter bàn theo loại

### Frontend (`test_anti/`)

#### Tổng quan
Sidebar phải của trang đặt bàn được tái cấu trúc thành **1 panel thống nhất** với 2 tab chuyển đổi. Tab "Tìm kiếm" có bộ lọc đầy đủ với nút xác nhận rõ ràng.

#### `ReservationPage.jsx`

**Tách pending / applied state cho bộ lọc:**
- Trước: inputs trực tiếp thay đổi `filterDate/filterTime/filterStyle` → fetch ngay lập tức.
- Sau: inputs thay đổi `pendingDate/pendingTime/pendingStyle` (chưa áp dụng). Chỉ khi bấm **Tìm kiếm** mới copy pending → applied và trigger fetch.

**Thêm `handleSearch()`:** copy pending → applied, reset selection.

**Thêm `handleReset()`:** reset cả pending lẫn applied về mặc định:
- Ngày = hôm nay (`todayStr()`)
- Giờ = slot tiếp theo dựa vào giờ hiện tại (`getDefaultFilterTime()`)
- Loại bàn = tất cả (`null`)

**Sidebar panel gộp 2 tab:**
- Tab "Tìm kiếm": date picker, giờ bắt đầu, loại bàn (Tất cả / Thường / Special / VIP), nút **↺ Reset** + **Tìm kiếm**.
- Tab "Lịch đặt bàn": danh sách reservation của user.

**Filter loại bàn (`filterStyle`):**
- Dim các bàn available không khớp loại trên sơ đồ khi filterStyle được chọn.
- Logic: `isDimmed = isClickable && ((filterStyle && style !== filterStyle) || (selectedStyle && style !== selectedStyle))`.

#### `ReservationPage.css`
- Thêm `.res-filter-actions`, `.res-filter-btn-reset`, `.res-filter-btn-search`.
- Thêm `.res-style-filter`, `.res-style-btn`, `.res-style-btn-active`.
- Thêm `.res-side-panel`, `.res-side-tabs`, `.res-side-tab`, `.res-side-tab-active`, `.res-side-tab-badge`.
- Thêm `.res-side-content`, `.res-side-content-label`, `.res-side-history`.

#### Kiểm tra admin — chuyển trạng thái bàn
- **Reservation status**: Admin ĐÃ có — `AdminTableDetailModal.jsx` nút "Đổi trạng thái" mở `statusModal` → gọi `api.reservations.changeStatus()`. Flow: PENDING → CONFIRMED → ARRIVED → COMPLETED / CANCELLED / NO_SHOW.
- **Table physical status (AVAILABLE/OCCUPIED/RESERVED)**: Admin CHƯA có nút đổi trực tiếp. Trạng thái bàn được BE tự quản lý theo vòng đời order/reservation. Cần thêm nếu muốn admin can thiệp thủ công.

---

## [2026-06-10 #55] – Backend: Soft Delete toàn bộ Entity (14 bảng)

### Backend (`restaurant/`)

#### Tổng quan

Áp dụng **soft delete** cho 14 entity theo pattern Hibernate:
- `@SQLDelete` — ghi đè câu lệnh `DELETE` bằng `UPDATE ... SET is_deleted = extract(epoch from now()) * 1000` (timestamp milliseconds), thay vì xóa vật lý.
- `@SQLRestriction("is_deleted = 0")` — tự động thêm điều kiện `WHERE is_deleted = 0` vào mọi truy vấn SELECT; bản ghi đã xóa bị ẩn hoàn toàn khỏi ứng dụng.
- Field `isDeleted` — kiểu `Long`, `@Builder.Default = 0L`, `nullable = false`.

`InvalidatedToken` **không áp dụng** — đây là bảng JWT blacklist; soft delete sẽ khiến token đã logout trở nên hợp lệ trở lại (lỗ hổng bảo mật).

Vì `ddl-auto=update`, Hibernate tự động thêm cột `is_deleted` khi restart. Cần chạy migration thủ công cho dữ liệu cũ:
```sql
UPDATE users              SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE categories         SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE products           SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE ingredients        SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE orders             SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE order_items        SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE order_table        SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE reservation        SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE reservation_table  SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE reviews            SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE tables             SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE table_type         SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE transactions       SET is_deleted = 0 WHERE is_deleted IS NULL;
UPDATE recipes            SET is_deleted = 0 WHERE is_deleted IS NULL;
```

#### `restaurant/.../domain/entities/UserEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE users SET is_deleted = extract(epoch from now()) * 1000 WHERE user_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Chuyển unique constraint `user_name`, `email`, `google_id` từ `@Column(unique = true)` sang composite `@UniqueConstraint(columnNames = {"<col>", "is_deleted"})` trong `@Table` — cho phép tái sử dụng username/email sau khi xóa mềm, đồng thời vẫn chặn trùng với bản ghi đang active.
- Thêm `@Builder.Default @Column(name = "is_deleted", nullable = false) private Long isDeleted = 0L`.

#### `restaurant/.../domain/entities/CategoryEntity.java`
- Thêm `@SQLDelete`, `@SQLRestriction`.
- Chuyển `@Column(name = "name", unique = true)` sang composite `@UniqueConstraint(columnNames = {"name", "is_deleted"})`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/ProductEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE products SET is_deleted = ... WHERE product_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/IngredientEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE ingredients SET is_deleted = ... WHERE ingredient_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/OrderEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE orders SET is_deleted = ... WHERE order_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/OrderItemEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE order_items SET is_deleted = ... WHERE order_item_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/OrderTableEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE order_table SET is_deleted = ... WHERE orderTableId = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/ReservationEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE reservation SET is_deleted = ... WHERE reservation_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/ReservationTableEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE reservation_table SET is_deleted = ... WHERE reservation_table_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/ReviewEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE reviews SET is_deleted = ... WHERE id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/TableEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE tables SET is_deleted = ... WHERE table_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Chuyển `@Column(name = "table_name", unique = true)` sang composite `@UniqueConstraint(columnNames = {"table_name", "is_deleted"})`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/TableTypeEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE table_type SET is_deleted = ... WHERE table_type_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/TransactionEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE transactions SET is_deleted = ... WHERE transaction_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

#### `restaurant/.../domain/entities/ProductIngredientEntity.java`
- Thêm `@SQLDelete(sql = "UPDATE recipes SET is_deleted = ... WHERE recipe_id = ?")`.
- Thêm `@SQLRestriction("is_deleted = 0")`.
- Thêm field `isDeleted`.

### Frontend (`test_anti/`)
> Không thay đổi.

---

## [2026-06-10 #54] – User/Đặt bàn & Hồ sơ: Giới hạn 5 lịch gần nhất, Phân trang 5/trang, Lọc theo thời gian

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/ReservationPage.jsx`
- **Sidebar "Lịch đặt bàn của bạn"** — Giới hạn chỉ hiển thị **5 đặt bàn gần nhất** (`.slice(0, 5)` sau khi sort ưu tiên sắp tới trước, quá khứ sau). Trước đó hiển thị toàn bộ danh sách không giới hạn.

#### `test_anti/src/pages/ProfilePage.jsx`
- **Import** — Thêm `useMemo` vào import.
- **State mới:**
  - `allReservations` / `setAllReservations` — thay thế `reservations` + `totalPages` (đã xóa); lưu toàn bộ data fetch 1 lần.
  - `resDateFrom`, `resDateTo` — bộ lọc ngày cho tab Lịch sử đặt bàn.
  - `orderPage` — trang hiện tại của tab Lịch sử gọi món.
  - `orderDateFrom`, `orderDateTo` — bộ lọc ngày cho tab Lịch sử gọi món.
- **Fetch reservations** — Chuyển từ server-side pagination (`size=10`) sang fetch 1 lần `size=999` rồi phân trang + lọc client-side. Xóa dependency `[activeTab, currentPage, sortDir]` → chỉ còn `[activeTab]`.
- **Fetch orders** — Bỏ `.sort()` trong effect; việc sort được chuyển sang `useMemo`.
- **`handleCancel`** — Cập nhật từ `setReservations` → `setAllReservations`.
- **Reset trang** — `currentPage` reset về 0 khi `sortDir`, `resDateFrom`, hoặc `resDateTo` thay đổi; `orderPage` reset về 0 khi `orderDateFrom`/`orderDateTo` thay đổi.
- **Computed variables (trước early returns):**
  - `PAGE_SIZE = 5`
  - `sortedReservations` (`useMemo`) — sort theo `sortDir`.
  - `filteredReservations` (`useMemo`) — lọc `sortedReservations` theo `resDateFrom`/`resDateTo` (toàn ngày `T23:59:59`).
  - `resTotalPages` — `Math.ceil(filteredReservations.length / 5)`.
  - `reservations` — slice trang hiện tại của `filteredReservations`.
  - `filteredOrders` (`useMemo`) — sort `orders` theo `createdAt` giảm dần, lọc theo `orderDateFrom`/`orderDateTo`.
  - `orderTotalPages` — `Math.ceil(filteredOrders.length / 5)`.
  - `currentOrders` — slice trang hiện tại của `filteredOrders`.
- **Tab Lịch sử đặt bàn — UI:**
  - Thêm **bộ lọc thời gian** gồm 2 input `type="date"` ("Từ ngày" / "Đến ngày") với ràng buộc `min`/`max` tương hỗ.
  - Thêm nút "✕ Xóa lọc" xuất hiện khi có bộ lọc đang áp dụng.
  - Empty state phân biệt: "Chưa có lịch sử" (khi `allReservations` rỗng) vs "Không có trong khoảng thời gian này" (khi filter loại hết).
  - Phân trang dùng `resTotalPages` thay `totalPages` (cũ).
- **Tab Lịch sử gọi món — UI:**
  - Thêm **bộ lọc thời gian** giống reservation (lọc theo `createdAt` đơn hàng).
  - Render `currentOrders` thay vì toàn bộ `orders`.
  - Thêm phân trang (`orderPage` / `orderTotalPages`) với nút ‹ Trước / Sau ›.
  - Empty state phân biệt: chưa có đơn vs không có trong khoảng lọc.

#### `test_anti/src/pages/ProfilePage.css`
- **`.prof-filter-bar`** — Thêm `flex-wrap: wrap`, `background: #f9fafb`, `border: 1px solid #e5e7eb`, `border-radius: 10px`, `padding: 10px 14px` để filter bar hiển thị rõ ràng và responsive.

---

## [2026-06-10 #53] – Admin/Đơn hàng: Mã rút gọn + Copy, Khách hàng 2 dòng, Chips trạng thái, Lọc thời gian thanh toán

### Backend (`restaurant/`)

#### `restaurant/.../repositories/OrderRepository.java`
- **`searchOrders` query** — Thêm 4 param mới: `usePayFrom` (boolean), `payFrom` (LocalDateTime), `usePayTo` (boolean), `payTo` (LocalDateTime).
- **Lọc theo `paymentTime`** qua EXISTS subquery: `EXISTS (SELECT 1 FROM TransactionEntity tx WHERE tx.order = o AND tx.paymentTime >= :payFrom)`. Dùng boolean flag thay vì `IS NULL` trực tiếp trên `LocalDateTime` để tránh lỗi PostgreSQL `could not determine data type of parameter`.

#### `restaurant/.../services/OrderService.java`
- **Cập nhật signature** `searchOrders()` — thêm `LocalDateTime payFrom`, `LocalDateTime payTo`.

#### `restaurant/.../services/impl/OrderServiceImpl.java`
- **Cập nhật `searchOrders()`** — tính `usePayFrom = payFrom != null`, `usePayTo = payTo != null`; truyền fallback an toàn `LocalDateTime.of(2000,1,1,0,0,0)` / `LocalDateTime.of(2099,12,31,23,59,59)` thay vì `LocalDateTime.MIN/MAX` để tránh PostgreSQL lỗi `22008` (datetime field overflow — năm ±999,999,999 nằm ngoài range timestamp PostgreSQL).

#### `restaurant/.../controller/OrderController.java`
- **`GET /orders`** — thêm `@RequestParam(required = false) String payFrom` và `payTo`; parse từ `yyyy-MM-dd` → `LocalDateTime` (from = `atStartOfDay`, to = `atTime(23,59,59)`); truyền vào `orderService.searchOrders()`.
- **UserDto trong list view** — map thêm `displayName` và `email` (ngoài `userName` đã có) từ `entity.getUser()` để FE hiển thị đúng tên và email khách hàng.

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **`orders.getAll()`** — thêm 2 tham số cuối `payFrom = ''` và `payTo = ''`; append `&payFrom=` / `&payTo=` vào URL khi có giá trị.

#### `test_anti/src/pages/AdminPage/AdminOrderManagement.jsx`
- **Mã đơn hàng** — hiển thị `#XXXXXX` (6 ký tự đầu in hoa, monospace) thay vì UUID đầy đủ. Thêm component `CopyButton` (icon `⎘`): click → sao chép UUID đầy đủ vào clipboard → đổi sang `✓` xanh 1.5 giây.
- **Cột Khách hàng** — dòng 1: `displayName` (bold), dòng 2: `email` (nhỏ, mờ). Fallback theo thứ tự `displayName → userName → '—'`. Áp dụng cả trong modal chi tiết.
- **Bộ lọc trạng thái** — xóa `<select>` dropdown, thay bằng hàng chip pills (`"Tất cả"` + 5 trạng thái). Chip active: viền 2px màu trạng thái + nền `bg` tương ứng. Click chip → reset `page = 1`.
- **Bộ lọc thời gian thanh toán** — thêm 2 state `payFrom`/`payTo` (date string) và 2 input `type="date"` trong toolbar. Viền xanh khi đang lọc; nút `✕` xóa nhanh. Khi thay đổi → reset `page = 1` → gọi lại API với `payFrom`/`payTo` param.
- **`loadOrders()`** — truyền thêm `payFrom`, `payTo` vào `api.orders.getAll()`.

### Bug fix
- **`DataIntegrityViolationException` khi load trang đơn hàng** — nguyên nhân: `LocalDateTime.MIN`/`MAX` (năm ±999,999,999) vượt range PostgreSQL timestamp (`4713 BC` – `294276 AD`). PostgreSQL ném lỗi `22008` trong Bind phase (bind tất cả params trước khi execute, kể cả params bị short-circuit logic). Spring dịch `22008` → `DataIntegrityViolationException`. Đã fix bằng fallback `LocalDateTime.of(2000,…)` / `LocalDateTime.of(2099,…)`.

---

## [2026-06-10 #52] – Admin/User: Sắp xếp lịch sử đặt bàn + Chuông thông báo đặt bàn mới (admin) + Chuông hủy bàn (user)

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminTransactionManagement.jsx`
- **Sort client-side dự phòng:** Sau khi nhận data từ API, sort thêm phía FE theo `createdAt → startTime → reservedDate` giảm dần — đảm bảo dòng mới nhất luôn lên đầu dù BE sort chưa ổn định.

#### `test_anti/src/pages/AdminPage/AdminShell.jsx`
- **Poll thêm `api.reservations.getAll(0, 30, 'createdAt,desc')`** song song với poll đơn hàng trong `NotificationBell`.
- **Loại thông báo mới `NEW_RESERVATION`:** Mỗi reservation có `reservationStatus === 'PENDING'` chưa thấy → tạo notif "Đặt bàn mới" với tên bàn, tên khách, số người. Mỗi `reservationId` chỉ notify 1 lần/session qua `seenRef`.
- **Dot màu xanh dương `#0077cc`** (class `.adm-bell-dot.reservation`) phân biệt với đơn hàng (xanh lá) và tiền mặt (cam).
- **Click thông báo `NEW_RESERVATION`** → navigate `/admin/reservations`.

#### `test_anti/src/pages/AdminPage/AdminShell.css`
- **Thêm** `.adm-bell-dot.reservation { background: #0077cc }`.

#### `test_anti/src/components/Navbar.jsx`
- **Thêm import** `useCallback` và `api` từ `apiService`.
- **Thêm component `UserNotificationBell`:** Đặt bên trái avatar user trong `navbar-right`; chỉ render khi user đã đăng nhập.
  - **Poll `api.reservations.getMyReservations(0, 50)` mỗi 30 giây** — tìm reservation `CANCELLED` có pattern `[Admin hủy: <lý do>]` trong trường `note`.
  - Mỗi reservation hủy bởi admin → tạo notif gồm tên bàn + lý do hủy.
  - **Persistence `localStorage`** (key `nb_cancelled_seen_<username>`): lưu danh sách `reservationId` đã thông báo — không lặp lại sau reload.
  - **Badge đỏ** hiển thị số chưa đọc; mở dropdown → đánh dấu tất cả đã đọc.
  - Mỗi item hiển thị: dot đỏ · "Đặt bàn bị hủy" · tên bàn · lý do admin (in nghiêng) · giờ · nút ✕.
  - Nút "Xoá tất cả" dọn list state; close on outside click.

#### `test_anti/src/components/Navbar.css`
- **Thêm toàn bộ styles `user-bell-*`:** `.user-bell-wrap`, `.user-bell-btn`, `.user-bell-badge`, `.user-bell-dropdown` (310px, border-radius 12px), `.user-bell-header`, `.user-bell-clear`, `.user-bell-empty`, `.user-bell-list`, `.user-bell-item` (`.unread` nền đỏ nhạt), `.user-bell-dot`, `.user-bell-content`, `.user-bell-reason`, `.user-bell-right`, `.user-bell-time`, `.user-bell-dismiss`.

---

## [2026-06-10 #51] – Admin: Lịch sử đặt bàn — Bộ lọc ngày, Chips trạng thái, ID rút gọn + sao chép, "Không Có"

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminTransactionManagement.jsx`
- **Bộ lọc ngày đặt:** Thêm 2 state `dateFrom` / `dateTo` và 2 input `type="date"` trong toolbar ("Từ ngày … đến ngày …"). `filteredReservations` lọc theo `startTime || reservedDate` nằm trong khoảng `[dateFrom 00:00, dateTo 23:59:59]`. Nút ✕ xóa nhanh bộ lọc; `setPage(1)` khi thay đổi.
- **Xóa dropdown `<select>` trạng thái:** Toàn bộ filter trạng thái chuyển sang hàng chips bên dưới; toolbar bỏ `<select>`.
- **Chips trạng thái tương tác:** Thêm chip **"Tất cả"** (active → nền `#14351e`). Chip active đổi nền + viền sang màu trạng thái; click lại → bỏ filter.
- **Mã đặt bàn rút gọn:** Hiển thị **6 ký tự** đầu (xuống từ 8). Thêm `CopyIdButton` (icon `⎘`): click → sao chép ID đầy đủ → đổi thành `✓` xanh 1.5 giây.
- **Cột trống:** `formatDateOnly`, `formatTimeOnly`, `getTableNames` và các inline fallback đổi từ `—` sang `"Không Có"`.

---

## [2026-06-09 #50] – Thống kê: Top 10 món bán chạy hiển thị ảnh + sửa dữ liệu trống

### Backend (`restaurant/`)

#### `restaurant/.../controller/OrderController.java`
- **`GET /orders`** — thêm `@RequestParam(defaultValue = "false") boolean includeItems`.
- Inject `Mapper<OrderItemEntity, OrderItemDto> orderItemMapper` qua constructor.
- Khi `includeItems=true`, map `entity.getItems()` → `List<OrderItemDto>` bằng `orderItemMapper::mapTo` (bao gồm `product.imageUrl`); ngược lại giữ `emptyList()` như cũ để không ảnh hưởng hiệu năng trang order list.
- Thêm import `OrderItemEntity`, `OrderItemDto`.

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **`orders.getAll()`** — thêm tham số `includeItems = false`; append `&includeItems=true` vào URL khi được bật.

#### `test_anti/src/pages/AdminPage/AdminStatisticsPage.jsx`
- **`fetchAllPages` cho orders** — truyền `includeItems=true` để nhận đầy đủ items.
- **`dishMap`** — thu thập thêm `image = item.product?.imageUrl || item.product?.image` từ mỗi order item.
- **Bảng Top 10** — thêm cột ảnh (thumbnail 40×40px, bo tròn 8px) trước tên món; fallback placeholder 🍽 khi không có ảnh.

#### `test_anti/src/pages/AdminPage/AdminStatisticsPage.css`
- Thêm `.st-dish-img` (40×40, `object-fit: cover`, bo 8px, viền nhẹ) và `.st-dish-img-placeholder` (cùng kích thước, nền `#f0f4f2`).

---

## [2026-06-09 #49] – Admin: Bàn ăn — highlight card khi khách đang gọi món + dọn thống kê

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Serving card — pending order:** thêm class `admin-serving-card-ordering` khi `hasPendingOrder=true` (khách vừa gọi món, chưa yêu cầu thanh toán). Áp dụng cho cả card reservation-based lẫn walk-in.
- **`borderTopColor` override:** chỉ áp dụng `TABLE_STYLE_BG` lên top border khi card không thuộc trạng thái cash cũng không ordering (tránh xung đột màu).

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **`.admin-serving-card-ordering`** — viền trên tím `#7c3aed`, nền gradient `#faf5ff → #f5f0fe`, ring `rgba(124,58,237,0.3)`; elapsed badge đổi sang nền/chữ tím nhạt. Text `.admin-serving-name / .meta / .note` giữ nguyên màu tối để dễ đọc.

#### `test_anti/src/pages/AdminPage/AdminStatisticsPage.jsx`
- **Xoá** section "Thống kê đặt bàn" (6 card trạng thái reservation).
- **Xoá** section "Tổng kết toàn bộ dữ liệu" (4 số tổng hợp mọi thời gian).
- **Xoá** section "Phương thức thanh toán" (donut chart CASH/MoMo) khỏi cột phải; cột phải chỉ còn "Trạng thái đơn hàng".

---

## [2026-06-09 #48] – Admin: Lịch sử đặt bàn — phân trang 10/trang, sắp xếp mới nhất lên đầu

### Backend (`restaurant/`)

#### `restaurant/.../controller/ReservationController.java`
- **`GET /reservations`** — nhận thêm `@RequestParam int page` (default `0`) và `size` (default `10`); đổi kiểu trả về từ `ApiResponse<List<ReservationDto>>` sang `ApiResponse<Page<ReservationDto>>`; gọi `reservationService.findAllPaged(page, size)` thay vì `findAll()`.

#### `restaurant/.../services/impl/ReservationServiceImpl.java`
- **`findAllPaged()`** — viết lại bằng `reservationRepository.findAll(PageRequest.of(page, size, Sort.by(DESC, "startTime")))` thay cho cách load toàn bộ records vào memory rồi sort + slice thủ công.
- Xoá 2 import thừa (`PageImpl`, `Comparator`) xuất hiện sau refactor.

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **`reservations.getAll`** — thêm tham số `sort = 'createdAt,desc'`; URL giờ là `/reservations?page=&size=&sort=`.

#### `test_anti/src/pages/AdminPage/AdminTransactionManagement.jsx`
- **`ITEMS_PER_PAGE`**: `20` → `10`.
- Truyền `'createdAt,desc'` vào `api.reservations.getAll(...)`.

---

## [2026-06-09 #47] – Admin: Trang Thống kê & Báo cáo (`/admin/statistics`)

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminStatisticsPage.jsx` *(tạo mới)*
- **Trang thống kê** toàn diện cho admin tại route `/admin/statistics`.
- **Bộ lọc tháng / năm** — chọn kỳ báo cáo, toàn bộ section cập nhật tự động qua `useMemo`.
- **4 card tổng quan:** Doanh thu tháng (kèm `▲/▼ X%` so với tháng trước), Tổng đơn hàng (đã TT · đã huỷ), Đặt bàn (lượt khách phục vụ), Giá trị TB/đơn.
- **Biểu đồ doanh thu 12 tháng** — bar chart CSS thuần; tháng đang chọn được highlight xanh đậm + `box-shadow`; giá trị hiển thị rút gọn (K/M/B).
- **Top 10 món bán chạy** — bảng ranking theo số lượng bán ra trong tháng (chỉ đơn PAID); badge 🥇🥈🥉 cho top 3; cột doanh thu tính `priceInPurchase × quantity`.
- **Phương thức thanh toán** — donut chart SVG (Tiền mặt vs MoMo); tâm hiển thị tổng đơn.
- **Trạng thái đơn hàng** — 5 progress bar màu riêng biệt cho PAID / PREPARE / PENDING / AWAITING_PAYMENT / CANCELLED.
- **Thống kê đặt bàn** — 6 card màu cho từng trạng thái (PENDING / CONFIRMED / ARRIVED / COMPLETED / CANCELLED / NO_SHOW).
- **Tổng kết toàn bộ** — banner gradient tối: tổng đơn mọi thời gian, tổng doanh thu PAID, tổng lượt đặt bàn, tỷ lệ hoàn thành đặt bàn.
- **Data fetching** — `fetchAllPages()` helper phân trang qua `api.orders.getAll` và `api.reservations.getAll`; tất cả tính toán chạy trên FE.

#### `test_anti/src/pages/AdminPage/AdminStatisticsPage.css` *(tạo mới)*
- Toàn bộ style của trang thống kê; responsive 3 breakpoint (1150 px, 680 px).

#### `test_anti/src/pages/AdminPage/AdminShell.jsx`
- Thêm `<NavLink to="/admin/statistics">Thống kê</NavLink>` vào cuối thanh nav.

#### `test_anti/src/App.jsx`
- Import `AdminStatisticsPage`.
- Thêm `<Route path="/admin/statistics" element={<AdminShell>…<AdminStatisticsPage /></AdminShell>} />`.

---

## [2026-06-09 #46] – Admin: Chuyển trang "Giao dịch" thành "Lịch sử đặt bàn" + di chuyển nav

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminTransactionManagement.jsx`
- **Viết lại hoàn toàn** — trang không còn là quản lý giao dịch, thay bằng **Lịch sử đặt bàn** dùng `api.reservations.getAll(page, size)`.
- **Bảng 9 cột:** Mã đặt bàn (8 ký tự đầu) · Khách hàng (displayName + userName) · Số điện thoại · Bàn · Số khách · Ngày đặt · Giờ nhận–trả · Trạng thái · Ghi chú (ellipsis, full text qua `title`).
- **Filter dropdown** theo trạng thái: Tất cả / Chờ xác nhận / Đã xác nhận / Đang phục vụ / Hoàn thành / Đã hủy / Không đến — lọc client-side trên trang hiện tại.
- **Chips thống kê** phía trên bảng: đếm số lượng từng trạng thái trong trang, click để lọc nhanh / click lại để bỏ lọc; chip active đổi nền sang màu trạng thái.
- **Tìm kiếm** theo tên, SĐT, tên bàn, mã đặt bàn, ghi chú — client-side.
- **Phân trang server-side** 20 dòng/trang; nút ‹/› + số trang + dấu "…" + nút trang cuối khi vượt window 5 nút; hiển thị dải "X–Y / Z đặt bàn".
- **Nút "Làm mới"** gọi lại `loadReservations(page)`.
- `StatusBadge` dùng chung bộ màu với `AdminReservationManagement` (6 trạng thái reservation).

#### `test_anti/src/pages/AdminPage/AdminShell.jsx`
- **Di chuyển** `<NavLink to="/admin/transactions">` lên ngay sau `Bàn Ăn`.
- **Đổi nhãn** từ `"Giao dịch"` → `"Lịch sử"`.
- Thứ tự nav mới: **Bàn Ăn → Lịch sử → Đơn hàng → Thực đơn → Nhà kho → Người dùng**.

---

## [2026-06-09 #45] – User + Admin: Dấu ngăn cách món gốc / gọi thêm trong danh sách món đã đặt

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/TestTablePage.jsx`
- **Thêm `userOrderSnapshotRef`** (`useRef(null)`) — lưu `Map<productId, quantity>` tại thời điểm order được load lần đầu trong session.
- **Lưu snapshot** ở 2 điểm: sau `setOrder(full)` trong `loadOpenOrderForTable` (cả 2 đường — `getMy()` và `getActiveByTable` fallback) và sau khi **tạo order mới** trong `handleThanhToan` → items vừa tạo trở thành "gốc".
- **Không cập nhật snapshot** khi gọi thêm món vào order có sẵn (`handleThanhToan` với existing order) → items mới gọi thêm bị phát hiện khi so sánh.
- **`handleReset`** xóa snapshot (`userOrderSnapshotRef.current = null`).
- **Render items** (layout 1 bàn): chia thành 2 nhóm — `oldItems` (trong snapshot, qty không tăng) và `newItems` (không có trong snapshot hoặc qty tăng). Khi `newItems.length > 0`: hiện nhóm gốc → dải phân cách `── Gọi thêm ──` → nhóm mới. Badge `MỚI` (xanh lá) cho item chưa từng có; badge `+N` cho item tăng số lượng. Khi không có gọi thêm: render phẳng như cũ.
- **Tổng bill không thay đổi** — `confirmedTotal` và `order.totalPrice` tính trên toàn bộ `confirmedItems`.

#### `test_anti/src/pages/TestTablePage.css`
- **Thêm** `.tt-order-separator` — flex row với line 2 bên, font 10px uppercase, màu `#9ca3af`.
- **Thêm** `.tt-new-badge` — pill xanh lá (`#dcfce7` / `#16a34a`), 9px/800w.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Tách `OrderItemsList` component** — nhận `{ items, orderId, snapRef }`, đọc snapshot từ `snapRef.current[orderId]`, chia items thành `unchanged` và `changed`, render với dải phân cách `── Gọi thêm ──` khi `changed.length > 0`. Giữ nguyên logic badge `MỚI`/`+N` và class highlight.
- **Thay thế 2 chỗ duplicate** render items (reservation card + walk-in card) bằng `<OrderItemsList />` → loại bỏ ~30 dòng code lặp.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Thêm** `.admin-order-separator` — flex row với line 2 bên, font 9px uppercase, màu `#9ca3af`, margin `6px 0 4px`.

---

## [2026-06-09 #44] – Admin: Highlight món mới khi khách gọi thêm trong panel "Đang phục vụ"

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Thêm `orderSnapshotRef`** (`useRef({})`) — lưu `Map<productId, quantity>` của từng order tại thời điểm admin mở expanded panel.
- **Thêm `saveSnapshot(order)`** — helper ghi snapshot ngay sau khi fetch order thành công trong `handleServingCardClick`, gọi tại tất cả 4 đường load order.
- **Thêm `useEffect` auto-refresh expanded order** — khi `pendingOrders` poll phát hiện `totalPrice` thay đổi, tự fetch lại và gọi `setExpandedOrder(full)` **không cập nhật snapshot** → items mới được highlight cho đến khi admin đóng/mở lại card.
- **Cập nhật render items** (cả 2 expanded panel — dùng `replace_all: true`): so sánh từng item với snapshot; `prevQty === undefined` → class `admin-order-item-new` + badge **"MỚI"** (tím); `quantity > prevQty` → class `admin-order-item-increased` + badge **"+N"** (cam).
- **Bỏ nút "Xem chi tiết bàn"** khỏi expanded panel của cả reservation card lẫn walk-in card.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Thêm** `border-radius`, `padding`, `transition` cho `.admin-serving-order-item-row` chuẩn bị nhận highlight.
- **Thêm** `.admin-order-item-new` — nền `#fdf4ff`, text + qty + price màu `#7c3aed`.
- **Thêm** `.admin-order-item-increased` — nền `#fff7ed`, màu `#c2410c`.
- **Thêm** `.admin-order-item-badge` — badge 9px/800w; màu theo class cha (tím/cam).

---

## [2026-06-09 #43] – Fix: Màn hình trắng khi vào site admin

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Root cause:** `hasPendingOrder` được khai báo trong `.map()` callback của `arrivedReservations` nhưng được dùng trong className của walk-in card (`.map()` callback của `occupiedWithoutRsv`) — biến không tồn tại trong scope → `ReferenceError` → React crash toàn bộ component → màn hình trắng.
- **Fix:** Thêm `const hasPendingOrder = !hasCashReq && pendingTableNames.has(table.tableName)` vào đầu `.map()` callback walk-in cards; đồng thời thêm badge 🍽 còn thiếu vào top walk-in card.

---

## [2026-06-09 #42] – Admin: Thông báo "Gọi thêm món" + Hiển thị PENDING orders trong "Đang phục vụ"

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/repositories/OrderRepository.java`
- **Thêm** `findFirstActiveByTableName` — JPQL query lấy order active đầu tiên của một bàn bất kể ai tạo; dùng để FE fallback khi `getMy()` không trả về order.

#### `restaurant/src/main/java/com/project/restaurant/services/OrderService.java`
- **Thêm** `Optional<OrderEntity> getActiveOrderByTableName(String tableName)` vào interface.

#### `restaurant/src/main/java/com/project/restaurant/services/impl/OrderServiceImpl.java`
- **Implement** `getActiveOrderByTableName` — `@PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")`, query với statuses `[PENDING, PREPARE, AWAITING_PAYMENT]`.

#### `restaurant/src/main/java/com/project/restaurant/controller/OrderController.java`
- **Thêm** `GET /orders/table/{tableName}/active` — trả `OrderDto` active trên bàn đó, hoặc `result: null` nếu không có.

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Thêm** `orders.getActiveByTable(tableName)` → `GET /orders/table/{tableName}/active`.

#### `test_anti/src/pages/AdminPage/AdminShell.jsx`
- **Thêm `firstSeenOrders` ref** — track orderIds đã thông báo lần đầu để phân biệt order mới vs cập nhật.
- **Đổi key PENDING order** từ `new_${orderId}` → `order_${orderId}_${totalPrice}` — totalPrice thay đổi khi khách thêm món → key mới → thông báo mới.
- **Thêm loại `ORDER_UPDATED`** — "Gọi thêm món" (dot tím `#7c3aed`) khi orderId đã biết nhưng totalPrice tăng.
- **Đổi tên** `NEW_ORDER` → "Khách gọi món"; tất cả thông báo navigate đến `/admin/reservations`.
- **`handleClearAll`** cũng clear `firstSeenOrders.current`.

#### `test_anti/src/pages/AdminPage/AdminShell.css`
- **Thêm** `.adm-bell-dot.update { background: #7c3aed }`.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Thêm `pendingOrders` state** và cập nhật `fetchPrepareOrders` để fetch song song cả `PREPARE` lẫn `PENDING`.
- **Thêm `pendingTableNames` useMemo** — Set tên bàn có PENDING order, dùng để hiện badge 🍽.
- **`handleServingCardClick` — 4 bước tìm order:** (1) cache `prepareOrders` → (2) cache `pendingOrders` ← mới → (3) `getByReservation` → (4) `getActiveByTable` fallback ← mới.
- **Badge 🍽** trên serving card (reservation + walk-in) khi `hasPendingOrder`.
- **Label "🍽 Khách đã gọi món — đang chờ phục vụ"** (tím) trong expanded panel khi `orderStatus === 'PENDING'`.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Thêm** `.admin-serving-pending-badge` — animation `rmap-cash-pulse` 2s.
- **Thêm** `.admin-serving-pending-label` — màu `#7c3aed`, nền `#f3e8ff`.
- **Thêm** explicit color rules cho `.admin-serving-card-cash` text — đảm bảo không mất màu chữ khi card có nền amber.

---

## [2026-06-09 #41] – TestTablePage: Kiểm soát truy cập ARRIVED + Fix TABLE_IS_OCCUPIED + Auto-detect thanh toán tiền mặt + Google Sign-In

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/repositories/ReservationRepository.java`
- **Thêm** `findArrivedByTableName(@Param("tableName") String tableName)` — query ARRIVED reservation của bàn bất kể ngày.

#### `restaurant/src/main/java/com/project/restaurant/services/impl/ReservationServiceImpl.java`
- **Cập nhật `getByTableNameAndDate`:** Merge thêm reservation ARRIVED từ `findArrivedByTableName` nếu chưa có trong list kết quả — đảm bảo reservation ARRIVED từ hôm trước vẫn được trả về.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/TestTablePage.jsx`
- **Fix `active` finder:** Reservation ARRIVED bỏ qua check `now <= endTime` — luôn nhận diện dù đã quá giờ.
- **Fix `wrongUser` (ARRIVED strict):** `setWrongUser(!ownerName || ownerName !== currentUser)` — chặn cả trường hợp `ownerName = null`.
- **Thêm auto-redirect cho `table_N`:** Khi `wrongUser && currentUser.startsWith('table_')` → tự logout, hiện thông báo đăng nhập bằng tài khoản đặt bàn.
- **`loadOpenOrderForTable` 2 bước:** `getMy()` trước, fallback `getActiveByTable(tableName)` — tránh tạo đơn trùng khi order thuộc tài khoản khác.
- **ARRIVED trong `loadReservationAndTable`:** Gọi `loadOpenOrderForTable()` + `getByReservation()` song song trước khi cho phép tạo đơn mới.
- **Polling auto-detect PAID:** Khi `cashRequested === true` và `orderStatus === 'PREPARE'`, poll `getById` mỗi 3 giây; phát hiện PAID → toast thành công → `table_N` logout sau 2.5 giây, user cá nhân navigate `/` sau 2.5 giây.
- **`logoutAfterPayment`:** Phân nhánh `table_N` vs user cá nhân dùng `currentUserRef.current`.
- **`handleRefreshOrder`:** Hiện toast PAID trước khi gọi `logoutAfterPayment`.
- **Google Sign-In button:** `useEffect` khởi tạo GIS khi `loginMode === 'personal'`; render button vào `googleBtnRef`.

#### `test_anti/src/pages/TestTablePage.css`
- **Thêm** `.ttp-login-divider` — divider "hoặc" với line hai bên.
- **Thêm** `.ttp-google-btn-container` — container căn giữa Google button.

---

## [2026-06-09 #40] – Fix: Panel "Lịch đặt bàn" trống + Điều kiện hủy bàn khi ARRIVED

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/ReservationPage.jsx`
- **Fix bug panel "Lịch đặt bàn của bạn" luôn trống** trong `loadUserReservations()`:
  - **Root cause:** `api.reservations.getMyReservations()` trả về `Page<ReservationDto>` (object `{ content, totalPages, … }`), không phải array thẳng. Code cũ dùng `Array.isArray(data) ? data : []` → `data` không phải array → `list` luôn thành `[]`.
  - **Fix:** Đổi sang `Array.isArray(data) ? data : (Array.isArray(data?.content) ? data.content : [])` — extract `.content` từ Page object, tương tự cách xử lý trong `ProfilePage.jsx`.
- **Thêm điều kiện hủy bàn trong `UserReservationCard`:**
  - **Trước:** Nút "Hủy đặt bàn" chỉ hiển thị khi `status === 'PENDING'`.
  - **Sau:** Nút "Hủy đặt bàn" hiển thị khi `status === 'PENDING' || status === 'CONFIRMED'` — cho phép hủy ở cả 2 trạng thái này (nhất quán với ProfilePage).
  - **ARRIVED:** Thay nút hủy bằng dòng thông báo `"Khách đã đến — không thể hủy"` (kiểu tím) để user biết rõ lý do. Backend cũng chặn (`RESERVATION_STATUS_INVALID`) nếu FE bỏ qua.

#### `test_anti/src/pages/ReservationPage.css`
- **Thêm `.res-rsv-arrived-note`** — thông báo tím nhạt, border `#ddd6fe`, nền `#f5f3ff`, font 11.5px, căn giữa — hiển thị bên dưới card khi reservation ở trạng thái ARRIVED.

---

## [2026-06-09 #39] – ProfilePage: Fix hiển thị lịch đặt bàn + Thêm tab Lịch sử gọi món

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/ProfilePage.jsx`
- **Fix `ReservationIcon` — icon/màu cho trạng thái ARRIVED và NO_SHOW:**
  - `ARRIVED`: nền tím `#f5f3ff`, màu icon `#7c3aed`, dùng icon người dùng thay vì icon mặc định.
  - `NO_SHOW`: nền xám `#f3f4f6`, dùng icon X tròn (giống CANCELLED) thay vì icon nhà hàng.
  - Trước đây cả ARRIVED và NO_SHOW đều rơi vào nhánh mặc định → hiển thị icon nhà hàng màu cam, không phân biệt với PENDING.
- **Fix button "Chi tiết" chết trong `RecentReservationsPreview`:**
  - **Root cause:** Button "Chi tiết" trong component preview (tab Thông tin cá nhân) không có `onClick` handler — click không làm gì.
  - **Fix:** `RecentReservationsPreview` nhận thêm prop `onDetail`; button gọi `onDetail(res)` khi click — mở `ReservationDetailModal` đúng cách (kèm fetch orders liên kết).
  - Nơi gọi (`ProfilePage`) truyền `onDetail={handleOpenDetail}`.
- **Thêm tab "Lịch sử gọi món" (tab thứ 3, giữa Lịch sử đặt bàn và Đánh giá):**
  - **State mới:** `orders` (array), `loadingOrders` (boolean).
  - **Fetch:** `useEffect` gọi `api.orders.getMy()` khi `activeTab === 'orders'`, sắp xếp theo `createdAt` mới nhất trước. Hỗ trợ cả response array thẳng lẫn `Page` object.
  - **Render mỗi order card** (`prof-order-card`): tên bàn (từ `orderTables[0].table.tableName`), mã đơn rút gọn, badge trạng thái, danh sách món (tên × số lượng = giá), ngày giờ tạo đơn, phương thức thanh toán (nếu có), tổng tiền.
  - **Badge "Đơn từ lịch đặt bàn"** hiển thị khi `order.reservationId != null`.
  - CSS class `prof-order-*` đã có sẵn từ trước — không cần thêm style mới.

---

## [2026-06-08 #38] – Admin: Chuông thông báo real-time + Highlight bàn chờ thu tiền mặt

### Backend (`restaurant/`)
> Không thay đổi.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminShell.jsx`
- **Thêm component `NotificationBell`** nhúng trực tiếp vào file, đặt bên trái nút "Site khách" trong `admin-shell-actions`.
- **Poll 2 endpoint song song mỗi 10 giây:** `api.orders.getAll(0,30,'PENDING')` (đơn mới) và `api.orders.getAll(0,30,'PREPARE')` (chờ thu tiền CASH).
- **Dùng `Set` ref `seenRef`** để track orderId đã notify — mỗi order chỉ tạo thông báo 1 lần duy nhất trong session, không lặp lại dù poll nhiều lần.
- **Badge đỏ** hiển thị số thông báo chưa đọc; mở dropdown → tất cả đánh dấu đã đọc, badge về 0.
- **Nút "Xoá tất cả"** reset list + `seenRef` (lần poll tiếp theo detect lại nếu vẫn còn đơn tồn đọng).
- **2 loại thông báo:**
  - 🟢 **Đơn hàng mới** (`type: 'NEW_ORDER'`): order status `PENDING`.
  - 🟡 **Yêu cầu thu tiền mặt** (`type: 'CASH_REQUEST'`): order status `PREPARE` + `paymentMethod === 'CASH'`.
- **Click thông báo điều hướng theo loại:** `NEW_ORDER` → `/admin/orders`; `CASH_REQUEST` → `/admin/reservations`.
- **Close on outside click** bằng `mousedown` listener + `ref` wrapper.
- **Import thêm:** `api` từ `apiService.js`; React hooks `useState`, `useEffect`, `useCallback`, `useRef`.

#### `test_anti/src/pages/AdminPage/AdminShell.css`
- **Thêm toàn bộ styles cho chuông:** `.adm-bell-wrap`, `.adm-bell-btn`, `.adm-bell-badge` (badge đỏ tuyệt đối góc trên phải), `.adm-bell-dropdown` (dropdown 320px, shadow, border-radius 12px), `.adm-bell-header`, `.adm-bell-clear`, `.adm-bell-empty`, `.adm-bell-list` (scroll max 360px), `.adm-bell-item` (`unread` nền xanh nhạt), `.adm-bell-dot` (`.order` xanh lá / `.cash` amber), `.adm-bell-content`, `.adm-bell-time`.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Thêm `cashTableNames` useMemo:** Tập hợp tên bàn (`tableName`) lấy từ `prepareOrders` lọc theo `paymentMethod === 'CASH'`.
- **Cập nhật `getTableVisualStatus`:** Check `cashTableNames.has(table.tableName)` ưu tiên đầu tiên (cao hơn reserved/occupied) → trả về `'cash'`.
- **Cập nhật `AdminFloorSeat`:** Thêm case `visualStatus === 'cash'` → class `rmap-seat-cash`, label `"Thu tiền"`.
- **Fix `hasCashReq`** ở cả 2 loại serving card (reservation + walk-in): thêm filter `o.paymentMethod === 'CASH'` (trước đây chỉ check bất kỳ PREPARE order, không phân biệt phương thức).
- **Serving card thêm class `admin-serving-card-cash`** khi `hasCashReq === true`.
- **Legend thêm mục** `<span><i className="cash" /> Thu tiền</span>`.

#### `test_anti/src/pages/ReservationPage.css`
- **Thêm** `.rmap-seat-cash .rmap-seat-box` — nền amber `#f59e0b`, chữ trắng, animation `rmap-cash-pulse` 1.5s infinite (ripple shadow).
- **Thêm** `.rmap-seat-cash .rmap-seat-label` — màu `#b45309`, `font-weight: 800`.
- **Thêm** `@keyframes rmap-cash-pulse` — `box-shadow` từ `0 0 0 0 rgba(245,158,11,0.55)` → `0 0 0 7px transparent`.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Thêm** `.admin-serving-card-cash` — viền top amber `#f59e0b`, nền gradient vàng nhạt, ring `1.5px rgba(245,158,11,0.35)`.
- **Thêm** `.admin-serving-card-cash:not(.expanded):hover` — ring cam đậm hơn.
- **Thêm** `.admin-res-legend i.cash` — chấm amber + animation `rmap-cash-pulse`.

---

## [2026-06-08 #37] – Admin Orders: Thêm cột Phương thức TT + Thời gian TT, Sort theo createdAt

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/domain/entities/OrderEntity.java`
- **Thêm field `createdAt`** (`LocalDateTime`, `@CreationTimestamp`, `updatable=false`) — tự động populate khi insert; `ddl-auto=update` thêm cột `created_at` vào DB.
- **Thêm import:** `org.hibernate.annotations.CreationTimestamp`, `java.time.LocalDateTime`.

#### `restaurant/src/main/java/com/project/restaurant/domain/dto/OrderDto.java`
- **Thêm field `createdAt`** (`LocalDateTime`) — expose thời gian tạo đơn ra API.
- **Thêm field `paymentMethod`** (`PaymentMethod`) — convenience field từ transaction gần nhất, tránh FE phải tự parse `transactions` list.
- **Thêm field `paymentTime`** (`LocalDateTime`) — thời gian thanh toán từ transaction SUCCESS gần nhất.
- **Thêm import:** `PaymentMethod`, `java.time.LocalDateTime`.

#### `restaurant/src/main/java/com/project/restaurant/repositories/TransactionRepository.java`
- **Thêm `findByOrder_OrderIdIn(List<UUID> orderIds)`** — batch fetch tất cả giao dịch cho nhiều order cùng lúc (1 query), tránh N+1 trong list endpoint.

#### `restaurant/src/main/java/com/project/restaurant/repositories/OrderRepository.java`
- *(Sort thay đổi qua service, không sửa trực tiếp file này.)* — Xem `OrderServiceImpl`.

#### `restaurant/src/main/java/com/project/restaurant/services/impl/OrderServiceImpl.java`
- **Đổi sort** trong `searchOrders` từ `Sort.by(DESC, "orderId")` sang `Sort.by(Sort.Order.desc("createdAt").nullsLast())` — đơn mới nhất lên đầu; NULL (đơn cũ trước khi thêm cột) xuống cuối.

#### `restaurant/src/main/java/com/project/restaurant/controller/OrderController.java`
- **Inject `TransactionRepository`** qua constructor.
- **Thêm import:** `TransactionEntity`, `TransactionStatus`, `TransactionRepository`, `Collectors`.
- **Cập nhật `listOrders`:**
  - Fetch `entityPage` trước, lấy list `orderIds` từ page hiện tại.
  - **Batch fetch transactions** `transactionRepository.findByOrder_OrderIdIn(orderIds)` — 1 query cho toàn bộ page.
  - **Build map `latestTxByOrder`:** Ưu tiên transaction `SUCCESS`; nếu cùng status thì lấy `paymentTime` muộn nhất.
  - **Map DTO:** Gán `createdAt`, `paymentMethod`, `paymentTime` từ transaction tương ứng vào từng `OrderDto`.

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminOrderManagement.jsx`
- **Thêm cột "Phương thức"** (sau "Tổng tiền"): hiển thị `💜 MoMo` (nền tím nhạt) hoặc `💵 Tiền mặt` (nền xanh nhạt); `—` nếu chưa có.
- **Thêm cột "Thời gian TT"** (trước "Thao tác"): hiển thị `order.paymentTime` qua `formatDate()`; `—` nếu chưa thanh toán.
- **Tăng `minWidth` bảng** từ 950px lên 1150px; điều chỉnh lại `width` từng cột.

---

## [2026-06-08 #36] – Admin: Fix phân trang đơn hàng + Bỏ highlight "Đang chọn" site bàn ăn

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminOrderManagement.jsx`
- **Fix lỗi phân trang:** Dòng `"Hiển thị X–Y / Z đơn"` dùng `filteredOrders.length` (= số đơn trên trang, luôn ≤ 10) thay vì tổng số thực. Sửa thành `totalElements` (giá trị từ BE `Page.totalElements`).

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Bỏ hoàn toàn highlight "Đang chọn"** trên sơ đồ bàn ăn admin:
  - `AdminFloorSeat`: xóa `isSelected ? 'Đang chọn' :` khỏi logic label; xóa `${isSelected ? ' rmap-seat-selected' : ''}` khỏi `className`.
  - VIP left cells: xóa `${isSelected ? ' rmap-left-cell-selected' : ''}`, truyền `isSelected={false}` cứng.
  - VIP small bordered cells: xóa `${isSelected ? ' rmap-bordered-cell-selected' : ''}`, truyền `isSelected={false}` cứng.
  - Main rows: xóa tính toán `isSelected`, truyền `isSelected={false}` cứng.
  - **Xóa mục legend** `<span><i className="selected" /> Đang chọn</span>`.
  - **Click bàn vẫn mở `AdminTableDetailModal`** bình thường — chỉ bỏ visual highlight, không ảnh hưởng chức năng.

---

## [2026-06-08 #35] – Fix: TABLE_IS_OCCUPIED sai khi tạo đơn hàng sau khi `occupy()`

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/repositories/OrderRepository.java`
- **Thêm `existsByOrderTables_Table_TableIdAndOrderStatusIn(UUID tableId, List<OrderStatus> statuses)`** — kiểm tra bàn có order đang active (PENDING/PREPARE/AWAITING_PAYMENT) không, thay thế cho việc check `tableStatus == OCCUPIED`.

#### `restaurant/src/main/java/com/project/restaurant/services/impl/OrderServiceImpl.java`
- **Fix check TABLE_IS_OCCUPIED trong `createOrder`:** Thay `tableEntity.getTableStatus() == TableStatus.OCCUPIED` bằng `orderRepository.existsByOrderTables_Table_TableIdAndOrderStatusIn(tableId, activeStatuses)`.
- **Root cause:** `api.tables.occupy()` được gọi khi user đăng nhập vào `/table/:tableName` → set bàn thành `OCCUPIED` ngay lập tức; sau đó khi tạo đơn, BE check `OCCUPIED` → throw `TABLE_IS_OCCUPIED`. Fix check đơn active thực sự thay vì check status bàn để tránh false positive.

---

## [2026-06-08 #34] – Hotfix: `table_xxx` bị block sai khi F5 sau khi occupy

### Frontend (`test_anti/`)

#### `test_anti/src/pages/TestTablePage.jsx`
- **Thêm `currentUserRef`** (`useRef`) để truyền `currentUser` vào `loadReservationAndTable` mà không cần thêm vào `useCallback` deps (tránh vòng lặp effect).
- **Thêm effect đồng bộ ref:** `useEffect(() => { currentUserRef.current = currentUser; }, [currentUser])` — chạy trước effect load, đảm bảo ref luôn có giá trị mới nhất.
- **Fix `tableOccupiedByOther`:** Thêm guard `!isOwnTableAccount` vào điều kiện check. `isOwnTableAccount = (currentUserRef.current === \`table_${tableName}\`)` — tài khoản bàn mặc định (`table_N-04` vào `/table/N-04`) **không bao giờ** bị chặn bởi overlay "Bàn đang có khách", kể cả khi `tableStatus = OCCUPIED` do chính họ để lại từ lần đăng nhập trước (F5 / reload tab).
- **Root cause:** Khi F5, JWT vẫn còn → tự đăng nhập lại → `loadReservationAndTable` fetch bàn lấy `found.tableStatus = OCCUPIED` (do `occupy()` gọi lần trước) → không tìm thấy order → cũ check `OCCUPIED && !order` bắn sai overlay. Fix thêm điều kiện `&& !isOwnTableAccount`.

---

## [2026-06-08 #33] – UX: Ẩn dropdown Navbar cho tài khoản bàn, Theo dõi trạng thái bàn theo login, Tích hợp xác nhận thu tiền vào card "Đang phục vụ"

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/services/TableService.java`
- **Thêm** `TableEntity markOccupied(UUID tableId)` vào interface.
- **Thêm** `TableEntity releaseTable(UUID tableId)` vào interface.

#### `restaurant/src/main/java/com/project/restaurant/services/impl/TableServiceImpl.java`
- **Thêm import** `TableStatus`.
- **Implement `markOccupied`:** Set `tableStatus = OCCUPIED` rồi save — dùng khi user đăng nhập vào trang bàn.
- **Implement `releaseTable`:** Set `tableStatus = AVAILABLE` rồi save — dùng khi user đăng xuất mà chưa tạo đơn.

#### `restaurant/src/main/java/com/project/restaurant/controller/TableController.java`
- **Thêm `POST /tables/{tableId}/occupy`** (`@PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")`): Gọi `tableService.markOccupied()` — cho phép khách tự đánh dấu bàn đang có người ngay khi đăng nhập.
- **Thêm `POST /tables/{tableId}/release`** (`@PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")`): Gọi `tableService.releaseTable()` — khách đăng xuất mà chưa có đơn thì trả bàn về `AVAILABLE`.

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Thêm `api.tables.occupy(tableId)`** → `POST /tables/{tableId}/occupy`.
- **Thêm `api.tables.release(tableId)`** → `POST /tables/{tableId}/release`.

#### `test_anti/src/components/Navbar.jsx`
- **Thêm prop `disableDropdown` (default `false`):** Khi `true`, nút user không phản hồi click (`cursor: default`), không mở dropdown, không hiển thị mũi tên chevron — dùng cho tài khoản bàn mặc định ở trang gọi món.

#### `test_anti/src/pages/TestTablePage.jsx`
- **Truyền `disableDropdown={!!currentUser?.startsWith('table_')}`** vào `<Navbar>` — tài khoản bàn mặc định không mở được menu chức năng (Trang cá nhân / Đăng xuất).
- **Gọi `api.tables.occupy(found.tableId)`** (fire-and-forget) ngay sau khi tìm thấy bàn trong `loadReservationAndTable` — bàn chuyển `OCCUPIED` để admin thấy ngay khi có người đăng nhập vào site bàn, dù chưa tạo đơn.
- **`handleLogout` chuyển thành `async`:** Trước khi đăng xuất, nếu `targetTable` tồn tại và `!order` (chưa tạo đơn), gọi `api.tables.release(targetTable.tableId)` để trả bàn về `AVAILABLE`.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Thêm state:** `expandedServingKey`, `expandedOrder`, `expandedOrderLoading`, `expandedServingInfoRef`.
- **Thêm `handleServingCardClick(key, tableNames, reservationId)`:** Click card trong "Đang phục vụ" → toggle expand. Khi expand: ưu tiên tìm PREPARE order khớp bàn trong `prepareOrders`; fallback fetch qua `api.orders.getByReservation(reservationId)` lấy PENDING/PREPARE/AWAITING_PAYMENT order đầu tiên; kết quả lưu vào `expandedOrder`.
- **Cập nhật `handleConfirmCash(orderId, servingKey)`:** Sau khi xác nhận thu tiền thành công, đóng card đang expand và refresh dữ liệu.
- **Xóa section "Yêu cầu thanh toán tiền mặt"** riêng lẻ (bỏ toàn bộ `<section className="admin-cash-section">` và card `admin-cash-card`).
- **Tích hợp xác nhận thu tiền vào card "Đang phục vụ":**
  - Card có biểu tượng **💵** khi phát hiện PREPARE order cho bàn đó (từ `prepareOrders`).
  - Click card → expand inline panel hiển thị: `StatusBadge` trạng thái order, danh sách món (tên × số lượng · giá), tổng tiền; nếu `orderStatus === 'PREPARE'` → nút **"✓ Xác nhận thu tiền"** trực tiếp trong card.
  - Nút **"Xem chi tiết bàn"** trong panel expand → vẫn mở `AdminTableDetailModal` như cũ.
  - Click lại card → đóng panel.
  - Áp dụng cho cả **reservation-based cards** (dùng `reservationId` làm key) và **walk-in cards** (dùng `tableId` làm key).

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Thêm** `.admin-serving-card-expanded` — viền xanh `#16a34a`, background `#f0fdf4`, tắt transform hover.
- **Thêm** `.admin-serving-cash-badge` — icon 💵 nhỏ trên card.
- **Thêm** `.admin-serving-order-panel` — container inline mở ra bên dưới card khi expand; border-top dashed xanh.
- **Thêm** `.admin-serving-order-header`, `.admin-serving-order-price` — header order với badge + giá.
- **Thêm** `.admin-serving-order-items`, `.admin-serving-order-item-row`, `.admin-serving-order-item-name/qty/price` — danh sách món trong panel expand.
- **Thêm** `.admin-serving-order-loading`, `.admin-res-spinner-sm` — spinner nhỏ khi đang fetch order.
- **Thêm** `.admin-serving-no-order` — thông báo "Chưa có đơn hàng".
- **Thêm** `.admin-serving-detail-btn` — nút "Xem chi tiết bàn" bên dưới panel expand.

---

## [2026-06-08 #32] – UX: Xác nhận giỏ hàng, Khóa bàn, Bỏ "Bắt đầu nấu", Luồng tiền mặt 2 bước, Đổi tên "Bàn Ăn"

### Frontend (`test_anti/`)

#### `test_anti/src/components/Cart.jsx`
- **Thêm** bước xác nhận trước khi đặt món: nút "Tạo đơn hàng" / "Thêm vào đơn" giờ hiển thị dialog **"Xác nhận đặt món?"** ngay trong giỏ hàng; chỉ gọi `onOrder` (tạo đơn + chuyển sang tab Thông tin bàn) khi nhấn "Đồng ý".

#### `test_anti/src/components/Cart.css`
- **Thêm** styles: `.cart-confirm-box`, `.cart-confirm-text`, `.cart-confirm-actions`, `.cart-confirm-yes`, `.cart-confirm-no`.

#### `test_anti/src/pages/TestTablePage.jsx`
- **Khóa bàn đang có khách (walk-in):** Sau khi đăng nhập, nếu bàn có `tableStatus = OCCUPIED` nhưng không tìm thấy order nào thuộc user hiện tại → set `tableOccupiedByOther = true` → hiển thị overlay `🔒 Bàn đang có khách`, buộc đăng xuất. Tài khoản bàn mặc định (`table_<tên bàn>`) không bị ảnh hưởng vì `getMy()` tìm thấy order của chính nó.
- **Bỏ nút "Bắt đầu nấu":** Trạng thái `PENDING` giờ hiển thị bộ chọn phương thức thanh toán (Tiền mặt / MoMo) trực tiếp thay vì nút "▶ Bắt đầu nấu".
- **Thêm `handlePay(method)`:** Handler hợp nhất cho cả `PENDING` và `PREPARE`. Nếu order đang `PENDING`, tự động gọi `changeStatus('PREPARE')` trước, sau đó:
  - `CASH` → set `cashRequested = true` (lưu vào `localStorage`), hiển thị thông báo chờ nhân viên; **không** gọi endpoint checkout ngay.
  - `MOMO` → gọi `checkoutV2('MOMO')` hoặc `initiate` (tuỳ kill-switch), lấy `payUrl`.
- **Thêm trạng thái `cashRequested`:** Khi `cashRequested = true` và order `PREPARE`, hiển thị card `🔔 Nhân viên sẽ tới tính tiền` với nút "↺ Kiểm tra trạng thái" thay cho các nút thanh toán. Flag được persist trong `localStorage` (key `cashReq_<orderId>`) và tự xóa khi order chuyển sang `PAID`.
- **Thêm `tableOccupiedByOther` state** và reset trong `handleLogout` / `handleReset`.
- **`loadOpenOrderForTable`** giờ trả về order tìm được (hoặc `null`) để `loadReservationAndTable` có thể phát hiện bàn bị chiếm.

#### `test_anti/src/pages/TestTablePage.css`
- **Thêm** styles: `.tt-cash-waiting`, `.tt-cash-waiting-icon`, `.tt-cash-waiting-title`, `.tt-cash-waiting-sub`.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Đổi tên tiêu đề** từ "Quản lý đặt bàn" thành **"Bàn Ăn"**; cập nhật subtitle.
- **Thêm state `prepareOrders`** và `cashConfirmLoading`.
- **Thêm `fetchPrepareOrders`:** Gọi `api.orders.getAll(0, 200, 'PREPARE')` để lấy danh sách order đang chờ thanh toán tiền mặt.
- **`fetchReservations`** giờ gọi thêm `fetchPrepareOrders` sau mỗi lần refresh.
- **Polling 15 giây** (`setInterval`) riêng cho PREPARE orders để phát hiện yêu cầu thanh toán tiền mặt mới gần real-time.
- **Thêm `handleConfirmCash(orderId)`:** Gọi `api.checkoutV2.checkout(orderId, 'CASH')` → đánh dấu PAID, giải phóng bàn, hoàn thành reservation; sau đó refresh toàn bộ dữ liệu.
- **Thêm section "Yêu cầu thanh toán tiền mặt"** (hiển thị khi có order PREPARE): Mỗi card hiển thị tên bàn, tổng tiền, username và nút **"✓ Xác nhận thu tiền"**. Xuất hiện phía trên sơ đồ mặt bằng.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Thêm** styles: `.admin-cash-section`, `.admin-cash-card`, `.admin-cash-card-top`, `.admin-cash-table-badge`, `.admin-cash-amount`, `.admin-cash-user`, `.admin-cash-confirm-btn`.

#### `test_anti/src/pages/AdminPage/AdminShell.jsx`
- **Đổi tên** nav link "Đặt bàn" → **"Bàn Ăn"**.

---

## [2026-06-08 #31] – Admin: Tự do đổi trạng thái Reservation + Xóa Reservation

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/services/ReservationService.java`
- **Thêm** method `void deleteReservation(UUID reservationId)` vào interface.

#### `restaurant/src/main/java/com/project/restaurant/services/impl/ReservationServiceImpl.java`
- **Thêm** `OrderRepository` injection (cần để null FK trước khi xóa).
- **Admin bypass trong `changeStatus`:** Thêm nhánh `isAdmin` phía trên state machine của customer. Admin có thể chuyển sang **bất kỳ** trạng thái nào với side-effects phù hợp:
  - `→ CONFIRMED`: chỉ set status.
  - `→ ARRIVED`: set tất cả bàn trong reservation → `OCCUPIED`.
  - `→ CANCELLED`: nếu đang `ARRIVED` → free bàn về `AVAILABLE`; nếu chưa phải terminal → reset `user.validToReserve = true`.
  - `→ COMPLETED`: free bàn, set `checkOutTime`, reset `validToReserve = true`.
  - `→ NO_SHOW`: free bàn, reset `validToReserve = true`.
  - `→ PENDING` (rollback): chỉ set status.
- **Thêm** `deleteReservation(UUID)` (`@PreAuthorize("hasRole('ADMIN'")`):
  1. Nếu `ARRIVED`: free bàn → `AVAILABLE`.
  2. Nếu chưa terminal: reset `user.validToReserve = true`.
  3. Null `reservation_id` trong tất cả order liên kết (tránh FK constraint).
  4. Xóa vĩnh viễn — cascade tự xóa `reservation_table`.

#### `restaurant/src/main/java/com/project/restaurant/controller/ReservationController.java`
- **Thêm** `DELETE /reservations/{reservationId}` (`@PreAuthorize("hasRole('ADMIN')")`).

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Thêm** `api.reservations.delete(id)` → `DELETE /reservations/{id}`.

---

## [2026-06-08 #30] – Admin: Tự do đổi trạng thái Order + Xóa Order

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/services/OrderService.java`
- **Thêm** method `void deleteOrder(UUID orderId)` vào interface.

#### `restaurant/src/main/java/com/project/restaurant/services/impl/OrderServiceImpl.java`
- **Admin bypass trong `changeStatus`:** Thêm nhánh `isAdmin` (đọc từ `SecurityContextHolder`) phía trên state machine của customer. Admin có thể chuyển sang bất kỳ trạng thái nào:
  - `→ PAID`: gọi `handlePaid` (chỉ khi chưa PAID) — giải phóng bàn, hoàn thành reservation, reset `validToOrder`.
  - `→ CANCELLED`: gọi `handleCancelled` (chỉ khi chưa PAID/CANCELLED) để hoàn nguyên ingredients và free bàn; skip nếu order đã PAID (tránh over-return nguyên liệu).
  - Các trạng thái khác (`PENDING`, `PREPARE`, ...): set trực tiếp không có side-effect.
- **Thêm** `deleteOrder(UUID)` (`@PreAuthorize("hasRole('ADMIN')")`):
  1. Nếu order đang active (`PENDING/PREPARE/AWAITING_PAYMENT`): hoàn nguyên ingredients, free bàn, reset `validToOrder = true` (bỏ qua tài khoản `table_*`).
  2. Nếu đã terminal (`PAID/CANCELLED`): xóa trực tiếp.
  3. `orderRepository.delete(order)` — cascade xóa `order_items`, `order_table`, `transactions`.

#### `restaurant/src/main/java/com/project/restaurant/controller/OrderController.java`
- **Thêm** `DELETE /orders/{orderId}` (`@PreAuthorize("hasRole('ADMIN')")`).

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Thêm** `api.orders.delete(id)` → `DELETE /orders/{id}`.

---

## [2026-06-08 #29] – Multi-table: Nhận diện bàn cùng lịch đặt + Thanh toán gộp

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/domain/dto/request/BulkCheckoutRequest.java`
- **Mới:** DTO `{ List<UUID> orderIds, String paymentMethod }` cho endpoint thanh toán gộp.

#### `restaurant/src/main/java/com/project/restaurant/services/OrderService.java`
- **Thêm** `Map<String, Object> bulkCheckout(List<UUID> orderIds)` vào interface.

#### `restaurant/src/main/java/com/project/restaurant/services/impl/OrderServiceImpl.java`
- **Thêm** `bulkCheckout(List<UUID>)`: validate tất cả order đang ở `PREPARE`, gọi `handlePaid` tuần tự cho từng order (order đầu trigger reservation → `COMPLETED` + free toàn bộ bàn; các order sau skip bước reservation), trả về `{ paidCount, totalAmount, message }`.

#### `restaurant/src/main/java/com/project/restaurant/controller/OrderController.java`
- **Thêm** `POST /orders/bulk-checkout` (`ADMIN` / `CUSTOMER`): nhận `BulkCheckoutRequest`, gọi `orderService.bulkCheckout`.

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Thêm** `api.orders.bulkCheckout(orderIds)` → `POST /orders/bulk-checkout`.

#### `test_anti/src/pages/TestTablePage.jsx`
- **Nhận diện bàn cùng reservation:** Sau khi tìm thấy reservation `ARRIVED`, gọi thêm `api.orders.getByReservation(reservationId)` để load toàn bộ order trong cùng lịch đặt.
- **`siblingOrders`:** Computed state lọc các order active (`PENDING/PREPARE/AWAITING_PAYMENT`) thuộc bàn khác trong cùng reservation.
- **`allActiveOrders` / `combinedTotal`:** Gộp order của bàn hiện tại + sibling; tính tổng tiền tất cả bàn.
- **`canBulkCheckout`:** `true` khi multi-table và tất cả order đều `PREPARE`.
- **Panel "Món đã đặt" (cột trái):**
  - 1 bàn: giữ nguyên layout cũ.
  - Nhiều bàn: hiển thị breakdown từng bàn (header bàn + badge trạng thái, danh sách món, tạm tính, phụ phí, tổng bàn) với dòng **TỔNG TẤT CẢ** cuối cùng.
- **Panel "Thanh toán" (cột phải):**
  - Hiển thị tổng gộp thay vì tổng đơn khi multi-table.
  - Thêm block `.tt-sibling-status` liệt kê trạng thái các bàn còn lại.
  - Khi `canBulkCheckout`: nút **"Thanh toán tất cả N bàn (Tiền mặt)"** gọi `handleBulkCheckout`.
  - Khi multi-table nhưng chưa đủ điều kiện: hiện note cảnh báo + vẫn cho thanh toán đơn lẻ bàn hiện tại.
- **Thông tin đặt bàn:** Cột "Bàn" hiển thị toàn bộ bàn trong reservation (`S-04, S-05`) thay vì chỉ tên bàn hiện tại.
- **`handleRefreshOrder`:** Cũng refresh `allReservationOrders` nếu có `reservationId`.

#### `test_anti/src/pages/TestTablePage.css`
- **Thêm** `.tt-item-grand-total` — dòng TỔNG TẤT CẢ nền xanh đậm, font đậm.
- **Thêm** `.tt-multitable-header` — header phân cách từng bàn trong breakdown (viền trái xanh).
- **Thêm** `.tt-sibling-status`, `.tt-sibling-row` — block trạng thái các bàn anh em trong card thanh toán.

---

## [2026-06-08 #28] – Admin: Xem khách đang ngồi theo thời gian thực; User: Panel lịch đặt bàn trên trang Đặt Bàn

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Thêm section "Đang phục vụ":** Hiển thị toàn bộ bàn đang có khách ngay trên đầu trang, phân loại thành hai nhóm:
  - **Có reservation ARRIVED** — hiện tên khách, SĐT, giờ vào, số người, ghi chú từ trường `note`, thời gian đã ngồi (tính bằng `getElapsedTime()`).
  - **Bàn OCCUPIED không có reservation** — hiện nhãn "Khách trực tiếp" (walk-in), không có thông tin cá nhân.
- Badge bàn đổi màu theo loại (xanh đậm/xanh nhạt/vàng); dot xanh nhấp nháy ("live") để phân biệt đây là view thời gian thực.
- Click vào card bất kỳ → mở `AdminTableDetailModal` của bàn tương ứng.
- **Thêm** helper `getElapsedTime(startStr)` — tính thời gian đã qua kể từ `startTime` ("45 phút", "1g 20ph").
- **Thêm** computed `arrivedReservations`, `arrivedTableIds`, `occupiedWithoutRsv` từ dữ liệu đã có, không cần thêm API call.

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Thêm** block CSS `.admin-serving-*` cho toàn bộ section "Đang phục vụ": grid card layout, badge bàn, chip thời gian, animation dot nhấp nháy.

#### `test_anti/src/pages/ReservationPage.jsx`
- **Bộ lọc Ngày & Giờ:** Thêm filter bar ngay trong `floor-map`, cho phép chọn ngày (hôm nay đến +7 ngày) và giờ (08:00–22:00, bước 30 phút). Khi thay đổi, hệ thống fetch song song reservation của 20 bàn cho ngày được chọn rồi tính lại trạng thái từng bàn theo khung giờ đó (kiểm tra overlap 2 giờ).
- **Ràng buộc cùng loại bàn:** Khi chọn nhiều bàn, chỉ được chọn bàn cùng loại (N / S / V). Bàn khác loại bị mờ (opacity thấp), click vào sẽ hiện toast cảnh báo đỏ 2.8 giây, không thêm vào selection.
- **Panel lịch đặt bàn (sidebar phải):** Layout đổi từ full-width sang 2 cột (floor map + sidebar 300 px). Sidebar hiển thị danh sách reservation sắp tới của user (24h qua đến tương lai), tự refresh sau khi đặt/hủy. Có nút hủy (chỉ hiện khi trạng thái `PENDING`), link "Xem tất cả →" đến `/profile`. Nếu chưa đăng nhập → thông báo mời đăng nhập.
- **Truyền ngày/giờ filter sang modal:** Khi mở `TableBookingModal`, truyền thêm `initialDate` và `initialTime` từ filter bar để modal mở ra đã điền sẵn ngày/giờ.
- Thay đổi tên filter date/time → reset `selectedTables` và xóa `typeError`.

#### `test_anti/src/pages/ReservationPage.css`
- **Thêm** `.res-user-panel`, `.res-rsv-*`, `.res-panel-*` — CSS cho toàn bộ sidebar lịch đặt bàn của user.
- **Thêm** `.res-filter-bar`, `.res-filter-input`, `.res-filter-spinner` — filter bar ngày/giờ.
- **Thêm** `.rmap-seat-dimmed`, `.rmap-bordered-cell-dimmed` — bàn mờ khi không đúng loại.
- **Thêm** `.rmap-type-toast` — toast cảnh báo chọn sai loại bàn.
- Sửa `.res-body` thành 2-column grid (`1fr 300px`); `.res-sidebar` dùng `position: sticky`.
- Responsive `≤ 900px`: sidebar xuống dưới, layout trở về 1 cột.

#### `test_anti/src/components/TableBookingModal.jsx`
- **Thêm props `initialDate`, `initialTime`:** Khởi tạo state `date` và `time` từ giá trị truyền vào (thay vì luôn mặc định là hôm nay / slot tiếp theo).
- **Thêm `skipTimeReset` ref:** Tránh `useEffect` reset lại `time` khi `date` không thay đổi và `initialTime` đã được truyền vào.

---

## [2026-06-08 #26] – Hoàn thiện UI/UX Đặt Bàn và Fix logic Hủy Bàn

### Frontend (`test_anti/`)

#### `test_anti/src/components/TableBookingModal.jsx` & `TableBookingModal.css`
- **Fix (1.4) Giới hạn ngày đặt:** Xóa class CSS dạng tooltip cũ gây nhiễu, thay thế bằng class `.tbm-date-simple-hint` hiển thị dưới dạng dòng chú thích văn bản đơn giản ("Chỉ đặt được trong vòng 7 ngày tới") tĩnh bên dưới ô chọn ngày.
- **Cập nhật giờ mở cửa:** Cập nhật lại khung giờ cho phép chọn đặt bàn từ `08:00` đến `22:00` (Thay cho 10:00 - 23:00 cũ) để phản ánh đúng thực tế của nhà hàng.
- **Fix (1.5) Giao diện chọn số lượng khách:** Loại bỏ 2 nút (+)/(-) rườm rà. Triển khai thanh trượt kéo (Range Slider `input type="range"`) cho phép chọn nhanh số lượng khách từ 1 đến tổng sức chứa của các bàn đã chọn.

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/services/impl/ReservationServiceImpl.java`
- **Logic Hủy Bàn (handleCancelled):** Thay đổi logic kiểm tra thời gian hủy bàn từ việc so sánh `reservedDate` (thời gian tạo đơn) sang `startTime` (thời gian nhận bàn). Khách hàng không được hủy lịch nếu thời điểm hiện tại chỉ còn cách giờ nhận bàn **dưới 2 tiếng**.
- **Phân quyền Admin:** Thêm kiểm tra `SecurityContextHolder`. Nếu người thao tác có quyền `ADMIN`, hệ thống sẽ bypass luật kiểm tra 2 tiếng và cho phép Admin hủy mọi lịch đặt bàn.

#### `restaurant/src/main/java/com/project/restaurant/exception/ErrorCode.java`
- **Việt hóa Error Message:** Đổi thông báo lỗi `RESERVATION_CANNOT_CANCEL` sang tiếng Việt ("Chỉ được huỷ bàn trước 2 tiếng so với giờ nhận bàn.") để hiển thị cảnh báo rõ ràng hơn cho người dùng trên UI.

#### `restaurant/src/test/java/com/project/restaurant/unit/service/ReservationServiceImplTest.java`
- Cập nhật lại Unit Test cho phần huỷ đặt bàn (`changeStatus_cancelPending_withinTimeLimit_succeeds` & `changeStatus_cancelPending_afterTwoHours_throwsCannotCancel`) sử dụng `startTime` thay vì `reservedDate`.
- Mock `SecurityContextHolder` trong test để đảm bảo bypass được logic phân quyền Admin.
- Fix các test bị lỗi do logic nghiệp vụ cũ thay đổi (ví dụ mock thêm `getReservationTables()`).

---

## [2026-06-08 #25] – Fix UI/UX luồng Đặt Bàn (ReservationPage + TableBookingModal)

### Frontend (`test_anti/`)

#### `test_anti/src/pages/ReservationPage.jsx` & `ReservationPage.css`
- **Fix (1.1) Sơ đồ bàn phản ánh đúng thực tế:** `mapTable()` giờ map chính xác trạng thái `OCCUPIED` → đỏ, `RESERVED` → xám xanh, `AVAILABLE` → xanh lá. Các bàn bận/đã đặt được vô hiệu hóa click (thêm CSS `cursor: not-allowed`). Trước đây mọi trạng thái đều bị gộp thành `available`.
- **Fix (1.5) Chọn nhiều bàn (Multi-select):** Hỗ trợ chọn/bỏ chọn nhiều bàn cùng lúc qua state `selectedTables`. Thêm floating bar (thanh nổi) ở dưới để hiển thị tóm tắt số bàn đang chọn và nút Xác nhận.
- **Cập nhật Legend:** Đổi nhãn trong bảng chú giải cho khớp màu với thực tế (Còn trống, Đang dùng, Đã đặt, Đã chọn).

#### `test_anti/src/components/TableBookingModal.jsx` & `TableBookingModal.css`
- **Fix (1.2) Giới hạn Timeline:** Chỉ hiển thị khung giờ hoạt động (10:00 - 23:00). Khôi phục lại bộ lọc thời gian để không cho phép đặt các khung giờ đã trôi qua trong ngày hôm nay. Nếu đã hết giờ hoạt động trong ngày, tự động chặn form và báo lỗi.
- **Fix (1.3) Tự động điền (Autofill):** Gọi `api.users.getMyInfo()` khi mount component để tự điền tên và số điện thoại của người dùng vào form đặt bàn. Có text "Đang tải..." trong lúc gọi API.
- **Fix (1.4) Giới hạn ngày đặt:** Thêm dòng tooltip "Chỉ đặt được trong vòng 7 ngày tới" ngay dưới input ngày để người dùng không bị bối rối.
- **Fix (1.6) Nâng cấp màn hình thành công:** Cải thiện UI màn hình khi đặt bàn thành công. Thêm hướng dẫn 3 bước cho khách (đến đúng giờ để giữ bàn trong 30 phút, quét QR tại bàn, xem lịch sử đặt) và thêm nút "Xem lịch đặt bàn" điều hướng thẳng về trang Hồ sơ.
- **Hỗ trợ tạo lịch đặt nhiều bàn:** Modal giờ nhận một mảng `tables[]` và hiển thị tổng số ghế. Payload gửi lên backend được map thành danh sách `reservationTables`. Xử lý check xung đột (`hasConflict`) đồng thời cho tất cả các bàn đã chọn.

---

## [2026-06-07 #24] – Fix Admin Giao dịch: cột Người dùng, search, tooltip UUID

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/domain/dto/TransactionDto.java`
- **Thêm** field `String userName` — trước đây DTO chỉ có `userId` (UUID) nên FE không lấy được tên người dùng

#### `restaurant/src/main/java/com/project/restaurant/mapper/TransactionMapper.java`
- **Thêm** `@Mapping(source = "user.userName", target = "userName")` trên `mapTo()` — MapStruct tự map `UserEntity.userName` sang DTO
- **Lưu ý:** Cần `mvn clean compile` để MapStruct regenerate `TransactionMapperImpl`

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminTransactionManagement.jsx`
- **Fix** cột "Người dùng": FE đọc `tx.userName` nhưng field này không tồn tại trong DTO cũ → luôn hiển thị "—". Sau fix BE bổ sung `userName`, cột hiển thị đúng tên đăng nhập
- **Fix** search filter: xóa `tx.userId` (UUID — vô nghĩa với người dùng) khỏi điều kiện lọc, giữ lại `tx.userName` → search theo tên đăng nhập hoạt động đúng
- **Thêm** `title={tx.transactionId}` và `title={tx.orderId}` vào các span rút gọn — hover hiện full UUID qua tooltip trình duyệt

---

## [2026-06-07 #23] – Fix phân trang Admin User + cải thiện bảng Admin Order

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminUserManagement.jsx`
- **Fix phân trang**: BE trả về plain `List<UserDto>` (không có server-side pagination) nên toàn bộ user được load 1 lần, trước đây `totalPages` bị set = 1 khiến không có nút chuyển trang
- **Thêm** `pagedUsers` — slice `filteredUsers` theo trang hiện tại (`(page-1)*10` đến `page*10`)
- **Tính** `totalPages = Math.ceil(filteredUsers.length / ITEMS_PER_PAGE)` thay vì lấy từ response
- **Bỏ** `totalPages`, `totalElements` khỏi state — giờ tính trực tiếp từ `filteredUsers`
- **Sửa** `loadUsers`: bỏ tham số `currentPage`, fetch 1 lần khi mount, không re-fetch khi đổi trang
- Kết quả: 13 user → 2 trang, footer hiển thị đúng "1–10 trên 13" / "11–13 trên 13"

#### `test_anti/src/pages/AdminPage/AdminOrderManagement.jsx`
- **Xóa** cột "Số món" (`<th>` + `<td>`) — cập nhật `colSpan` từ 7 → 6
- **Bỏ** icon `🪑` trước tên bàn — hiển thị tên bàn thuần
- **Nút thao tác**: chỉ hiện "Xem" duy nhất (bỏ nhánnh `canAct ? '✏️ Xử lý' : '👁 Xem'`), thêm `whiteSpace: nowrap`
- **Mã đơn hàng**: hiện full UUID (bỏ `substring`), thêm `title={order.orderId}` để xem full khi hover
- **Bố cục cột**: thêm `tableLayout: fixed` + `width: 100%`, cố định width từng cột:
  - Mã đơn hàng: 300px
  - Khách hàng: 160px
  - Bàn: 80px
  - Tổng tiền: 160px
  - Trạng thái: 160px
  - Thao tác: 90px

---

## [2026-06-07 #22] – Fix production: `/api/*` bị Vercel catch-all rewrite về `index.html`

### Frontend (`test_anti/`)

#### `test_anti/vercel.json`
- **Thêm** rewrite `/api/(.*)` → `https://restaurant-management-project.onrender.com/$1` đặt **trước** catch-all
- **Nguyên nhân gốc:** `vercel.json` chỉ có một rule duy nhất `"/(.*)" → /index.html`. Vercel xử lý rewrite server-side theo thứ tự từ trên xuống — rule này bắt **tất cả** path kể cả `/api/*`. Khi FE gọi `fetch('/api/users')`, Vercel trả về nội dung `index.html` với status 200 thay vì forward đến Render backend. `res.json()` fail (HTML không phải JSON) → `res.ok = true` → `request()` trả `{}` → component nhận `response = {}` → `Array.isArray({}) = false` → `content = []` → danh sách rỗng, **không có error message**
- **Fix:** Thêm rule `/api/(.*)` → `https://restaurant-management-project.onrender.com/$1` trước catch-all. Vercel dùng rule đầu tiên khớp — `/api/*` được proxy đến Render (server-side, không bị CORS), mọi route React khác vẫn nhận `index.html`

### Trước/sau fix

| Tình huống | Trước fix | Sau fix |
|---|---|---|
| `fetch('/api/users')` trên Vercel | Nhận `index.html` (200) → parse fail → trả `{}` | Proxy đến Render → JSON thật |
| Danh sách người dùng Admin | Luôn rỗng "0 người dùng" | Hiển thị đúng |
| Error message | Không hiện (vì status 200) | Chỉ hiện khi Render thực sự lỗi |
| Route React (`/admin/users`) | Vẫn hoạt động | Vẫn hoạt động |

### Lý do không phát hiện sớm
- Dev dùng Vite proxy (`vite.config.js`): `/api/*` → `http://localhost:8080` → hoạt động đúng
- Production dùng Vercel rewrite: thiếu rule API → mọi thứ về `index.html`
- Không có error nên khó debug: `request()` trả `{}` thay vì throw → component hiểu là "dữ liệu rỗng" chứ không phải lỗi mạng

---

## [2026-06-07 #21] – Fix Template Method: `orderRepository` null + thiếu cập nhật reservation sau CASH

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/pattern/payment/OrderCheckoutTemplate.java`
- **Bỏ** từ khóa `final` khỏi `processCheckout()`
- **Nguyên nhân gốc:** Spring Boot dùng CGLIB để proxy class con (`CashCheckoutProcessor`) nhằm xử lý `@Transactional`. CGLIB hoạt động bằng cách tạo một subclass và **override** các method để thêm logic transaction. Khi method là `final`, CGLIB không thể override → proxy object được tạo bởi `objenesis` (không gọi constructor) → tất cả fields kế thừa (`orderRepository`, `transactionRepository`, `userRepository`) đều `null` → `NullPointerException` khi gọi `orderRepository.save()`
- **Fix:** Bỏ `final` → CGLIB override được → proxy hoạt động đúng → fields được inject qua constructor của `CashCheckoutProcessor`

#### `restaurant/src/main/java/com/project/restaurant/pattern/payment/CashCheckoutProcessor.java`
- **Thêm** dependency `ReservationRepository` vào constructor
- **Thêm** method `completeArrivedReservation(OrderEntity order)` — port lại logic `updateReservationCOMPLETEIfPresent()` từ `OrderServiceImpl.handlePaid()` (luồng cũ):
  - Lấy danh sách `tableId` từ order
  - Tìm reservation có status `ARRIVED` gắn với các bàn đó qua `reservationRepository.findByTableIdsAndStatus()`
  - Set `reservationStatus = COMPLETED` + `checkOutTime = now()`
  - Set `user.validToReserve = true` + lưu DB
  - `reservationRepository.saveAll()`
- **Gọi** `completeArrivedReservation()` trong `executePayment()` sau bước giải phóng bàn và mở khoá user

### Trạng thái sau thanh toán CASH (so sánh trước/sau fix)

| Trường | Trước fix | Sau fix |
|---|---|---|
| `order.orderStatus` | PAID ✅ | PAID ✅ |
| `table.tableStatus` | AVAILABLE ✅ | AVAILABLE ✅ |
| `transaction.status` | SUCCESS ✅ | SUCCESS ✅ |
| `user.validToOrder` | true ✅ | true ✅ |
| `reservation.reservationStatus` | **ARRIVED ❌** | **COMPLETED ✅** |
| `reservation.checkOutTime` | **null ❌** | **now() ✅** |
| `user.validToReserve` | **false ❌** | **true ✅** |

---

## [2026-06-07 #20] – Fix UX: ẩn/hiện mật khẩu confirm + đổi icon toast

### Frontend (`test_anti/`)

#### `test_anti/src/pages/ProfilePage.jsx`
- **Thêm** state `showConfirm` cho field "Xác nhận mật khẩu mới" trong `EditProfileModal`
- **Bọc** field confirm trong `.prof-pw-wrap` + thêm nút toggle ẩn/hiện tương tự 2 field trên
- **Đổi icon** nút toggle của cả 3 field mật khẩu từ emoji (`🙈` / `👁`) → SVG giống `LoginPanel.jsx`:
  - Mắt mở (eye open): `<path d="M1 12s4-8 11-8..."/>` + `<circle cx="12" cy="12" r="3"/>`
  - Mắt gạch chéo (eye-off): 2 `<path>` + `<line x1="1" y1="1" x2="23" y2="23"/>`

#### `test_anti/src/components/Toast.jsx`
- **Xóa** `<span className="toast-icon">` chứa ký tự `✕` / `✓` / `⚠` khỏi render
- Toast giờ chỉ hiển thị text và nút đóng, không còn icon phía trước

---

## [2026-06-07 #19] — Fix lỗi khởi động CheckoutControllerV2 + Thêm chức năng đổi mật khẩu (user tự đổi)

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/pattern/payment/CheckoutControllerV2.java`
- **Fix** lỗi `UnsatisfiedDependencyException`: Spring Boot không thể inject `OrderCheckoutTemplate` vì có 2 bean (`cashCheckoutProcessor`, `momoCheckoutProcessor`)
- **Nguyên nhân gốc:** `@RequiredArgsConstructor` (Lombok) sinh constructor tự động nhưng không copy `@Qualifier` từ field sang constructor parameter — Spring 6.1+ yêu cầu `@Qualifier` phải nằm trực tiếp trên constructor parameter
- **Fix:** Bỏ `@RequiredArgsConstructor`, viết constructor tay với `@Qualifier("cashCheckoutProcessor")` và `@Qualifier("momoCheckoutProcessor")` trên từng parameter

#### `restaurant/src/main/java/com/project/restaurant/exception/ErrorCode.java`
- **Thêm** `WRONG_PASSWORD(1020, "Current password is incorrect")` — mật khẩu hiện tại không đúng
- **Thêm** `NEW_PASSWORD_SAME(1021, "New password must be different from current password")` — mật khẩu mới trùng cũ

#### `restaurant/src/main/java/com/project/restaurant/domain/dto/request/ChangePasswordRequest.java` *(file mới)*
- DTO nhận request đổi mật khẩu: `oldPassword` (NotBlank) + `newPassword` (NotBlank, min 8 ký tự)

#### `restaurant/src/main/java/com/project/restaurant/services/UserService.java`
- **Thêm** method signature `void changePassword(String oldPassword, String newPassword)`

#### `restaurant/src/main/java/com/project/restaurant/services/impl/UserServiceImpl.java`
- **Thêm** `changePassword()` với 3 bước kiểm tra:
  1. Tìm user qua `SecurityContextHolder` (dùng JWT)
  2. `passwordEncoder.matches(oldPassword, user.getPassword())` — sai → throw `WRONG_PASSWORD`
  3. `passwordEncoder.matches(newPassword, user.getPassword())` — trùng cũ → throw `NEW_PASSWORD_SAME`
  4. Hash mật khẩu mới và lưu
- `@PreAuthorize("hasAnyRole('ADMIN','CUSTOMER')")` — yêu cầu đăng nhập

#### `restaurant/src/main/java/com/project/restaurant/controller/UserController.java`
- **Thêm** import `ChangePasswordRequest`
- **Thêm** endpoint `POST /users/change-password` (ADMIN/CUSTOMER) — gọi `userService.changePassword()`
- Trả về `ApiResponse<Void>` với message "Đổi mật khẩu thành công"

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Thêm** `users.changePassword(oldPassword, newPassword)` → `POST /users/change-password { oldPassword, newPassword }`

#### `test_anti/src/pages/ProfilePage.jsx`
- **Gộp** phần đổi mật khẩu trực tiếp vào `EditProfileModal` (thay vì tạo modal riêng):
  - **Thêm** divider "Đổi mật khẩu" phân tách với phần thông tin cá nhân
  - **Thêm** 3 field mới: `oldPassword`, `newPassword`, `confirmPw` — kèm nút 👁 ẩn/hiện cho 2 field đầu
  - **Logic:** nếu cả 3 field đều trống → chỉ lưu hồ sơ, không gọi API đổi mật khẩu; nếu có điền → validate rồi gọi `changePassword` sau khi lưu profile thành công
  - **Validate phía client:** mật khẩu mới ≥ 8 ký tự, xác nhận khớp, mật khẩu cũ không được trống khi muốn đổi
  - **Map lỗi** từ tiếng Anh (BE) sang tiếng Việt thân thiện

#### `test_anti/src/pages/ProfilePage.css`
- **Thêm** `.prof-section-divider` — dòng phân cách có label, font nhỏ uppercase
- **Thêm** `.prof-pw-wrap` — container `position: relative` cho input + nút toggle ẩn/hiện
- **Thêm** `.prof-pw-toggle` — nút 👁 absolute bên phải input

### Luồng đổi mật khẩu

| Bước | Mô tả |
|---|---|
| User mở "Chỉnh sửa hồ sơ" | Modal hiện cả phần thông tin lẫn phần đổi mật khẩu |
| Để trống 3 field mật khẩu | Chỉ lưu displayName/email/phone, không đổi mật khẩu |
| Điền đủ 3 field | Validate → `POST /users` (profile) → `POST /users/change-password` |
| Mật khẩu cũ sai | BE trả `WRONG_PASSWORD` → FE hiện "Mật khẩu hiện tại không đúng." |
| Mật khẩu mới trùng cũ | BE trả `NEW_PASSWORD_SAME` → FE hiện "Mật khẩu mới phải khác mật khẩu hiện tại." |

---

## [2026-06-07 #17] — Áp dụng Template Method Pattern vào luồng thanh toán

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/pattern/payment/` *(package mới, 5 files)*
- **Tạo mới** toàn bộ package `com.project.restaurant.pattern.payment` — hoàn toàn tách biệt, **không sửa bất kỳ file gốc nào**

##### `OrderCheckoutTemplate.java` *(Abstract class — cốt lõi)*
- Định nghĩa bộ khung `processCheckout()` được đánh dấu `final` — class con không thể đảo thứ tự bước
- **Bước 1** `loadAndValidateOrder()` — load order, kiểm tra status phải là `PREPARE` (CHUNG)
- **Bước 2** `fetchPendingTransaction()` — lấy transaction PENDING gần nhất (CHUNG)
- **Bước 3** `executePayment()` — **abstract**, class con bắt buộc implement (KHÁC BIỆT)
- **Bước 4** `save order + transaction` — sau khi thanh toán khởi tạo xong (CHUNG)

##### `CashCheckoutProcessor.java` *(Concrete — tiền mặt)*
- `@Service("cashCheckoutProcessor")` — được inject qua `@Qualifier` trong controller
- `executePayment()`: set order → `PAID`, transaction → `SUCCESS` + thời gian, giải phóng bàn (`AVAILABLE`), mở cờ `validToOrder = true`

##### `MomoCheckoutProcessor.java` *(Concrete — MoMo)*
- `@Service("momoCheckoutProcessor")`
- `executePayment()`: gọi API MoMo lấy `payUrl`, set order → `AWAITING_PAYMENT`, ghi `momoRequestId` vào transaction
- Dùng lại thuật toán HMAC-SHA256 từ `MomoPaymentServiceImpl` (copy, không import)

##### `CheckoutControllerV2.java` *(Controller mới)*
- Endpoint: `POST /checkout/v2?orderId={uuid}&method=CASH|MOMO`
- Chọn processor qua `switch(method)` + `@Qualifier`
- **Kill switch BE:** comment `@RestController` → Spring không đăng ký route → hệ thống cũ chạy bình thường

##### `CheckoutResult.java` *(DTO)*
- Fields: `orderId`, `paymentMethod`, `message`, `payUrl` (null với CASH), `totalAmount`

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Thêm** nhóm `checkoutV2`:
  ```js
  checkoutV2: {
    checkout: (orderId, method) =>
      request('POST', `/checkout/v2?orderId=${orderId}&method=${method}`),
  }
  ```
- **Thêm** `checkoutV2` vào export `api`

#### `test_anti/src/pages/TestTablePage.jsx`
- **Thêm** kill switch ở dòng đầu file:
  ```js
  const USE_TEMPLATE_METHOD = true; // false → fallback về luồng cũ
  ```
- **Thêm** hàm `handleCheckoutV2(method)` sau `handleInitMomo`:
  - Gọi `api.checkoutV2.checkout(orderId, method)`
  - MOMO: lưu `payUrl` vào state
  - Refresh order sau đó, nếu `PAID` → reload reservation
  - Toast thành công / thất bại
- **Sửa** nút "Thanh toán tiền mặt" — rẽ nhánh qua kill switch:
  - `true` → `handleCheckoutV2('CASH')`
  - `false` → `handleChangeOrderStatus('PAID')` (cũ)
- **Sửa** nút "Tạo link MoMo" — rẽ nhánh qua kill switch:
  - `true` → `handleCheckoutV2('MOMO')`
  - `false` → `handleInitMomo()` (cũ)

### Luồng Template Method so với luồng cũ

| Hành động | Luồng cũ | Template Method (`/checkout/v2`) |
|---|---|---|
| Thanh toán tiền mặt | `PATCH /orders/{id}/changeStatus {PAID}` | `POST /checkout/v2?method=CASH` |
| Khởi tạo MoMo | `POST /payment/momo/initiate` | `POST /checkout/v2?method=MOMO` |
| Bước validate order | nằm rải rác trong `OrderServiceImpl` | `loadAndValidateOrder()` — tập trung trong abstract class |
| Thêm phương thức mới (ZaloPay…) | phải sửa `OrderServiceImpl` | tạo class mới extend `OrderCheckoutTemplate` |

### Kill switch — tắt an toàn
- **BE:** comment `@RestController` trong `CheckoutControllerV2.java` → route không được đăng ký
- **FE:** đổi `USE_TEMPLATE_METHOD = false` → 2 nút CASH/MOMO tự động fallback về luồng cũ
- Không có file gốc nào bị ảnh hưởng khi tắt

---

## [2026-06-07 #16] — Fix MoMo: HMAC-SHA256 null key + redirect về trang đặt món sau thanh toán

### Backend (`restaurant/`)

#### `restaurant/src/main/resources/application-local.properties`
- **Fix** `momo.partner-code`, `momo.access-key`, `momo.secret-key` từ rỗng → điền sandbox credentials của MoMo
  - **Nguyên nhân lỗi:** `SecretKeySpec` throw `IllegalArgumentException: Empty key` khi secret-key là chuỗi rỗng → bị catch trong `hmacSha256()` → FE hiển thị toast "Failed to create HMAC-SHA256 signature"
- **Fix** `momo.ipn-url`: đổi từ `http://localhost:8080/...` → ngrok public URL (`https://satin-snowdrop-caterer.ngrok-free.dev/payment/momo/ipn`)
  - **Nguyên nhân:** MoMo server không thể gọi vào `localhost` → IPN callback không bao giờ đến → order không được cập nhật PAID dù user thanh toán thành công
- **Fix** `momo.redirect-url`: đổi về đúng BE endpoint `http://localhost:8080/payment/momo/return` (đã bị đổi nhầm sang port 5173)
- **Thêm** `frontend.url=http://localhost:5173`

#### `restaurant/src/main/resources/application.properties`
- **Thêm** `frontend.url=${FRONTEND_URL}` — bind biến môi trường cho URL frontend

#### `restaurant/src/main/java/com/project/restaurant/controller/PaymentController.java`
- **Refactor** `handleMomoReturn()`: đổi từ trả về JSON → **HTTP 302 redirect** về FE trang đặt món
  - Inject thêm `OrderService` và `@Value("${frontend.url}") String frontendUrl`
  - Logic: parse `momoOrderId` (`uuid_timestamp`) → lấy UUID gốc → `orderService.findOne()` → `order.getOrderTables().get(0).getTable().getTableName()` → redirect sang `${frontendUrl}/table/{tableName}`
  - Fallback: nếu parse thất bại → redirect về `${frontendUrl}` (homepage)
  - **Trước:** user thấy raw JSON `{"code":1000,"message":"Thanh toan MoMo thanh cong..."}` sau khi thanh toán
  - **Sau:** user tự động quay về đúng trang bàn (`/table/V-05`) với order status = PAID

### Config production (Render)

#### `restaurant/.env`
- `MOMO_REDIRECT_URL` = `https://restaurant-management-project.onrender.com/payment/momo/return` (trỏ về BE endpoint, BE sẽ redirect tiếp về FE)
- `MOMO_IPN_URL` = `https://restaurant-management-project.onrender.com/payment/momo/ipn` (không cần ngrok khi đã deploy)
- Cần thêm biến `FRONTEND_URL` = Vercel URL trên Render dashboard để BE biết redirect về đâu

### Luồng MoMo hoàn chỉnh sau fix
```
User bấm "Tạo link MoMo" → BE tạo signature HMAC-SHA256 (đã có key) → MoMo trả payUrl
User thanh toán trên trang MoMo
  → [IPN] MoMo POST /payment/momo/ipn → BE cập nhật order PAID (cần ngrok local / Render production)
  → [Redirect] MoMo GET /payment/momo/return?orderId=uuid_ts&resultCode=0
     → BE parse orderId → tìm tableName → HTTP 302 → FE /table/{tableName}
     → User thấy trang đặt món, order status PAID
```

---

## [2026-06-07 #15] — Fix cập nhật nguyên liệu tạo bản mới + UI theo loại bàn

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/services/impl/IngredientServiceImpl.java`
- **Fix** `fullUpdate()`: thêm `ingredientEntity.setIngredientId(ingredientId)` trước `save()`
  - **Nguyên nhân gốc:** FE gửi body `{ name, quantity }` không có `ingredientId` → mapper tạo entity với `ingredientId = null` → JPA sinh UUID mới → **INSERT thay vì UPDATE** → mỗi lần "Cập nhật" lại tạo thêm một bản ghi mới trong DB

#### `restaurant/src/main/java/com/project/restaurant/controller/IngredientController.java`
- **Thêm** `@PreAuthorize("hasAnyRole('ADMIN')")` vào `PUT /ingredients/{ingredientId}` — endpoint này trước đó thiếu annotation bảo mật, bất kỳ user đã đăng nhập đều gọi được

### Frontend (`test_anti/`)

#### `test_anti/src/pages/TestTablePage.jsx`
- **Xóa** dòng `Mã đơn: {shortId(order.orderId)}` khỏi card Thanh toán — thông tin thừa, không cần thiết trong context phục vụ tại bàn

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Áp màu theo loại bàn** lên icon bàn (`admin-res-table-icon`) và nút "Đổi trạng thái":
  - Dùng `cardBg`, `cardText`, `cardBorder` (đã tính sẵn từ `getReservationTableStyle`) làm inline style
  - STANDARD (N-xx): nền `#2E7D32` xanh đậm, chữ trắng
  - SPECIAL (S-xx): nền `#43A047` xanh vừa, chữ trắng
  - VIP (V-xx): nền `#FFC107` vàng, chữ đen `#222`

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Xóa** `background: #21833a` và `color: #ffffff` hardcode khỏi `.admin-res-table-icon` — màu nay do inline style kiểm soát theo loại bàn

---

## [2026-06-07 #12] — Fix TestTablePage: `today` dùng giờ địa phương thay vì UTC

### Frontend (`test_anti/`)

#### `test_anti/src/pages/TestTablePage.jsx`
- **Sửa** `today`: đổi từ `new Date().toISOString().slice(0, 10)` (UTC) → dùng `getFullYear/getMonth/getDate` theo giờ địa phương — tránh lệch ngày ở UTC+7 khi fetch reservation theo ngày
- **Giữ nguyên** logic check: cả `CONFIRMED` lẫn `ARRIVED` đều phải thỏa `startTime ≤ now ≤ endTime` mới được vào trang đặt món

---

## [2026-06-06 #11] — Mở toàn bộ khung giờ đặt bàn (00:00–23:30)

### Frontend (`test_anti/`)

#### `test_anti/src/components/TableBookingModal.jsx`
- **Sửa** `HOUR_START`: `10` → `0`
- **Sửa** `HOUR_END`: `22` → `24`
- **Sửa** `TIME_SLOTS`: từ mảng hardcode 10:00–21:30 → sinh động 48 slot `00:00`–`23:30` (bước 30 phút)
- **Kết quả:** Timeline hiển thị toàn bộ 24 giờ; dropdown giờ bắt đầu có tất cả slot trong ngày

#### `test_anti/src/components/AdminTableDetailModal.jsx`
- **Sửa** `HOUR_START`, `HOUR_END`, `TIME_SLOTS` tương tự như trên

---

## [2026-06-06 #10] — Ẩn UUID, hiển thị userName trong danh sách user Admin

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminUserManagement.jsx`
- **Sửa** dòng phụ dưới tên user trong bảng: `user.id` (UUID dài) → `user.userName` (tên đăng nhập)

---

## [2026-06-06 #9] — Fix UserMapper không map userId (userID ↔ userId mismatch)

### Nguyên nhân gốc
`UserEntity` khai báo field `userID` (chữ D hoa) → Lombok sinh getter `getUserID()`.
`UserDto` khai báo field `userId` (d thường) → Lombok sinh getter `getUserId()`.
MapStruct so khớp theo tên getter → không tự map được → `userId` trong JSON response luôn `null`.
Hậu quả: `adminApi.users.update(user.id, payload)` gọi `PATCH /users/` (không có UUID) → 404.

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/mapper/UserMapper.java`
- **Thêm** `@Override @Mapping(source = "userID", target = "userId") UserDto mapTo(UserEntity)`
- **Thêm** `@Override @Mapping(source = "userId", target = "userID") UserEntity mapFrom(UserDto)`
- **Lý do:** Bridge tường minh giữa tên field khác nhau — MapStruct sẽ regenerate `UserMapperImpl` khi rebuild

> **Lưu ý:** Cần `mvn clean compile` (hoặc restart Spring Boot qua IDE) để MapStruct regenerate `target/.../UserMapperImpl.java`

---

## [2026-06-06 #8] — Fix endpoint chỉnh sửa user của Admin

### Vấn đề cũ (3 bug liên quan)

| # | Vị trí | Vấn đề | Hậu quả |
|---|---|---|---|
| 1 | `adminApiService.js` | `update(userId, data)` gọi `PATCH /users/{userId}` nhưng endpoint chưa tồn tại ở BE | Luôn 404 |
| 2 | `AdminUserManagement.jsx` | Import `api` từ `apiService.js`; gọi `api.users.update(user.id, payload)` — `apiService.js` chỉ nhận 1 tham số `(data)` nên `user.id` bị gửi làm body, `payload` bị bỏ hoàn toàn | Payload sai hoàn toàn |
| 3 | `PATCH /users` (BE) | Dùng `SecurityContextHolder` để xác định user → admin chỉ cập nhật chính mình, không cập nhật được user khác | Không sửa được user theo ID |

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/services/UserService.java`
- **Thêm** method signature `partialUpdateByAdmin(UUID userId, UserEntity userEntity)`

#### `restaurant/src/main/java/com/project/restaurant/services/impl/UserServiceImpl.java`
- **Thêm** `partialUpdateByAdmin()`: fetch user theo `userId` từ DB (không dùng JWT), áp dụng patch các field `phone`, `email`, `displayName`, `avatarUrl`, `password` (nếu có); hash password khi truyền vào
- **Annotation** `@PreAuthorize("hasRole('ADMIN')")` — chỉ admin được gọi

#### `restaurant/src/main/java/com/project/restaurant/controller/UserController.java`
- **Thêm** endpoint `PATCH /users/{userId}` (ADMIN-only) gọi `partialUpdateByAdmin(userId, dto)`
- **Giữ nguyên** `PATCH /users` (cũ) — vẫn dùng JWT principal cho user tự cập nhật profile

### Frontend (`test_anti/`)

#### `test_anti/src/services/adminApiService.js`
- **Cập nhật comment** `users.update`: ghi rõ gọi `PATCH /users/{userId}`, BE dùng path variable (không phải JWT)

#### `test_anti/src/pages/AdminPage/AdminUserManagement.jsx`
- **Thêm** import `adminApi` từ `adminApiService.js`
- **Sửa** `api.users.getAll()` → `adminApi.users.getAll()`
- **Sửa** `api.users.update(user.id, payload)` → `adminApi.users.update(user.id, payload)` (gọi đúng endpoint `PATCH /users/{userId}`)
- **Giữ nguyên** `api.uploads.uploadImage()` — upload Cloudinary không cần adminApi

---

## [2026-06-06 #7] — Đổi tên Navbar + fix định dạng giá FoodDetail

### Frontend (`test_anti/`)

#### `test_anti/src/components/Navbar.jsx`
- **Đổi** logo từ `🌿 Viet Green` → `🍃 La Verde` — nhất quán với footer và hero đã đổi tại [2026-06-06 #2]

#### `test_anti/src/components/FoodDetail.jsx`
- **Sửa** định dạng giá món chính: `(price / 1000).toFixed(2) USD` → `price.toLocaleString('vi-VN') VND`
  - Trước: `85.00 USD` (sai đơn vị và sai giá trị)
  - Sau: `85.000 VND` (đúng định dạng, khớp với card gợi ý món bên dưới)

---

## [2026-06-06 #6] — Fix vòng lặp vô hạn khi search không có kết quả + short-circuit fetch

### Vấn đề cũ
Gõ từ khoá không khớp món nào (ví dụ "tra" không dấu) → FE liên tục gửi API xen kẽ `page=-1` (500) và `page=0` (200) vô tận, skeleton loading không tắt.

### Nguyên nhân gốc

Spring `Page` trả về `totalPages = 0` khi không có kết quả. FE dùng `totalPages` để clamp giá trị trang:
```js
const page = Math.min(Math.max(1, urlPage), totalPages);
// Math.min(1, 0) = 0  ← page bị clamp về 0
```
→ `bePageIndex = 0 - 1 = -1` → BE ném lỗi `"Page index must not be less than zero"` (500)
→ `.catch()` reset `totalPages = 1` → page về 1 → fetch thành công nhưng lại nhận `totalPages = 0`
→ vòng lặp vô hạn.

### Frontend (`test_anti/`)

#### `test_anti/src/App.jsx` — `MenuPageRoute`

**Fix vòng lặp (`totalPages = 0`):**
- **Sửa** `setTotalPages(data?.totalPages ?? 1)` → `setTotalPages(Math.max(1, data?.totalPages ?? 1))`
  - Clamp `totalPages` tối thiểu là 1 → `page` không bao giờ bị clamp về 0 → `bePageIndex` không bao giờ âm

**Thêm short-circuit khi search không có kết quả:**
- **Thêm** `useRef` vào import
- **Thêm** `noResultQueryRef = useRef('')` — ref ghi nhớ query cuối trả về 0 kết quả
- **Sửa** fetch useEffect: trước khi gọi API, kiểm tra nếu query hiện tại là *phần mở rộng* của query đã biết không có kết quả → bỏ qua fetch, hiển thị "Không tìm thấy" ngay
- **Sửa** fetch `.then()`: sau khi nhận kết quả, cập nhật `noResultQueryRef`:
  - 0 kết quả và query không rỗng → `noResultQueryRef.current = debouncedQuery.trim()`
  - Có kết quả → `noResultQueryRef.current = ''`
- **Tách** effect reset page thành 2 effect riêng:
  - Khi đổi `activeCategory` → reset page **và** xoá `noResultQueryRef.current = ''`
  - Khi đổi `debouncedQuery` → chỉ reset page

### Luồng mới
```
User gõ "pizzzzz" → 0 kết quả → noResultQueryRef = "pizzzzz"
User gõ "pizzzzzx" → "pizzzzzx".startsWith("pizzzzz") = true → skip fetch, hiện ngay "Không tìm thấy"
User xoá về "pizzzz" → không starts with → fetch bình thường (có thể có kết quả)
User đổi category → noResultQueryRef = '' → fetch bình thường
```

---

## [2026-06-06 #5] — Tìm kiếm sản phẩm BE + phân trang kết quả search + debounce FE

### Vấn đề cũ
Thanh search trong trang Menu chỉ lọc client-side trên **12 món của trang hiện tại**. Nếu món cần tìm nằm ở trang 2, 3... → không tìm thấy. Không thể phân trang kết quả search vì FE không biết tổng số kết quả.

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/repositories/ProductRepository.java`
- **Thêm** `findByNameContainingIgnoreCase(String name, Pageable pageable)` — Spring Data tự sinh SQL `WHERE LOWER(name) LIKE LOWER('%name%') LIMIT ? OFFSET ?`
- **Thêm** `findByCategory_CategoryIdAndNameContainingIgnoreCase(UUID id, String name, Pageable pageable)` — lọc theo category + tên cùng lúc

#### `restaurant/src/main/java/com/project/restaurant/services/ProductService.java`
- **Thêm** overload `findAllPaged(int page, int size, String name)` — tìm kiếm toàn bộ sản phẩm theo tên
- **Thêm** overload `findByCategoryPaged(UUID categoryId, int page, int size, String name)` — tìm kiếm trong một category

#### `restaurant/src/main/java/com/project/restaurant/services/impl/ProductServiceImpl.java`
- **Implement** `findAllPaged(page, size, name)`:
  - `name` null/blank → `productRepository.findAll(pageable)` (không lọc)
  - `name` có giá trị → `findByNameContainingIgnoreCase(name, pageable)`
- **Implement** `findByCategoryPaged(categoryId, page, size, name)`:
  - `name` null/blank → `findByCategory_CategoryId(categoryId, pageable)`
  - `name` có giá trị → `findByCategory_CategoryIdAndNameContainingIgnoreCase(categoryId, name, pageable)`

#### `restaurant/src/main/java/com/project/restaurant/controller/ProductController.java`
- **Thêm** `@RequestParam(required = false) String name` vào `GET /products`
- **Thêm** `@RequestParam(required = false) String name` vào `GET /products/category/{categoryId}`
- **Cập nhật** cả 2 endpoint gọi overload mới có `name` thay vì overload cũ — backward compat: không truyền `name` → BE bỏ qua lọc

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Sửa** `products.getAllPaged(page, size, name)`: thêm param `name` — chỉ thêm `&name=...` vào URL khi có giá trị, tránh gửi param rỗng
- **Sửa** `products.getByCategoryPaged(categoryId, page, size, name)`: tương tự

#### `test_anti/src/App.jsx` — `MenuPageRoute`
- **Thêm** state `debouncedQuery`: cập nhật 400ms sau lần gõ cuối cùng (`setTimeout` + cleanup trong `useEffect`)
  - Mục đích: tránh gọi API liên tục mỗi keystroke — chỉ gửi request khi user dừng gõ
- **Sửa** `fetchProds`: truyền `debouncedQuery` vào `getAllPaged` / `getByCategoryPaged` thay vì bỏ trống
- **Xoá** filter client-side `filteredItems = products.filter(...)` — BE đã lo việc lọc
- **Sửa** dependency array fetch `useEffect`: thay `searchQuery` bằng `debouncedQuery`
- **Sửa** reset page `useEffect`: thay `searchQuery` bằng `debouncedQuery`

### Luồng mới
```
User gõ "pizza"
  → searchQuery = "pizza" (cập nhật ngay — input responsive)
  → 400ms sau → debouncedQuery = "pizza"
  → fetch GET /products?page=0&size=12&name=pizza
  → BE trả về { content: [...], totalPages: N, ... }
  → FE hiển thị kết quả + pagination bình thường
```

---

## [2026-06-06 #4] — Màu card reservation khớp màu bàn + Check conflict bên user

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Thay** bộ màu header card reservation bằng đúng màu bàn trên sơ đồ:
  - STANDARD (N-xx): nền `#2E7D32` xanh đậm, chữ trắng
  - SPECIAL (S-xx): nền `#43A047` xanh vừa, chữ trắng
  - VIP (V-xx): nền `#FFC107` vàng, chữ đen `#222`
- **Màu cố định** — không phân biệt card đang mở hay đóng; border card cũng theo loại bàn (`#1b5e20` / `#2e7d32` / `#f9a800`)
- **Hover** dùng `filter: brightness(0.93)` thay vì hardcode màu cụ thể

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Xoá** rule `.admin-res-booking-card.active .admin-res-card-header { background: #21833a; color: #ffffff }` — background nay set qua inline style
- **Sửa** `.admin-res-card-meta`: dùng `color: inherit; opacity: 0.85` để chữ sub tự kế thừa màu text của loại bàn
- **Sửa** hover header: `filter: brightness(0.93)` thay `background: #e8f5ec`

#### `test_anti/src/components/AdminTableDetailModal.jsx`
- **Sửa** banner cảnh báo conflict: bỏ icon `⚠`, đổi text thành "Khung giờ trùng với lịch đặt bàn khác, vui lòng chọn lại."
- **Thêm** `disabled={bookLoading || hasConflict}` vào nút "Xác nhận đặt bàn" — không cho submit khi đang có conflict

#### `test_anti/src/components/TableBookingModal.jsx`
- **Thêm** `hasConflict` — kiểm tra slot người dùng chọn có đè lên booking active (PENDING/CONFIRMED/ARRIVED) không: `myStart < bEnd && myEnd > bStart`
- **Thêm** banner cảnh báo "Khung giờ trùng với lịch đặt bàn khác, vui lòng chọn lại." khi `hasConflict = true`
- **Thêm** `disabled={submitting || hasConflict}` vào nút "Xác nhận đặt bàn"
- **Trước đây:** bên user không có check conflict — chỉ hiển thị timeline trực quan, backend mới từ chối

---

## [2026-06-06 #3] — Fix UI accordion Admin + Màu card theo loại bàn

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Xóa** `max-height: 440px` khỏi `.admin-res-card-list` — list card giờ tự co giãn theo nội dung thực tế, không còn khoảng trống trắng phía dưới khi accordion đang mở
- **Xóa** rule `.admin-res-booking-card .admin-res-mini-icon { position: absolute; top: 22px; right: 14px; }` — rule này đang kéo tất cả icon trong card body lên góc trên phải, gây lỗi hiển thị
- **Xóa** rule `.admin-res-booking-card:nth-child(even) .admin-res-card-header { background: #fffbea; }` — thay thế bằng màu theo loại bàn

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Thêm** helper `getReservationTableStyle(res)`: đọc `tableName` của bàn đầu tiên trong reservation — prefix `V` → VIP, `S` → SPECIAL, `N` → STANDARD
- **Thêm** constant `TABLE_STYLE_HEADER_BG`: map loại bàn → màu nền header card

| Loại bàn | Tên bàn | Màu nền |
|---|---|---|
| STANDARD | N-01 → N-09 | Xanh lá nhạt `#f4fbf6` |
| SPECIAL | S-01 → S-05 | Cam nhạt `#fff3e0` |
| VIP | V-01 → V-06 | Vàng nhạt `#fdfbee` |

- **Áp dụng** `style={{ background: headerBg }}` vào button `.admin-res-card-header` theo loại bàn; khi card đang mở (active) giữ nguyên nền xanh đậm `#21833a`

---

## [2026-06-06 #2] — Việt hóa HomePage + Accordion panel đặt bàn Admin

### Frontend (`test_anti/`)

#### `test_anti/src/pages/HomePage.jsx`
- **Đổi theme** toàn bộ từ nhà hàng Việt → nhà hàng Ý (**La Verde Ristorante**)
- **Việt hóa** 100% text tiếng Anh còn sót lại trên trang

| Khu vực | Trước | Sau |
|---|---|---|
| Hero label | `Authentic Vietnamese Cuisine` | `Ẩm Thực Ý Chính Hiệu` |
| Hero title | `Viet Green Restaurant` | `La Verde Ristorante` |
| Hero buttons | `View Menu / Reserve Table` | `Xem Thực Đơn / Đặt Bàn Ngay` |
| Scroll hint | `Scroll to explore` | `Cuộn để khám phá` |
| Stats | `Years of Experience / Signature Dishes / Happy Customers / Average Rating` | `Năm Kinh Nghiệm / Món Ý Đặc Sắc / Thực Khách Hài Lòng / Đánh Giá Trung Bình` |
| About eyebrow | `About Us` | `Về Chúng Tôi` |
| About title | `A Culinary Journey Through Vietnam` | `Hành Trình Ẩm Thực Đến Nước Ý` |
| Story badge | `Award Winning Chef` | `Đầu Bếp Đạt Giải Thưởng` |
| Story eyebrow | `Our Story` | `Câu Chuyện Của Chúng Tôi` |
| Story chef | `Nguyễn Văn Phúc (Việt Nam)` | `Marco Rossi (Rome & Florence)` |
| Story features | `Farm-to-table / natural broths / no MSG` | `Nguyên liệu nhập từ Ý / lò nướng củi / không chất bảo quản` |
| Signature eyebrow | `Our Specialties` | `Món Đặc Biệt` |
| Signature title | `Signature Selection` | `Tinh Hoa Ẩm Thực Ý` |
| Reviews eyebrow | `What Our Guests Say` | `Thực Khách Nói Gì` |
| Reviews title | `Guest Experiences` | `Cảm Nhận Của Thực Khách` |
| CTA title | `Ready for an Authentic Vietnamese Experience?` | `Sẵn Sàng Cho Một Trải Nghiệm Ẩm Thực Ý Chính Hiệu?` |
| CTA buttons | `Order Now / Make a Reservation` | `Đặt Món Ngay / Đặt Bàn Trước` |
| Footer logo | `🌿 Viet Green` | `🍕 La Verde` |
| Footer tagline | `Authentic Vietnamese cuisine from the heart of Hanoi` | `Ẩm thực Ý chính hiệu giữa lòng Hà Nội` |
| Footer nav header | `Navigate` | `Điều Hướng` |
| Footer contact | `Contact` | `Liên Hệ` |
| Footer contact details | Địa chỉ/email Viet Green | `18 Tràng Tiền / hello@laverde.vn` |
| Footer reserve | `Reserve a Table / Reserve Now` | `Đặt Bàn Trước / Đặt Bàn Ngay` |
| Footer copyright | `© 2026 Viet Green Restaurant` | `© 2026 La Verde Ristorante` |

- **Cập nhật** `FALLBACK_REVIEWS`: 3 đánh giá mới về pasta carbonara, pizza lò củi, tiramisu
- **Cập nhật** Stats: giá trị `24+` năm / `150+` món → `15+` năm / `80+` món phù hợp nhà hàng Ý
- **Fix** nút "Xem Tất Cả Đánh Giá": bỏ ký tự `→` thừa trong text (đã có SVG arrow icon)

---

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.jsx`
- **Bỏ auto-select**: xóa logic tự động chọn reservation đầu tiên khi fetch — panel sắp tới luôn bắt đầu ở trạng thái đóng
- **Chuyển sang Accordion**: mỗi reservation card giờ gồm 2 phần:
  - **Header** (luôn hiện): mã ID rút gọn + badge trạng thái + tên khách · ngày + mũi tên `▾` xoay khi mở
  - **Body** (ẩn/hiện theo toggle): toàn bộ chi tiết (bàn, ngày giờ, thời lượng, số khách, khách hàng, SĐT) + nút "Xem chi tiết" / "Đổi trạng thái"
  - Click card đang mở → đóng lại; click card khác → mở card đó; chỉ 1 card mở cùng lúc
- **Bỏ giới hạn** `slice(0, 5)` — hiện toàn bộ reservation trong danh sách
- **Xóa** `admin-res-detail-card` riêng biệt bên dưới — chi tiết nay nằm inline trong accordion body
- **Animation**: body mở có hiệu ứng `fadeIn + translateY` 0.18s

#### `test_anti/src/pages/AdminPage/AdminReservationManagement.css`
- **Sửa** `.admin-res-card-list`: thêm `max-height: 440px` + `overflow-y: auto` + scrollbar mảnh màu xanh lá (`scrollbar-width: thin`)
- **Sửa** `.admin-res-booking-card`: từ `<button>` full-width → `<div>` container với `border`, `border-radius`, `overflow: hidden`; card chẵn đổi nền header thành `#fffbea` (vàng nhạt)
- **Thêm** `.admin-res-card-header`: nút clickable bên trong card, nền `#f4fbf6`, hover `#e8f5ec`; khi card active → nền xanh `#21833a` chữ trắng
- **Thêm** `.admin-res-card-header-top`: flex row chứa ID + badge + chevron
- **Thêm** `.admin-res-card-meta`: text phụ (tên · ngày), xám khi đóng / xanh nhạt khi mở
- **Thêm** `.admin-res-chevron` + `.admin-res-chevron.open`: mũi tên `▾` xoay 180° khi accordion mở
- **Thêm** `.admin-res-card-body`: vùng chi tiết mở rộng, nền trắng, animation `cardBodyOpen`

---

## [2026-06-06] — Xóa bộ lọc `date` khỏi `GET /reservations/my`

### Nguyên nhân
PostgreSQL không xác định được kiểu dữ liệu của parameter `null` trong câu JPQL:
```sql
AND (:startOfDay IS NULL OR r.startTime >= :startOfDay)
```
Khi không truyền `date`, cả hai param đều `null` → `500 Internal Server Error: could not determine data type of parameter $2`.

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/repositories/ReservationRepository.java`
- **Xóa** params `startOfDay`, `endOfDay` khỏi `findByUserNamePaged()`
- **Đơn giản hóa** JPQL: `SELECT r FROM ReservationEntity r WHERE r.user.userName = :userName` — thứ tự do `Pageable.sort` quyết định

#### `restaurant/src/main/java/com/project/restaurant/services/ReservationService.java`
- **Xóa** param `LocalDate date` khỏi signature `getMyReservationsPaged()`
- **Thêm lại** import `java.time.LocalDate` (vẫn cần cho `getByTableNameAndDate`)

#### `restaurant/src/main/java/com/project/restaurant/services/impl/ReservationServiceImpl.java`
- **Xóa** logic tính `startOfDay` / `endOfDay` từ `date`
- **Cập nhật** call: `findByUserNamePaged(userName, PageRequest.of(page, size, sort))`

#### `restaurant/src/main/java/com/project/restaurant/controller/ReservationController.java`
- **Xóa** `@RequestParam(required = false) String date`
- **Xóa** dòng `LocalDate localDate = ...`
- **Cập nhật** call: `getMyReservationsPaged(page, size, sort)`

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Xóa** param `date` khỏi `reservations.getMyReservations()`
- **Xóa** logic `if (date) url += &date=...`
- Signature mới: `getMyReservations(page = 0, size = 10, sort = 'desc')`

#### `test_anti/src/pages/ProfilePage.jsx`
- **Cập nhật** call trong `useEffect` tab history: bỏ argument `''` (date rỗng)

---

## [2026-06-05 #7] — Trang AllReviews chuyển thành đánh giá quán + fix timezone nút chuyển ngày Admin

### Frontend (`test_anti/`)

#### `test_anti/src/pages/AllReviews.jsx`
- **Refactor** toàn bộ thành trang đánh giá quán (không còn gắn với món ăn cụ thể)
- **Xóa** props `item`, `onBackToDetail`, nút "Helpful" (không phù hợp với review quán)
- **Cập nhật** `mapReview()`: đọc đúng field từ BE — `r.userDto` (thay vì `r.user`), `r.reviewId`, `r.rating`, `r.comment`, `r.title`
- **Breadcrumb** đổi thành: Trang chủ › Đánh giá
- **Việt hóa** toàn bộ: "ĐÁNH GIÁ TRUNG BÌNH", "Dựa trên X đánh giá", "Xem thêm đánh giá", "Sắp xếp", "Lọc", v.v.
- **Thêm** prop `loading` — hiển thị trạng thái tải khi fetch
- **Sort options** đổi thành: Mới nhất / Điểm cao nhất / Điểm thấp nhất

#### `test_anti/src/App.jsx`
- **Refactor** `ReviewsPageRoute`: bỏ fetch product reviews (`api.reviews.getByProduct`) → fetch `api.reviews.getAll()` (review quán)
- **Đổi route** từ `/menu/:itemId/reviews` → `/reviews` (standalone page)
- **Truyền** `reviews`, `loading`, `onBack={() => navigate('/')}` vào `<AllReviews>`

#### `test_anti/src/pages/HomePage.jsx`
- **Thêm** nút **"Xem tất cả đánh giá →"** trong section Guest Reviews, nằm dưới tiêu đề
- **Style** `color: '#fff', borderColor: '#fff'` để tương phản với nền xanh tối của section

#### `test_anti/src/components/AdminTableDetailModal.jsx`
- **Fix timezone bug** — nút `‹ ›` chuyển ngày trên sơ đồ bàn Admin trả về ngày sai ở UTC+7
- **Thêm** helper `localDateStr(d)` — format ngày theo giờ địa phương (y hệt `TableBookingModal.jsx`)
- **Sửa** `todayStr()`: `new Date().toISOString().split('T')[0]` → `localDateStr(new Date())`
- **Sửa** `dateOf(dateStr)`: `new Date(dateStr).toISOString()...` → `localDateStr(new Date(dateStr))`
- **Sửa** `navigateDate(delta)`: `d.toISOString().split('T')[0]` → `localDateStr(d)`
- **Nguyên nhân gốc:** `toISOString()` trả về UTC — ở UTC+7, nửa đêm local = 17:00 ngày hôm trước theo UTC → chuyển ngày +1 thực ra cho ra cùng ngày hoặc lùi 1 ngày

---

## [2026-06-05 #5] — Xóa unit controller tests

### Testing (`restaurant/src/test/`)

#### Xóa `restaurant/src/test/java/com/project/restaurant/unit/controller/`
- **Xóa** toàn bộ thư mục `unit/controller/` gồm 10 file:
  `CategoryControllerTest`, `UserControllerTest`, `IngredientControllerTest`,
  `ProductControllerTest`, `OrderControllerTest`, `ReservationControllerTest`,
  `ReviewControllerTest`, `TableControllerTest`, `TableTypeControllerTest`,
  `TransactionControllerTest`
- **Lý do:** Controller layer đã được phủ bởi integration tests (`integration/controller/`), giữ unit controller test song song gây trùng lặp và tăng chi phí bảo trì mỗi khi thay đổi DTO hay endpoint
- **Sau khi xóa:** Thư mục `unit/` chỉ còn `service/` — giữ đúng phạm vi unit test là business logic thuần

---

## [2026-06-05 #4] — Thêm unit tests cho 5 service còn thiếu (57 tests) + 112 tests service layer

### Testing (`restaurant/src/test/`)

#### Đợt 2 — Files tạo mới trong session này (57 tests)

**`ProductServiceImplTest.java`** — 21 tests
- Mocks: `ProductRepository`, `CategoryService`, `IngredientService`, `ProductIngredientRepository`
- Phủ: `findAll`, `findAll` rỗng, `saveProductWithIngredients` (thành công / ingredient không tồn tại / danh sách null → `PRODUCT_INGREDIENTS_NOT_BLANK`), `fullUpdate` (tồn tại / không tồn tại), `findOne`/`findById` (found / not found), `isExists` (true/false), `partialUpdate` (cập nhật name+price / category null → exception / product not found), `delete` (thành công / not found), `findByCategory` (thành công / category not found), `findByCategoryPaged` (category not found)

**`TableServiceImplTest.java`** — 7 tests
- Mocks: `TableRepository`
- Phủ: `getAll`, `getAll` rỗng, `getOne` (found / not found), `partialUpdate` (cập nhật status / cập nhật maxSlot / not found)

**`TableTypeServiceImplTest.java`** — 8 tests
- Mocks: `TableTypeRepository`
- Phủ: `findAll`, `findAll` rỗng, `findOne` (found / not found), `partialUpdate` (cập nhật fee / fee âm → `TABLE_PRICE_INVALID` / not found / null fee giữ nguyên giá trị cũ)

**`OrderItemServiceImplTest.java`** — 11 tests
- Mocks: `OrderItemRepository`, `OrderRepository`, `IngredientRepository`, `TransactionRepository`, `ProductService`
- Phủ: thành công (verify deduct ingredient + save), giá lấy từ DB không từ client, order not found, order status PAID/CANCELLED → `INVALID_ORDER_STATUS_TRANSITION`, quantity null → `QUANTITY_INVALID`, quantity = 0 → `QUANTITY_INVALID`, product not found, nguyên liệu không đủ → `OUT_OF_INGREDIENT_INVALID`, product không có công thức → `PRODUCT_INGREDIENTS_NOT_BLANK`, sync transaction PENDING khi thêm món

**`AuthenticationServiceImplTest.java`** — 10 tests
- Mocks: `UserRepository`, `InvalidedTokenRepository`, `RestTemplate`
- Inject `SIGNER_KEY` qua `ReflectionTestUtils.setField()` (bypass `@Value`)
- JWT test: tự tạo JWT thật bằng Nimbus JOSE+JWT (cùng key với service) thay vì mock
- Phủ: `authenticate` (thành công / user not found / sai mật khẩu), `introspect` (valid / expired / blacklisted / malformed), `logout` (thành công / expired token → exception / đã blacklist → exception)
- **Bỏ qua:** Google Login flow (không test external HTTP call)

#### Đợt 1 — Files tạo trong session trước (112 tests)

**`CategoryServiceImplTest.java`** — 17 tests | **`IngredientServiceImplTest.java`** — 15 tests | **`UserServiceImplTest.java`** — 18 tests | **`ReviewServiceImplTest.java`** — 17 tests | **`ReservationServiceImplTest.java`** — 24 tests | **`OrderServiceImplTest.java`** — 21 tests

Chi tiết từng test xem file `TEST_ANALYSIS.md`

#### Kết quả tổng hợp

```
Tests run: 169, Failures: 0, Errors: 0, Skipped: 0
BUILD SUCCESS — 5.191 s
```

| Service | Tests |
|---|---|
| CategoryServiceImpl | 17 |
| IngredientServiceImpl | 15 |
| UserServiceImpl | 18 |
| ReviewServiceImpl | 17 |
| ReservationServiceImpl | 24 |
| OrderServiceImpl | 21 |
| ProductServiceImpl | 21 |
| TableServiceImpl | 7 |
| TableTypeServiceImpl | 8 |
| OrderItemServiceImpl | 11 |
| AuthenticationServiceImpl | 10 |
| **Tổng** | **169** |

#### Pattern kỹ thuật chung

```java
@ExtendWith(MockitoExtension.class)
// Dùng LENIENT khi @BeforeEach setup SecurityContext hoặc stub dùng chung
@MockitoSettings(strictness = Strictness.LENIENT)

// Inject @Value qua reflection (không cần Spring context)
ReflectionTestUtils.setField(service, "FIELD_NAME", value);

// Tạo JWT thật cho test Auth (không mock Nimbus)
JWSObject jws = new JWSObject(header, new Payload(claims.toJSONObject()));
jws.sign(new MACSigner(SIGNER_KEY.getBytes()));
```

---

## [2026-06-05 #3] — Fix 3 bug FoodCard OUT_OF_STOCK

### Frontend (`test_anti/`)

#### `test_anti/src/components/FoodCard.jsx`
- **Fix** class CSS không hợp lệ: `badge-${item.badge.toLowerCase()}` tạo ra `badge-hết hàng` (có dấu cách + ký tự tiếng Việt → CSS selector không match) → đổi thành `badge-out-of-stock` cố định khi `item.status === 'OUT_OF_STOCK'`, giữ `badge-other` cho các badge còn lại
- **Fix** `food-card-overlay` (chứa nút Detail / Add to Cart / qty `+/-`) vẫn hiện khi hover dù card đang hết hàng → bọc toàn bộ overlay trong `{!isOutOfStock && ...}`, khi hết hàng chỉ còn `fc-sold-out-overlay` hiển thị
- **Fix** nút qty `+/-` (`showQty`) vẫn click được khi hết hàng → tự động bị ẩn theo overlay ở fix trên; đồng thời bỏ `disabled={isOutOfStock}` thừa trên nút Add to Cart (đã được ẩn cùng overlay)

#### `test_anti/src/components/FoodCard.css`
- **Thêm** `.badge-out-of-stock` — nền đỏ nhạt (`#fee2e2`), chữ đỏ đậm (`#b91c1c`), đồng bộ với màu overlay "Hết hàng"

---

## [2026-06-05 #2] — Tự động OUT_OF_STOCK, overlay hết hàng trên FoodCard, Toast notification lỗi

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/repositories/ProductRepository.java`
- **Thêm** import `Collection`, `@Query`, `@Param`
- **Thêm** query `findByIngredientIds(Collection<UUID> ingredientIds)` — JPQL tìm tất cả `ProductEntity` có dùng ít nhất một trong các nguyên liệu vừa thay đổi số lượng; dùng `DISTINCT` để tránh trùng lặp

#### `restaurant/src/main/java/com/project/restaurant/services/impl/OrderServiceImpl.java`
- **Thêm** method private `updateProductStatuses(Map<UUID, IngredientEntity> updatedIngredients)`:
  - Tìm tất cả product bị ảnh hưởng qua `productRepository.findByIngredientIds()`
  - Với mỗi product: kiểm tra tất cả nguyên liệu trong công thức có đủ cho **1 suất** không (ưu tiên giá trị đã cập nhật trong memory để tránh đọc DB cũ)
  - Đổi status → `OUT_OF_STOCK` nếu thiếu, `AVAILABLE` nếu đủ; chỉ `saveAll` những product thực sự thay đổi
- **Gọi** `updateProductStatuses()` sau `ingredientRepository.saveAll()` tại `createOrder()` — tự động đánh dấu món hết hàng khi kho cạn
- **Gọi** `updateProductStatuses()` sau `ingredientRepository.saveAll()` tại `returnIngredients()` — tự động mở bán lại khi order bị cancel và nguyên liệu được hoàn về kho

### Frontend (`test_anti/`)

#### `test_anti/src/components/FoodCard.jsx`
- **Thêm** biến `isOutOfStock = item.status === 'OUT_OF_STOCK'`
- **Thêm** class `fc-out-of-stock` vào card khi hết hàng — mờ đi, vô hiệu hóa click
- **Thêm** overlay "Hết hàng" (badge đỏ đè lên ảnh) khi `isOutOfStock`
- **Thêm** `disabled={isOutOfStock}` vào nút "Add to Cart"

#### `test_anti/src/components/FoodCard.css`
- **Thêm** `.food-card.fc-out-of-stock` — `opacity: 0.65`, `cursor: default`, tắt hover lift
- **Thêm** `.fc-sold-out-overlay` — overlay tối phủ toàn bộ ảnh (`position: absolute; inset: 0`)
- **Thêm** `.fc-sold-out-label` — badge đỏ "HẾT HÀNG" bo tròn ở giữa overlay

#### `test_anti/src/components/Toast.jsx` *(file mới)*
- Component `Toast` dùng chung: nhận `message`, `type` (`error`/`success`/`warning`), `duration`, `onClose`
- Tự động đóng sau `duration` ms (mặc định 3500ms) qua `setTimeout`
- Map lỗi tiếng Anh từ backend → tiếng Việt thân thiện (ví dụ: `"Ingredients are not enough..."` → `"Nguyên liệu không đủ, một số món đã hết hàng."`)
- Hook `useToast()` — trả về `{ showToast, toastEl }` để tích hợp vào bất kỳ component nào

#### `test_anti/src/components/Toast.css` *(file mới)*
- Toast cố định góc dưới giữa màn hình (`position: fixed; bottom: 28px; left: 50%; transform: translateX(-50%)`)
- Animation slide-up khi xuất hiện
- 3 màu theo type: đỏ (`error`), xanh lá (`success`), vàng (`warning`)

#### `test_anti/src/App.jsx`
- **Thêm** import `useToast` từ `Toast.jsx`
- **Sửa** `useCart()` nhận `{ showToast }` làm tham số
- **Thay** toàn bộ `alert()` trong `placeOrder()` bằng `showToast` (lỗi → `error`, thành công → `success`, chưa chọn bàn → `warning`)
- **Gắn** `{toastEl}` vào render root của App

#### `test_anti/src/pages/TestTablePage.jsx`
- **Thêm** import và khởi tạo `useToast()`
- **Thay** tất cả `setOrderError(err.message)` trong các catch block bằng `showToast(err.message)` — các trường hợp: thêm món, tạo đơn, đổi trạng thái, khởi tạo MoMo
- **Thay** hardcode message `'Don hien tai...'` bằng tiếng Việt đúng chính tả
- **Xóa** inline `<p className="tt-error">` trong payment section (đã thay bằng toast)
- **Gắn** `{toastEl}` ở đầu render component

### Ghi chú kỹ thuật
- `updateProductStatuses` chỉ gọi `productRepository.saveAll()` khi có product thực sự thay đổi status → tránh write không cần thiết
- Toast map lỗi phía client — backend vẫn trả tiếng Anh, frontend dịch để UX thân thiện hơn; thêm mapping mới vào `ERROR_MAP` trong `Toast.jsx` khi cần

---

## [2026-06-05] — Hiển thị chiết khấu bàn, Việt hóa modal đặt bàn, breakdown tổng tiền order

### Frontend (`test_anti/`)

#### `test_anti/src/pages/ReservationPage.jsx`
- **Thêm** field `additionalFee: t.tableType?.additionalFee ?? 0` vào `mapTable()` — truyền hệ số phụ phí của loại bàn xuống `TableBookingModal`

#### `test_anti/src/components/TableBookingModal.jsx`
- **Thêm** hiển thị chiết khấu/phụ phí bàn bên dưới "Phí đặt bàn":
  - Giá trị lưu trong DB là hệ số nhân (`1.0` = mặc định, `1.1` = +10%, `0.9` = −10%)
  - Công thức: `pct = Math.round((additionalFee - 1) × 100)`
  - Ẩn hoàn toàn khi `pct === 0`; hiện "Phụ phí bàn +X%" hoặc "Chiết khấu bàn −X%" khi khác 0
- **Việt hóa** toàn bộ label tiếng Anh:

| Trước | Sau |
|---|---|
| Table {id} | Bàn {id} |
| Now | Hiện tại |
| Booking Summary | Thông tin đặt bàn |
| SELECTED TABLE | BÀN ĐÃ CHỌN |
| START TIME | GIỜ BẮT ĐẦU |
| DURATION | THỜI LƯỢNG |
| NUMBER OF GUESTS | SỐ LƯỢNG KHÁCH |
| 1 Person / People | {n} người |
| CUSTOMER INFO | THÔNG TIN KHÁCH HÀNG |
| Full Name | Họ và tên |
| Phone Number | Số điện thoại |
| Booking Fee / Free | Phí đặt bàn / Miễn phí |
| Confirm Reservation | Xác nhận đặt bàn |
| By confirming… | Bằng cách xác nhận… |

#### `test_anti/src/components/TableBookingModal.css`
- **Thêm** `.tbm-fee-discount` (màu xanh) và `.tbm-fee-surcharge` (màu cam) cho dòng phụ phí/chiết khấu

#### `test_anti/src/pages/TestTablePage.jsx`
- **Thêm** breakdown tổng tiền trong card "Món đã đặt":
  - **Tạm tính** — tổng `item.priceInPurchase × quantity` trước phụ phí
  - **Phụ phí bàn (+X%)** / **Chiết khấu bàn (−X%)** — số tiền chênh lệch, tính từ `order.totalPrice − confirmedTotal`; ẩn khi không có chênh lệch
  - **Tổng cộng** — `order.totalPrice` (giá trị do backend tính, đã nhân hệ số bàn)

#### `test_anti/src/pages/TestTablePage.css`
- **Thêm** `.tt-item-subtotal` — dòng tạm tính (xám nhạt, nhỏ hơn tổng cộng)
- **Thêm** `.tt-item-fee` — dòng phụ phí/chiết khấu
- **Thêm** `.tt-fee-surcharge` (cam) và `.tt-fee-discount` (xanh)

### Ghi chú kỹ thuật
- `additionalFee` trong `TableTypeEntity` lưu dưới dạng hệ số nhân, không phải phần trăm (`1.0` = STANDARD, `1.1` = SPECIAL +10%, `1.2` = VIP +20%)
- Backend tính: `totalPrice = Σ(price × qty) × tableFee` — frontend chỉ hiển thị, không tính lại
- Phần trăm hiển thị trên frontend được suy ngược từ: `(order.totalPrice / confirmedTotal − 1) × 100`

---

## [2026-06-02 #3] — Dọn dẹp UI lịch sử đặt bàn (ProfilePage)

### Frontend (`test_anti/`)

#### `test_anti/src/pages/ProfilePage.jsx`
- **Xóa** bộ lọc theo ngày khỏi tab Lịch sử đặt bàn: label "Lọc ngày", input date, nút xóa lọc (✕), state `filterDate`
- **Xóa** nút **"Đặt lại"** khỏi mỗi thẻ reservation (chưa có chức năng thực tế)
- **Fix** hiển thị lịch sử rỗng: xử lý cả hai trường hợp BE trả `Page<ReservationDto>` (`.content`) lẫn plain `List<ReservationDto>` — trước đây khi BE trả array thì `pageData?.content` là `undefined` → danh sách luôn rỗng
- **Fix** sort không hoạt động: bổ sung client-side sort theo `startTime` sau khi nhận data — Spring Data JPA với `@Query` JPQL không áp dụng `Sort` từ `Pageable` một cách nhất quán
- **Fix** `RecentReservationsPreview`: cùng cách xử lý Page/array như trên

---

## [2026-06-02 #2] — Phân trang + lọc ngày + sắp xếp lịch sử đặt bàn (ProfilePage)

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/repositories/ReservationRepository.java`
- **Đổi** `CrudRepository` → `JpaRepository` để hỗ trợ `Pageable` native
- **Thêm** query `findByUserNamePaged(userName, startOfDay, endOfDay, Pageable)` — JPQL với điều kiện ngày optional (null = không lọc), không có `ORDER BY` cứng để Pageable tự xử lý thứ tự

#### `restaurant/src/main/java/com/project/restaurant/services/ReservationService.java`
- **Thêm** `getMyReservationsPaged(int page, int size, LocalDate date, String sortDir)` vào interface

#### `restaurant/src/main/java/com/project/restaurant/services/impl/ReservationServiceImpl.java`
- **Thêm** `getMyReservationsPaged()`: convert `LocalDate → LocalDateTime` range, build `Sort.by(ASC/DESC, "startTime")` từ `sortDir`, tạo `PageRequest` và delegate xuống repository

#### `restaurant/src/main/java/com/project/restaurant/controller/ReservationController.java`
- **Cập nhật** `GET /reservations/my`: nhận thêm `page` (default 0), `size` (default 10), `date` (optional, "YYYY-MM-DD"), `sort` (default "desc")
- **Đổi** return type từ `List<ReservationDto>` sang `Page<ReservationDto>` — FE nhận được `totalPages`, `totalElements`, `content`

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Cập nhật** `reservations.getMyReservations(page, size, date, sort)` — backward-compatible, default `page=0, size=10, date='', sort='desc'`
- **Cập nhật** `orders.getByReservation(reservationId)` — thêm method mới gọi `GET /orders/reservation/{id}`

#### `test_anti/src/pages/ProfilePage.jsx`
- **Xóa** logic heuristic `orderMap` (ghép order với reservation qua `tableId`) — thay bằng `api.orders.getByReservation()` on-demand khi mở modal chi tiết
- **Xóa** `api.orders.getMy()` khỏi useEffect tab History — không còn cần fetch tất cả order lên trước
- **Xóa** state `orders` và `useMemo` import không còn dùng
- **Thêm** state `currentPage` (0-indexed), `totalPages`, `filterDate`, `sortDir`
- **Thêm** filter bar: date input + nút Xóa lọc + nút toggle `↓ Mới nhất` / `↑ Cũ nhất`
- **Thêm** pagination controls: nút Trước / Sau + chỉ số trang (chỉ hiện khi `totalPages > 1`)
- **Thêm** reset `currentPage = 0` khi `filterDate` hoặc `sortDir` thay đổi
- **Cập nhật** nút "Chi tiết": gọi `handleOpenDetail(res)` → fetch `api.orders.getByReservation(res.reservationId)` thay vì lấy từ map local

#### `test_anti/src/pages/ProfilePage.css`
- **Thêm** `.prof-history-header` — flex row căn chỉnh title và filter bar
- **Thêm** `.prof-filter-bar`, `.prof-filter-label`, `.prof-filter-input`, `.prof-filter-clear` — UI lọc theo ngày
- **Thêm** `.prof-sort-btn` — nút toggle thứ tự sắp xếp
- **Thêm** `.prof-pagination`, `.prof-page-btn`, `.prof-page-info` — điều hướng trang

### Ghi chú
- Endpoint `GET /reservations/my` vẫn backward-compatible: không truyền param → mặc định trang 0, 10 item, không lọc, mới nhất trước
- Modal chi tiết chỉ hiện order có `reservation_id` được set — order tạo trước khi thêm FK sẽ không hiện (expected behavior)

---

## [2026-06-02] — Thêm FK reservation_id vào OrderEntity + fix Bug B3 + endpoint getOrdersByReservation

### Backend (`restaurant/`)

#### `restaurant/src/main/java/com/project/restaurant/repositories/ReservationRepository.java`
- **Thêm** query `findByTableIdsAndStatus(List<UUID> tableIds, ReservationStatus status)` dùng JPQL trực tiếp, tránh traverse lazy collection khi tìm reservation ARRIVED để cập nhật COMPLETED

#### `restaurant/src/main/java/com/project/restaurant/domain/entities/OrderEntity.java`
- **Thêm** field `@ManyToOne(fetch = LAZY) ReservationEntity reservation` với `@JoinColumn(name = "reservation_id")` — nullable FK, `null` với walk-in order
- **Thêm** `@JsonIgnore` để DTO chỉ expose `reservationId`, tránh serialize toàn bộ entity con

#### `restaurant/src/main/java/com/project/restaurant/domain/dto/OrderDto.java`
- **Thêm** field `UUID reservationId` — `null` với walk-in order; FE dùng để biết order thuộc reservation nào

#### `restaurant/src/main/java/com/project/restaurant/mapper/OrderMapper.java`
- **Thêm** `@Mapping(source = "reservation.reservationId", target = "reservationId")` trên `mapTo()` — Entity → DTO
- **Thêm** `@Mapping(source = "reservationId", target = "reservation.reservationId")` trên `mapFrom()` — DTO → Entity tạo proxy shell, service fetch entity đầy đủ từ DB

#### `restaurant/src/main/java/com/project/restaurant/repositories/OrderRepository.java`
- **Thêm** `findByReservation_ReservationId(UUID reservationId)` — lấy tất cả order của một reservation
- **Thêm** `findByReservation_ReservationIdAndOrderStatusNotIn(UUID reservationId, List<OrderStatus> terminalStatuses)` — lấy order đang active của reservation

#### `restaurant/src/main/java/com/project/restaurant/services/OrderService.java`
- **Thêm** method `getOrdersByReservation(UUID reservationId)` vào interface

#### `restaurant/src/main/java/com/project/restaurant/services/impl/OrderServiceImpl.java`
- **Thêm** reservation linking trong `createOrder()`: nếu FE truyền `reservationId`, fetch `ReservationEntity` đầy đủ từ DB trước khi save — tránh dangling proxy reference khi JPA cascade
- **Rewrite** `updateReservationCOMPLETEIfPresent()`: đổi return type `boolean → void`; dùng `reservationRepository.findByTableIdsAndStatus()` (JPQL) thay vì traverse `table.getReservationTableEntities()` (lazy-load không đảm bảo); explicit `userRepository.save()` cho `validToReserve`
- **Fix** `handlePaid()`: bỏ pattern `boolean check = ...; if (check) user.setValidToReserve(true)` — logic đã được đưa vào trong `updateReservationCOMPLETEIfPresent()`
- **Fix Bug B3** `handleCancelled()`: thêm `userRepository.findById().orElseThrow()` + `userRepository.save(user)` thay vì dùng `order.getUser().setValidToOrder(true)` qua dirty-check proxy (có thể không persist khi entity detached)
- **Thêm** `getOrdersByReservation(UUID reservationId)` implementation

#### `restaurant/src/main/java/com/project/restaurant/controller/OrderController.java`
- **Thêm** endpoint `GET /orders/reservation/{reservationId}` (ADMIN/CUSTOMER) — trả về danh sách `OrderDto` gắn với reservation; thay thế heuristic ghép qua tableId ở FE

### Frontend (`test_anti/`)

#### `test_anti/src/services/apiService.js`
- **Thêm** `orders.getByReservation(reservationId)` → `GET /orders/reservation/{reservationId}`

#### `test_anti/src/pages/TestTablePage.jsx`
- **Thêm** `reservationId: reservation.reservationId` vào payload `api.orders.create()` khi tạo order mới từ reservation — BE sẽ lưu FK vào `orders.reservation_id`

### Ghi chú
- `ddl-auto=update` tự thêm cột `reservation_id UUID NULLABLE` vào bảng `orders` khi restart — không cần migration thủ công
- Bug B3 đã fix; Bug B1, B2, B4, B5, B6 chưa fix (xem `IMPLEMENTATION_RESERVATION_ORDER.md` mục 9)

---

## [2026-06-01] — Gộp Main Hall và VIP Hall thành 1 sơ đồ bàn duy nhất

### Frontend (`test_anti/`)

#### `src/pages/ReservationPage.jsx`
- **Xóa** 2 tab "Main Hall" / "VIP Hall" và state `activeHall` — không còn chuyển tab
- **Xóa** hằng số `MAIN_HALL_ROWS`, `VIP_RIGHT_ROWS` — thay bằng `ALL_ROWS` duy nhất
- **Thêm** `ALL_ROWS` (5 hàng × 8 cột) chứa toàn bộ 20 bàn theo bố cục:
  - Hàng 1: N-01, N-02, N-03, N-04 (cột 2,4,6,8)
  - Hàng 2: N-05, N-06, N-07 (cột 3,5,7)
  - Hàng 3: N-08, N-09, S-01, S-02 (cột 2,4,6,8) — S-02 dịch lên từ hàng 4
  - Hàng 4: S-03, S-04, S-05 (cột 3,5,7) — S-05 dịch lên từ hàng 5, thứ tự S-03→S-05
  - Hàng 5: V-05, V-06 căn giữa (cột 4,5) — mỗi bàn vẫn là bordered cell riêng
- **Thêm** layout `.combined-wrapper` (flex row): cột VIP bordered bên trái + `.combined-main` bên phải
- **Xóa** label "VIP Room" trên cột trái

#### `src/pages/ReservationPage.css`
- **Sửa** `.floor-map`: `overflow: hidden` → `overflow-x: auto` — tránh cắt xén nội dung trên màn hình nhỏ
- **Thêm** `.combined-wrapper`: flex row, padding 32px 28px, overflow-x auto, align-items flex-start
- **Thêm** `.combined-main`: flex column, gap 16px, padding-left 24px
- **Thêm** responsive cho `.combined-wrapper` và `.combined-main` tại breakpoint 900px / 768px / 480px

---

## [2026-05-31 #3] — Ẩn Add to Cart trên menu thường, fix trạng thái bàn, fix timezone TableBookingModal

### Frontend (`test_anti/`)

#### `src/pages/ReservationPage.jsx`
- **Sửa** `mapTable()`: `OCCUPIED` và `RESERVED` từ backend → map thành `'available'` (trước đây map thành `'occupied'`/`'reserved'` riêng)
  - Lý do: bàn đang có người hay đã đặt trước vẫn cho phép xem lịch và đặt qua modal — conflict được xử lý bởi timeline
- **Sửa** `TableSeat`: bỏ logic màu riêng cho `'occupied'`/`'reserved'`; chỉ `'unavailable'` mới hiển thị màu xám disabled
- **Sửa** label bàn: `'available'` → "Available", `'unavailable'` → "Chưa có sẵn" (thay vì capitalize tên status cũ)

#### `src/components/FoodCard.jsx`
- **Thêm** prop `showQty` (default `false`) — bộ chỉnh số lượng `[−] qty [+]` chỉ render khi prop được truyền `true`
- **Thêm** prop `showAddToCart` (default `false`) — nút "Add to Cart" chỉ render khi prop được truyền `true`
- **Kết quả:** menu thường (`/menu`) không hiện qty row lẫn nút Add to Cart; TestTablePage bật cả hai

#### `src/components/FoodDetail.jsx`
- **Xóa** toàn bộ khối quantity selector + nút "Add to Cart" khỏi trang chi tiết món

#### `src/components/FoodDetail.css`
- **Sửa** `.detail-main-card`: `align-items: flex-start` → `stretch` — cột ảnh và cột info cùng chiều cao
- **Sửa** `.detail-info`: thêm `justify-content: space-between` — nội dung trải đều theo chiều dọc
- **Sửa** `.detail-description`: thêm `flex: 1` — phần mô tả giãn lấp chỗ trống sau khi xóa Add to Cart

#### `src/components/TableBookingModal.jsx`
- **Fix bug timezone** nút `‹ ›` chuyển ngày: `toISOString()` trả về UTC khiến ở timezone UTC+7, `navigateDay()` tính ra cùng ngày hoặc lùi 1 ngày
- **Thêm** helper `localDateStr(d)` — format ngày theo local time (`getFullYear/getMonth/getDate`)
- **Sửa** `todayStr()`, `maxDateStr()`, `navigateDay()`: dùng `localDateStr()` thay vì `.toISOString().split('T')[0]`

#### `src/pages/TestTablePage.jsx`
- **Thêm** `showQty` và `showAddToCart` vào `<FoodCard>` — bật lại qty row + nút Add to Cart trong context đặt món tại bàn

---

## [2026-05-31 #2] — Bộ chỉnh số lượng trong FoodCard, dọn dẹp TestTablePage

### Frontend (`test_anti/`)

#### `src/components/FoodCard.jsx`
- **Thêm** bộ chỉnh số lượng `[−] [qty] [+]` trong overlay:
  - **Desktop:** hiện khi hover (CSS `:hover` như cũ)
  - **Mobile:** chạm vào card → overlay hiện (`fc-mobile-active` class); chạm ra ngoài → tự đóng
  - Sau khi nhấn "Add to Cart" → thêm đúng số lượng đã chọn, reset về 1, đóng overlay mobile
- **Sửa** `handleAdd`: gọi `onAddToCart(item, qty)` thay vì `onAddToCart(item)`
- **Thêm** state `qty`, `mobileActive`; ref `cardRef`; effect đóng overlay khi chạm ngoài
- **Thêm** `isTouchDevice()` check — chỉ toggle mobile overlay trên thiết bị cảm ứng

#### `src/components/FoodCard.css`
- **Thêm** `.fc-qty-row`: nền trắng `#fff`, width cố định `150px` khớp với nút "Add to Cart", border-radius 30px
- **Thêm** `.fc-qty-btn`: nút `−`/`+` màu tối, hover mờ nhẹ, kích thước 38px (44px trên mobile)
- **Thêm** `.fc-qty-num`: số lượng căn giữa, `flex: 1`
- **Thêm** `@media (hover: none)`: tắt CSS hover desktop, bật `.fc-mobile-active` thay thế; touch target lớn hơn

#### `src/App.jsx`
- **Sửa** `addToCart(item, qty = 1)`: nhận tham số `qty`, cộng đúng số lượng vào giỏ thay vì luôn +1

#### `src/pages/TestTablePage.jsx`
- **Sửa** `addToCart(item, qty = 1)`: tương tự App.jsx
- **Xóa** bảng **GIAO DỊCH** (transaction table) khỏi tab Thông tin bàn
- **Xóa** icon emoji khỏi các nút trong khu vực thanh toán:
  - Bỏ `💵` khỏi chip "Tiền mặt"
  - Bỏ `💜` khỏi chip "MoMo"
  - Bỏ `✓` khỏi nút "Thanh toán tiền mặt"
  - Bỏ `💜` khỏi nút "Tạo link MoMo"

---

## [2026-05-31] – Cải thiện UX đặt món và đặt bàn

### Frontend (`test_anti/`)

#### `src/components/FoodCard.jsx`
- **Sửa** nút "Detail": chỉ render khi prop `onViewDetail` được truyền vào (`{onViewDetail && (...)}`)
  - Trước đây nút luôn hiển thị dù không có handler
  - Trang `/menu` giữ nguyên hành vi (truyền `onViewDetail`) — chỉ ẩn trong các context không truyền prop

#### `src/pages/TestTablePage.jsx`
- **Xóa** prop `onViewDetail` khỏi `<FoodCard>` trong grid thực đơn → nút "Detail" không hiển thị trong lúc đặt món
- **Thêm** class `tt-no-detail` vào `menu-grid` container làm lớp bảo vệ CSS

#### `src/pages/TestTablePage.css`
- **Thêm** `.tt-no-detail .detail-btn { display: none !important }` — ẩn nút Detail bằng CSS trong context đặt món

#### `src/components/TableBookingModal.jsx`
- **Dời** date input từ phần "START TIME" lên khu vực header (cạnh nút điều hướng `‹ ›`)
- **Implement** nút `‹` và `›` để chuyển ngày −1/+1 ngày (trước đây là TODO)
- **Giới hạn** chọn ngày trong 7 ngày kể từ hôm nay (`min = today`, `max = today+7`)
- **Thêm** hàm `maxDateStr()` trả về today + 7 ngày
- **Disable** nút `‹` khi đang ở ngày hôm nay, disable `›` khi đang ở ngày cuối (today+7)
- **Bỏ** date input khỏi phần START TIME — chỉ còn dropdown chọn giờ

#### `src/components/TableBookingModal.css`
- **Thêm** `.tbm-nav-date-input` — style cho date input trong header (transparent, font khớp với label cũ)
- **Thêm** `.tbm-nav-btn:disabled` — nút xám khi không thể điều hướng
- **Sửa** `.tbm-nav-btn:hover` → `:hover:not(:disabled)` tránh hover effect trên nút disabled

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

---

## [2026-04-29] – Fix build, thêm calendar scroll & kết nối lịch bàn với API thật

### Backend

#### `restaurant/pom.xml`
- **Thêm** dependency `org.modelmapper:modelmapper:3.2.0`
  - Nguyên nhân: tất cả class trong `mapper/Impl/` dùng `org.modelmapper.ModelMapper` nhưng dependency bị thiếu → toàn bộ build fail với lỗi `package org.modelmapper does not exist`

#### `restaurant/src/main/resources/application.properties`
- **Thêm** `spring.jackson.serialization.write-dates-as-timestamps=false`
  - Nguyên nhân: mặc định Jackson serialize `LocalDateTime` thành array `[2026,4,29,19,0]` khó parse ở frontend; cấu hình này buộc serialize thành ISO string `"2026-04-29T19:00:00"`

#### `restaurant/src/main/java/com/project/restaurant/repositories/ReservationRepository.java`
- **Thêm** JPQL query `findByTableNameAndDate`
  - Tìm reservation theo `tableName` và khoảng thời gian trong ngày (`startOfDay` → `endOfDay`), loại trừ các reservation đã CANCELLED

#### `restaurant/src/main/java/com/project/restaurant/services/ReservationService.java`
- **Thêm** method signature: `List<ReservationEntity> getByTableNameAndDate(String tableName, LocalDate date)`

#### `restaurant/src/main/java/com/project/restaurant/services/impl/ReservationServiceImpl.java`
- **Thêm** implement `getByTableNameAndDate`: truyền `date.atStartOfDay()` và `date.plusDays(1).atStartOfDay()` vào repository, loại trừ status CANCELLED
- **Thêm** `@PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")`
- **Thêm** import `java.time.LocalDate`

#### `restaurant/src/main/java/com/project/restaurant/controller/ReservationController.java`
- **Thêm** endpoint `GET /reservations/table?tableName={tableName}&date={YYYY-MM-DD}`
  - Quyền truy cập: `CUSTOMER` và `ADMIN` (user đã đăng nhập)
  - Trả về danh sách `ReservationDto` của bàn đó trong ngày được chọn
- **Thêm** import `java.time.LocalDate`

---

### Frontend

#### `test_anti/src/components/TableBookingModal.css`
- **Sửa** `.tbm-left`: thêm `min-height: 0`
  - Nguyên nhân: trong CSS Grid, cell mặc định có `min-height: auto` khiến nó tự mở rộng theo nội dung con; `height: 100%` của `.tbm-timeline-scroll` bên trong không bị giới hạn → scroll không hoạt động. `min-height: 0` chặn grid cell lại theo chiều cao thực của modal

#### `test_anti/src/services/apiService.js`
- **Thêm** `reservations.getByTableAndDate(tableName, date)` → `GET /reservations/table?tableName=...&date=...`

#### `test_anti/src/components/TableBookingModal.jsx`
- **Thêm** import `api from '../services/apiService'`
- **Xoá** `MOCK_BOOKINGS` hardcoded
- **Thêm** helper `parseLocalDateTimeToHHmm(dt)`: parse chuỗi ISO `"2026-04-29T19:00:00"` → `"19:00"`
- **Thêm** state `bookings` thay thế mock
- **Thêm** `useEffect([table, date])`: fetch `api.reservations.getByTableAndDate("Table R-03", "2026-04-29")`, map kết quả thành `{ start, end, label }`, fallback về `[]` nếu lỗi hoặc chưa đăng nhập
- **Sửa** JSX timeline: thay `MOCK_BOOKINGS.map(...)` → `bookings.map(...)`

---

---

## [2026-04-29 #2] – Reservation page: lấy bàn từ DB, bố cục động theo ảnh

### Backend
_Không có thay đổi backend trong session này._

### Frontend

#### `test_anti/src/services/apiService.js`
- **Thêm** nhóm `tables`: `getAll()` → `GET /tables`
- **Cập nhật** export `api` để bao gồm `tables`

#### `test_anti/src/pages/ReservationPage.jsx` _(viết lại hoàn toàn)_
- **Xoá** toàn bộ dữ liệu bàn hardcoded (`halls`, `LEGEND` tĩnh)
- **Thêm** `useEffect` fetch `api.tables.getAll()` khi mount, có loading spinner và error state
- **Thêm** `mapTable(t)`: map backend DTO → UI object (`tableId`, `id`, `name`, `seats`, `status`, `style`, `type`)
- **Thêm** `sortTables()`: STANDARD → VIP → SPECIAL, trong mỗi nhóm sort theo `tableName`
- **Thêm** `splitHalls()`: 13 bàn đầu → Right Hall; còn lại → Left Hall. Trong Left Hall: VIP style + maxSlot ≥ 8 → left column; còn lại → right grid
- **Cập nhật** `TableIcon`: hỗ trợ thêm status class `available-vip` (màu vàng cho bàn VIP available)
- **Thêm** `VipColumnCard`: wrapper bordered box cho VIP large column ở Left Hall
- **Cập nhật** `handleModalConfirm`: sau khi đặt thành công thì refetch danh sách bàn
- **Truyền** `currentUser` prop vào component

#### `test_anti/src/pages/ReservationPage.css`
- **Thêm** `.floor-loading`, `.floor-spinner`, `.floor-error`, `.floor-empty` — loading/error states
- **Thêm** `.floor-grid-wrap` — flex wrap grid thay thế row hardcoded
- **Thêm** `.left-hall-layout`, `.vip-column`, `.vip-card`, `.vip-card-selected` — layout 2 cột Left Hall
- **Thêm** `.table-available-vip` — màu vàng `#E09B1A` cho bàn VIP khả dụng
- **Thêm** `.table-reserved` — màu xám `#93a1b8` cho bàn đã reserved

#### `test_anti/src/App.jsx`
- **Sửa** `ReservationPageRoute`: truyền `currentUser` prop vào `<ReservationPage />`

---

---

## [2026-04-29 #3] – Kết nối chức năng đặt bàn với backend API

### Backend
_Không có thay đổi backend trong session này._

### Frontend

#### `test_anti/src/components/TableBookingModal.jsx`
- **Fix bug** `getByTableAndDate`: bỏ prefix `"Table "` trước `table.id` — `table.id` đã là tên thật từ DB (vd `"V-8-01"`)
- **Thêm** props `currentUser` để kiểm tra đăng nhập trước khi gọi API
- **Thêm** state `submitting` và `submitError`
- **Implement `handleConfirm`** (thay `// TODO`):
  - Kiểm tra `currentUser`, nếu chưa đăng nhập → hiện lỗi `"Vui lòng đăng nhập"`
  - Build payload `ReservationDto`: `reservedDate`, `startTime`, `endTime` dạng ISO `YYYY-MM-DDTHH:mm:ss`; `numberOfGuests`; `note` chứa Name + Phone; `reservationTables: [{ table: { tableId } }]`
  - Gọi `api.reservations.create(payload)` (async/await)
  - Thành công → gọi `onConfirm()` + chuyển sang bước `'success'`
  - Lỗi → hiển thị `submitError` inline trên form
- **Sửa** `handleClose`: reset `submitError` khi đóng modal
- **Sửa** nút submit: `disabled` khi `submitting`, đổi text thành `"Đang xử lý..."`

#### `test_anti/src/components/TableBookingModal.css`
- **Thêm** `.tbm-submit-error` — hộp lỗi đỏ nhạt hiển thị trên nút Confirm
- **Sửa** `.tbm-confirm-btn:hover` → thêm `:not(:disabled)`
- **Thêm** `.tbm-confirm-btn:disabled` — nút xám khi đang submitting

---

---

## [2026-04-29 #4] – Fix StackOverflowError do circular reference trong ReservationMapper

### Backend

#### `restaurant/src/main/java/com/project/restaurant/domain/dto/ReservationTableDto.java`
- **Xoá** field `private ReservationDto reservation`
- **Xoá** import thừa (`ReservationEntity`, `TableEntity`, `JsonBackReference`, `jakarta.persistence.*`)
- **Nguyên nhân:** `ReservationEntity` chứa `List<ReservationTableEntity>`, mỗi `ReservationTableEntity` lại có back-reference `reservation` → `ReservationEntity`. Khi ModelMapper map `ReservationEntity → ReservationDto`, nó map `reservationTables` → gọi map từng `ReservationTableEntity → ReservationTableDto` → map field `reservation` → `ReservationDto` → lại map `reservationTables` → vòng lặp vô tận → `StackOverflowError`
- **Fix:** `ReservationTableDto` chỉ cần chứa `reservationTableId` và `table` — back-reference về `ReservationDto` là thừa vì khi đã có `ReservationDto` thì đương nhiên biết `ReservationTable` đó thuộc reservation nào

### Frontend
_Không có thay đổi frontend trong session này._

---

*Cập nhật lần cuối: 2026-04-29*

---

## [2026-05-06] – Phân tích & kiểm tra luồng Transaction, Đặt Bàn và Tạo Order

### Phân tích – Bugs phát hiện qua code review

#### `restaurant/.../services/impl/OrderServiceImpl.java`

**Bug 1 – `handleCancelled()` không save user (CRITICAL)**
- **Vấn đề:** Khi hủy đơn hàng, `order.getUser().setValidToOrder(true)` được gọi trên proxy entity nhưng **không có `userRepository.save(user)`**. `validToOrder` vẫn là `false` trong DB sau khi cancel.
- **Hệ quả:** User bị lock vĩnh viễn, không tạo được đơn mới sau khi hủy.
- **So sánh:** `handlePaid()` fetch user riêng từ repository và gọi `userRepository.save(user)` đúng cách.

**Bug 2 – `@PreAuthorize("ADMIN")` chặn MoMo IPN callback (CRITICAL)**
- **Vấn đề:** `processMomoPaymentSuccess()` và `processMomoPaymentFailed()` (dòng 222 & 240) có annotation `@PreAuthorize("hasAnyRole('ADMIN')")`.
- **Hệ quả:** Endpoint `POST /payment/momo/ipn` là public (không JWT). Khi MoMo gọi IPN, Spring Security không tìm thấy ADMIN role trong security context → ném `AccessDeniedException` → toàn bộ flow thanh toán MoMo thất bại.
- **Fix cần thiết:** Xóa `@PreAuthorize` trên 2 method đó.

**Bug 3 – Mất trạng thái khi MoMo payment thất bại (MEDIUM)**
- **Vấn đề:** `processMomoPaymentFailed()` luôn set order về `PENDING` dù order có thể đang ở `PREPARE` trước khi initiate MoMo.
- **Hệ quả:** Mất trạng thái `PREPARE` sau khi thanh toán thất bại.

**Bug 4 – `handlePaid()` khai báo `public` thay vì `private` (MINOR)**

**Bug 5 – `TransactionController` thiếu kiểm tra quyền sở hữu order (MINOR)**
- CUSTOMER có thể xem transaction của bất kỳ order nào nếu biết `orderId`.

---

#### `restaurant/.../services/impl/ReservationServiceImpl.java`

**Bug 6 – Table status không bao giờ được set `RESERVED` (CRITICAL)**
- **Vấn đề:** `createReservation()`, `changeStatus(CONFIRMED)`, `changeStatus(ARRIVED)` đều không thay đổi `TableStatus`.
- **Hệ quả:** Bàn đã đặt trước vẫn hiển thị `AVAILABLE`. Walk-in order hoàn toàn có thể lấy bàn đó. `TableStatus.RESERVED` tồn tại trong enum nhưng không bao giờ được sử dụng trong reservation flow.

**Bug 7 – `handleCancelled()` không save user (MEDIUM)**
- **Vấn đề:** `reservationEntity.getUser().setValidToReserve(true)` đặt trên proxy entity, không có `userRepository.save()`.
- **Hệ quả:** Sau khi cancel reservation, `validToReserve` có thể không được persist → user không đặt bàn lại được.
- **Lưu ý:** Hoạt động được nếu JPA dirty checking flush kịp, nhưng không nhất quán với pattern của scanner (explicit save).

**Bug 8 – `freeTable()` không save user (MEDIUM)**
- **Vấn đề:** `reservationEntity.getUser().setValidToReserve(true)` bên trong `freeTable()` không được save.
- **Lưu ý:** Scanner bù đắp bằng cách save user riêng bên ngoài, nhưng nếu `freeTable()` được gọi từ context khác thì sẽ sai.

---

#### `restaurant/.../services/impl/OrderServiceImpl.java`

**Bug 9 – `createOrder()` không check `TableStatus.RESERVED` (HIGH)**
- **Vấn đề:** Chỉ kiểm tra `OCCUPIED`, bỏ qua `RESERVED`.
- **Hệ quả:** Ngay cả khi Bug 6 được fix (bàn đặt trước sẽ có status `RESERVED`), order vẫn vào được bàn đó.

---

#### `test_anti/src/App.jsx`

**Bug 10 – Cart `placeOrder()` dùng UUID bàn hardcode (CRITICAL)**
- **Vị trí:** Dòng 47 – `tableId: "c0f60c7a-4fe6-47ea-912a-643dd0aff7bb"`
- **Hệ quả:** Sẽ thất bại nếu DB không có bàn với UUID đó.

**Bug 11 – Cart `placeOrder()` thiếu `transactions` (paymentMethod) (LOW)**
- **Vấn đề:** Không có `transactions: [{ paymentMethod }]` trong payload. Backend fallback về CASH nhưng không explicit.

---

#### `test_anti/src/components/TableBookingModal.jsx`

**Bug 12 – Nút điều hướng ngày ‹ › chưa implement (MEDIUM)**
- **Vị trí:** Dòng 222–228 – body là `// TODO: navigate to previous/next day`

**Vấn đề thiết kế – Name & Phone lưu vào `note` field (LOW)**
- `note: \`Name: ${name} | Phone: ${phone}\`` – không có field riêng, không thể query theo khách hàng.

---

### Frontend – Thêm trang test `/test-order`

#### `test_anti/src/pages/TestOrderPage.jsx` _(file mới)_
- Trang test standalone 6 bước: Đăng nhập → Xem bàn N-01 → Chọn món → Tạo đơn → Quản lý đơn → Xem giao dịch.
- Tự động lưu JWT và chain các API call (load table, products, transactions).
- Hiển thị cảnh báo inline cho các bug đã biết (cancel không save, MoMo IPN bị chặn).
- Action buttons tự thay đổi theo `orderStatus` (PENDING/PREPARE/AWAITING_PAYMENT/PAID/CANCELLED).

#### `test_anti/src/pages/TestOrderPage.css` _(file mới)_
- Style độc lập cho trang test: step badges, status pills, product grid với qty control, transaction table.

#### `test_anti/src/App.jsx` _(chỉnh sửa)_
- **Thêm** `TestOrderRoute`: component menu (categories + product grid + cart) không có Navbar, dùng cho `/test-order`.
- **Thêm** route `/test-order` → `<TestOrderRoute>` với Navbar thu gọn (chỉ Logo + Menu link + User).
- **Thêm** import `TestOrderPage`.

#### `test_anti/src/components/Navbar.jsx` _(chỉnh sửa)_
- **Thêm** prop `links?: Array<{label, path, authOnly?}>` – khi truyền vào, override `navLinks` mặc định.
- Cho phép các route đặc biệt (ví dụ `/test-order`) hiển thị navbar thu gọn mà không ảnh hưởng navbar các trang khác.

#### `test_anti/src/services/apiService.js` _(chỉnh sửa)_

| Method thêm mới | Endpoint |
|---|---|
| `orders.changeStatus(id, status)` | `PATCH /orders/{id}/changeStatus` |
| `orders.getMy()` | `GET /orders/my` |
| `transactions.getByOrder(orderId)` | `GET /transactions/order/{orderId}` |
| `transactions.getMy()` | `GET /transactions/my` |
| `payment.momo.initiate(orderId)` | `POST /payment/momo/initiate` |

---

### Tài liệu

#### `RESERVATION_FLOW.md` _(file mới)_
- Minh họa đầy đủ luồng đặt bàn: Frontend → Backend → DB.
- State machine vòng đời reservation (PENDING → CONFIRMED → ARRIVED → COMPLETED / NO_SHOW / CANCELLED).
- Bảng side effects theo từng transition (validToReserve, TableStatus).
- Luồng Scanner tự động (NO_SHOW detection mỗi 15 phút).
- Điểm giao giữa reservation và order payment.
- Danh sách toàn bộ bugs trong luồng.

*Cập nhật lần cuối: 2026-05-08 #2*

---

## [2026-05-08 #2] – Xóa TestOrderPage, redesign TestTablePage theo luồng mới

### Thay đổi chính

#### Xóa `/test-order`

- **Xóa** `test_anti/src/pages/TestOrderPage.jsx` và `TestOrderPage.css`
- **Xóa** `TestOrderRoute` component và route `/test-order` khỏi `App.jsx`
- **Xóa** import `TestOrderPage` khỏi `App.jsx`

#### Redesign `TestTablePage.jsx` — Luồng mới

**Luồng cũ:** Chọn món → Xác nhận (tạo order + ARRIVED) → Thanh toán

**Luồng mới:**

```
Vào /test-table → đăng nhập
        │
        ▼ (tự động)
Fetch reservation CONFIRMED đang diễn ra của bàn N-01
        │
        ▼ (nếu tìm thấy → hiển thị product grid ngay)
User tự do chọn/bỏ món (cart local)
        │
        ▼ (nhấn "Thanh toán · {tổng tiền}")
[1] POST /orders  → tạo order với tất cả món đã chọn
[2] PATCH /reservations/{id}  → ARRIVED
        │
        ▼ (Step 4: quản lý đơn)
PENDING → PREPARE → PAID (CASH) | MoMo flow
        │
        ▼ (sau PAID)
handlePaid() → Reservation → COMPLETED
```

**Thay đổi UI/UX:**
- Product grid hiện ngay khi reservation được tìm thấy, không cần nhấn nút xác nhận riêng
- Nút "Thanh toán" nằm trong checkout footer của card chọn món, hiển thị tổng tiền theo thời gian thực
- Chỉ một hành động duy nhất kết thúc phase đặt món: nhấn "Thanh toán" → tạo order + ARRIVED đồng thời
- Step badges từ 6 còn 5 (bỏ step "Xác nhận đặt món")

#### `test_anti/src/App.jsx` _(chỉnh sửa)_
- Xóa import `TestOrderPage`, `TestOrderRoute` component, và route `/test-order`
- Giữ nguyên route `/test-table → <TestTablePage />`

#### `test_anti/src/pages/TestTablePage.css` _(viết lại)_
- Bổ sung class `.tt-checkout-footer`, `.tt-pay-methods`, `.tt-pay-opt`, `.tt-btn.checkout` cho checkout footer mới
- Thêm `.tt-cart-summary` (hiển thị tổng trong header card chọn món)
- Chuẩn hóa class names (bỏ prefix `tt-card-body` padding, thay bằng `.tt-checkout-footer` riêng cho footer)

---

## [2026-05-08] – Thêm trang test luồng đặt bàn end-to-end (`/test-table`)

### Tổng quan

Thêm trang dev tool mới tại route `/test-table` để test toàn bộ luồng: reservation đang diễn ra → đặt món → xác nhận khách đến (ARRIVED) → thanh toán → hoàn tất (COMPLETED). Khác với `/test-order` (tạo order trực tiếp), trang này bắt buộc phải có reservation CONFIRMED đang trong thời gian diễn ra trước khi tạo order.

### Luồng hoạt động

```
Vào /test-table
      │
      ▼ (tự động khi đăng nhập)
Fetch reservation CONFIRMED của N-01 đang diễn ra (startTime ≤ now ≤ endTime)
      │
      ▼
User chọn món + phương thức thanh toán
      │
      ▼ (nhấn "Xác nhận đặt món — Khách đã đến")
[1] POST /orders → tạo order gắn bàn N-01
[2] PATCH /reservations/{id} → status ARRIVED
      │
      ▼ (luồng order bình thường: PENDING → PREPARE → PAID)
Order PAID → backend handlePaid() → Reservation COMPLETED
```

---

### Frontend

#### `test_anti/src/pages/TestTablePage.jsx` _(file mới)_

Trang test standalone 6 bước:

| Bước | Nội dung |
|---|---|
| 1 | Đăng nhập (tự điền sẵn admin/admin) |
| 2 | Tự động tìm reservation CONFIRMED đang diễn ra của bàn N-01 |
| 3 | Chọn món ăn (product grid với qty control, ẩn khi đã có order) |
| 4 | Xác nhận đặt món: tạo order + đổi reservation → ARRIVED trong 1 thao tác |
| 5 | Quản lý đơn hàng: action buttons theo orderStatus + thanh trạng thái reservation |
| 6 | Lịch sử giao dịch |

**Điểm khác biệt so với `/test-order`:**
- Yêu cầu reservation CONFIRMED đang diễn ra (báo lỗi nếu không tìm được)
- Bước 4 gọi 2 API song song: `POST /orders` + `PATCH /reservations/{id}` → ARRIVED
- Sau khi order PAID, tự động refresh reservation để hiển thị trạng thái COMPLETED
- Thanh trạng thái reservation luôn hiển thị bên trong Step 5 để theo dõi

#### `test_anti/src/pages/TestTablePage.css` _(file mới)_
- Style độc lập (prefix `tt-`), màu xanh dương (`#1565c0`) thay vì xanh lá để phân biệt với TestOrderPage
- Badge thêm `.confirmed`, `.arrived`, `.completed`, `.noshow` cho đầy đủ reservation statuses

#### `test_anti/src/App.jsx` _(chỉnh sửa)_
- **Thêm** import `TestTablePage`
- **Thêm** route `/test-table` → `<TestTablePage />` (standalone, không cần cart hay Navbar wrapper)

#### `test_anti/src/services/apiService.js` _(chỉnh sửa)_
- **Thêm** `reservations.changeStatus(id, status)` → `PATCH /reservations/{id}` với `{ reservationStatus: status }`
  - Dùng chung cho ARRIVED, CANCELLED, COMPLETED
  - `reservations.cancel` giữ nguyên như shorthand cho CANCELLED

---

## [2026-04-29 #10] – Thêm modal chi tiết đặt bàn trong lịch sử

### Frontend

#### `test_anti/src/pages/ProfilePage.jsx`
- **Thêm** component `ReservationDetailModal`: modal hiển thị chi tiết một reservation
  - Tên bàn (lấy từ `reservationTables[0].table.tableName`)
  - Badge VIP / SPECIAL nếu `tableType.tableStyle` tương ứng
  - Số khách + ngày giờ đặt (`startTime`)
  - Danh sách món đã đặt (`res.orders`) — hiện "Không có món nào được đặt." nếu rỗng
- **Thêm** state `detailRes` vào `ProfilePage`
- **Wire** nút "Chi tiết" → `setDetailRes(res)` để mở modal

#### `test_anti/src/pages/ProfilePage.css`
- **Thêm** styles cho `.prof-detail-modal`, `.prof-detail-header`, `.prof-detail-body`
- **Thêm** `.prof-detail-table-name` (font lớn), `.prof-detail-badge-vip`, `.prof-detail-badge-special`
- **Thêm** `.prof-detail-table` (bảng món ăn), `.prof-detail-empty` (trạng thái rỗng)
- **Thêm** `.prof-detail-datetime` (màu xanh lá), `.prof-detail-close-btn` (pill button)

---

## [2026-04-29 #9] – Fix lỗi raw SQL lộ ra màn hình đăng ký

### Backend

#### `restaurant/.../exception/ErrorCode.java`
- **Thêm** `EMAIL_EXISTED(1018)` — email đã được đăng ký
- **Thêm** `PHONE_EXISTED(1019)` — số điện thoại đã được đăng ký

#### `restaurant/.../repositories/UserRepository.java`
- **Thêm** `existsByEmail(String email)` và `existsByPhone(String phone)`

#### `restaurant/.../services/impl/UserServiceImpl.java`
- **Thêm** check trùng email → throw `EMAIL_EXISTED` trước khi insert
- **Thêm** check trùng phone → throw `PHONE_EXISTED` trước khi insert
- **Nguyên nhân gốc:** Trước đây chỉ check `userName`, nếu email trùng thì PostgreSQL ném `DataIntegrityViolationException` với raw SQL message

#### `restaurant/.../exception/GlobalExceptionHandler.java`
- **Thêm** handler `DataIntegrityViolationException` (đặt trước `RuntimeException`) → trả về message thân thiện thay vì raw SQL
- **Lý do:** `DataIntegrityViolationException` kế thừa `RuntimeException`, nên handler cũ dùng `exception.getMessage()` khiến chuỗi SQL dài dòng lọt ra FE

### Frontend

#### `test_anti/src/components/LoginPanel.jsx`
- **Thêm** hàm `sanitizeError(msg)`: map các error message từ backend thành tiếng Việt thân thiện
  - Cắt bỏ message dài > 120 ký tự (raw SQL/stack trace)
  - Map: `User existed` → "Tên đăng nhập đã tồn tại"
  - Map: `Email already in use` → "Email này đã được đăng ký"
  - Map: `Phone number already` → "Số điện thoại đã được đăng ký"
  - Map: `duplicate key / unique constraint` → fallback chung
- **Sửa** cả 2 catch (login + register) dùng `sanitizeError(err.message)` thay vì hiển thị trực tiếp

---

## [2026-04-29 #8] – Fix chức năng hủy đặt bàn trong lịch sử

### Frontend

#### `test_anti/src/services/apiService.js`
- **Sửa** `reservations.cancel`: đổi từ `DELETE /reservations/{id}` → `PATCH /reservations/{id}` với body `{ reservationStatus: 'CANCELLED' }`
  - Backend chỉ có endpoint `PATCH /reservations/{id}` (changeStatus), không có DELETE

#### `test_anti/src/pages/ProfilePage.jsx`
- **Thêm** nút "Hủy bàn" cho trạng thái `PENDING` (trước chỉ có `CONFIRMED`) — đúng với backend cho phép hủy cả PENDING và CONFIRMED
- **Fix** field names sai (API trả về `reservationId`/`reservationStatus`, không phải `id`/`status`):
  - `res.id` → `res.reservationId`
  - `res.status` → `res.reservationStatus`
  - `res.tableNumber || res.tableId` → `res.reservationTables?.[0]?.table?.tableName`
  - `res.date || res.reservationDate` → `res.startTime`
- **Fix** `handleCancel`: cập nhật state dùng `reservationId` và `reservationStatus`
- **Extract** `formatDate()` và `formatTime()` ra module-level — dùng chung cho cả `ProfilePage` và `RecentReservationsPreview`
- **Fix** hiển thị ngày/giờ: parse ISO string `"2026-04-29T16:00:00"` thành `29/04/2026 16:00`

---

## [2026-04-29 #7] – Fix lỗi khởi động: `spring.jackson.serialization.write-dates-as-timestamps` không hợp lệ

### Backend

#### `restaurant/src/main/resources/application.properties`
- **Xóa** dòng `spring.jackson.serialization.write-dates-as-timestamps=false`
- **Nguyên nhân:** Spring Boot 4 dùng Jackson 3 (`tools.jackson`), trong đó `WRITE_DATES_AS_TIMESTAMPS` đã bị xóa khỏi `tools.jackson.databind.SerializationFeature`. Spring Boot cố bind property vào enum constant nhưng không tìm thấy → lỗi startup.
- **Lý do xóa an toàn:** Jackson 3 với `JavaTimeModule` mặc định serialize `LocalDateTime` dưới dạng ISO string (`"2026-04-29T19:00:00"`) — không còn cần property này như Jackson 2.x.

---

## [2026-04-29 #6] – Fix StackOverflowError do MapStruct stale generated file

### Backend

#### `restaurant/target/generated-sources/.../ReservationMapperImpl.java` _(regenerated)_
- **Vấn đề:** File `ReservationMapperImpl.java` được MapStruct generate tại `target/` có timestamp `2026-04-29T08:32:08` — được tạo **trước** fix #4 (xóa field `reservation` khỏi `ReservationTableDto`). File cũ vẫn có:
  ```java
  // Entity → DTO: gọi lại mapTo() → StackOverflow
  reservationTableDto.reservation( mapTo( reservationTableEntity.getReservation() ) );
  ```
  Vòng lặp: `mapTo(ReservationEntity)` → map `reservationTables` → `reservationTableEntityToReservationTableDto` → `mapTo(ReservationTableEntity.getReservation())` → `mapTo(ReservationEntity)` → lặp vô tận.

- **Nguyên nhân gốc:** Sau khi `ReservationTableDto.reservation` bị xóa ở fix #4, project chưa được rebuild (`mvn clean compile`) → Spring Boot chạy tiếp với class cũ đã compile.

- **Fix:** Chạy `mvn clean compile` để MapStruct regenerate mapper. File mới `reservationTableEntityToReservationTableDto` chỉ map `reservationTableId` + `table`, không còn `reservation` → không còn vòng lặp.

---

## [2026-04-29 #5] – Fix 3 bug "User cannot take a reservation"

### Backend

#### `restaurant/src/main/java/com/project/restaurant/services/impl/ReservationServiceImpl.java`

- **Bug 1 Fix — `validToReserve` không reset sau khi bàn được giải phóng:**
  - **Vấn đề:** Sau khi tạo reservation, `validToReserve` bị set `false`. Chỉ có `handleCancelled()` mới reset lại `true`. Khi reservation chuyển sang `ARRIVED` rồi kết thúc bình thường (khách ăn xong, bàn giải phóng), không có code reset → user bị khóa vĩnh viễn.
  - **Thiết kế:** Reset `validToReserve = true` tại `freeTable()` — tức là sau khi khách ăn xong và rời bàn (tương ứng sau khi thanh toán). Không reset tại `ARRIVED` vì khách vừa tới chưa ăn xong không được phép đặt bàn tiếp.

- **Bug 2 Fix — NullPointerException khi `validToReserve = null`:**
  - **Vấn đề:** `!user.getValidToReserve()` ném `NullPointerException` nếu column `is_valid_to_reserve` là `NULL` trong DB (user cũ tạo trước khi thêm column; `ddl-auto=update` không backfill giá trị).
  - **Sửa (dòng 55):** Đổi `!user.getValidToReserve()` → `Boolean.FALSE.equals(user.getValidToReserve())` — an toàn với `null`.

### Frontend

#### `test_anti/src/components/TableBookingModal.jsx`

- **Bug 3 Fix — Cho phép chọn giờ đã qua trong ngày hôm nay:**
  - **Vấn đề:** Date input có `min={todayStr()}` ngăn chọn ngày quá khứ, nhưng time selector không lọc giờ đã qua. Khi chọn hôm nay + giờ đã qua (vd 10:00 lúc 15:00), backend từ chối vì `@Future` validation trên `reservedDate`.
  - **Sửa:** Tính `availableTimeSlots` từ `TIME_SLOTS` bằng cách lọc bỏ các giờ ≤ giờ hiện tại khi `date === today`. Các ngày tương lai giữ nguyên toàn bộ slot.
  - **Thêm** `useEffect([date])`: tự động reset `time` về slot hợp lệ đầu tiên nếu user chuyển sang ngày hôm nay mà slot đang chọn đã qua.
  - **Cập nhật** `<select>` time: dùng `availableTimeSlots` thay `TIME_SLOTS`; `value` tự fallback về `availableTimeSlots[0]` nếu giá trị hiện tại không còn trong danh sách.

---

## [2026-05-09] – Tài liệu hóa toàn bộ BE, thêm tính năng thêm món vào order đang mở, phân tích bug Transaction

### Tài liệu

#### `FLOW.md` _(viết lại hoàn toàn)_
- Viết lại từ đầu, bao gồm 14 mục đầy đủ:
  - Kiến trúc tổng quan (packages, layers, external)
  - Data model 15 entities và quan hệ
  - 10 enums với business rules (fee multiplier, status transitions)
  - Bảo mật JWT: HS512, blacklist logout, CORS
  - Tất cả REST endpoints (~45 endpoints, 11 controllers) với auth level
  - Flow chi tiết: Auth, Order, Reservation, MoMo Payment, Scanner
  - Giao điểm Order ↔ Reservation (ARRIVED → COMPLETED khi order PAID)
  - Dữ liệu khởi tạo mặc định (20 bàn, 3 loại bàn, admin account)
  - Error code ranges
  - Known bugs kèm hậu quả

#### `PROJECT_CONTEXT.md` _(cập nhật lớn)_
- **Sửa** JWT algorithm: HS256 → **HS512** (đúng theo SecurityConfig)
- **Sửa** routes: `/reservations` → `/reservation`, `/test-order` → `/test-table`
- **Sửa** entity count: 14 → **15** (thêm `TransactionEntity`)
- **Thêm** mô tả `ProfilePage` (hai tab info/history, cancel flow, bug EditProfileModal)
- **Thêm** mô tả `TestTablePage` (handleThanhToan vs handleCheckoutFast, CASH vs MOMO)
- **Thêm** tất cả API methods trong `apiService.js` bao gồm `reservations.changeStatus`, `cancel`, `getById`
- **Thêm** MoMo config và hướng dẫn ngrok
- **Thêm** bảng khởi tạo dữ liệu 20 bàn + 3 table types
- **Thêm** bug `#13` (EditProfileModal chưa gọi API)

---

### Frontend

#### `test_anti/src/services/apiService.js`
- **Thêm** nhóm `orderItems`:
  ```js
  api.orderItems.addToOrder(orderId, productId, { quantity, priceInPurchase })
  // → POST /orderItem/order/{orderId}/product/{productId}
  ```
- **Cập nhật** export `api` bao gồm `orderItems`

#### `test_anti/src/components/FoodCard.jsx`
- **Thêm** null guard trong `handleAdd`:
  ```js
  if (!onAddToCart) return;
  ```
  - **Nguyên nhân:** khi `onAddToCart` là `undefined` (order đang ở trạng thái không cho thêm món), click vào nút "Add to Cart" sẽ throw `TypeError: onAddToCart is not a function`. Guard này ngăn crash mà không cần ẩn nút.

#### `test_anti/src/pages/TestTablePage.jsx`
- **Thêm** `canAddToExistingOrder`: `true` khi order đang ở `PENDING` hoặc `PREPARE`
  - `PENDING` = đơn vừa tạo, bếp chưa nhận → vẫn có thể chỉnh
  - `PREPARE` = bếp đang nấu → nhà hàng vẫn chấp nhận món thêm trước khi thanh toán
  - Các trạng thái còn lại (`AWAITING_PAYMENT`, `PAID`, `CANCELLED`) → không cho thêm
- **Thêm** `addToExistingOrder(item)`:
  - Gọi `api.orderItems.addToOrder(order.orderId, item.id, { quantity: 1, priceInPurchase: item.price })`
  - Optimistic update `confirmedItems` (tăng qty nếu đã có, thêm mới nếu chưa có)
  - Refresh order sau để lấy `totalPrice` mới từ BE
- **Sửa** `onAddToCart` của `FoodCard`:
  - `canAddToExistingOrder` → `addToExistingOrder` (thêm thẳng vào order qua API)
  - `!order` → `addToCart` (thêm vào local cart như cũ)
  - Còn lại → `undefined` (không cho thêm, FoodCard guard sẽ bắt)
- **Sửa** notice banner trong menu:
  - Order đang mở (PENDING/PREPARE) → banner xanh lá: `"📋 Thêm trực tiếp vào đơn #xxxxxx"`
  - Order đã khóa → banner cũ: `"✅ Đơn hàng đã khóa"`

---

### Bug phát hiện – Transaction cascade null order_id

> Phân tích đầy đủ: xem `TRANSACTION_DESIGN.md`

#### Triệu chứng
```
ERROR: null value in column "order_id" of relation "transactions"
Detail: Failing row contains (..., null, null, null, CASH, null, null, null, null)
```

#### Nguyên nhân gốc
`OrderEntity.transactions` có `cascade = CascadeType.ALL`. Khi FE gửi `transactions: [{ paymentMethod: "CASH" }]` trong payload tạo order, Jackson deserialize thành `List<TransactionEntity>` với `order = null` (back-reference không được set từ JSON). Khi `orderRepository.save(orderEntity)` được gọi, JPA cascade-save luôn các `TransactionEntity` đó → `order_id = null` → vi phạm NOT NULL constraint.

#### Phân tích thiết kế
Transaction **không nên được tạo lúc tạo order**. Transaction chỉ có nghĩa khi user chủ động thanh toán:
- **CASH:** tạo transaction khi admin đổi status → `PAID`
- **MOMO:** tạo transaction khi user khởi tạo thanh toán MoMo (`POST /payment/momo/initiate`)

#### Fix đề xuất
- **BE `OrderServiceImpl.createOrder()`:** xóa block `resolvePaymentMethod()` và block tạo `TransactionEntity` cuối hàm; xóa luôn `orderEntity.setTransactions(...)` không cần thiết
- **BE `OrderServiceImpl.changeStatus()` PREPARE→PAID:** tạo `TransactionEntity { CASH, SUCCESS }` tại đây thay vì chỉ update
- **FE `TestTablePage.jsx`:** bỏ `transactions: [{ paymentMethod: payMethod }]` khỏi payload `api.orders.create()`

*Cập nhật lần cuối: 2026-05-09*

---

## [2026-05-10] – Fix StackOverflowError OrderMapper, refactor luồng thêm món vào order

### Backend

#### `restaurant/.../domain/dto/OrderTableDto.java`
- **Xóa** field `private OrderDto order`
- **Nguyên nhân:** `OrderTableDto` chứa `OrderDto`, `OrderDto` chứa `List<OrderTableDto>` → khi MapStruct map `OrderEntity → OrderDto`, nó map `orderTables` → từng `OrderTableEntity → OrderTableDto` → map field `order → OrderDto` → lại map `orderTables` → vòng lặp vô tận → `StackOverflowError`
- **Hệ quả:** `GET /orders/{id}` và mọi endpoint trả về `OrderDto` đều bị 500
- **Fix:** Xóa back-reference `order` khỏi `OrderTableDto` — giống cách đã fix `ReservationTableDto.reservation` trước đó
- **Sau fix:** Cần chạy `mvn clean compile` để MapStruct regenerate `OrderTableMapperImpl`

---

### Frontend

#### `test_anti/src/components/Cart.jsx`
- **Xóa** prop `onCheckout` và nút **"Thanh toán ngay"**
- **Thêm** prop `orderLoading: boolean` → nút bị `disabled` khi đang gửi request
- **Thêm** prop `hasOrder: boolean` → label nút thay đổi theo context:

| `hasOrder` | `orderLoading` | Label hiển thị |
|---|---|---|
| `false` | `false` | **Tạo đơn hàng** |
| `true` | `false` | **Thêm vào đơn** |
| bất kỳ | `true` | **Đang xử lý...** |

#### `test_anti/src/pages/TestTablePage.jsx`
- **Xóa** `handleCheckoutFast` — bỏ flow tự động PREPARE → PAID/MoMo
- **Xóa** state `payMethod` — bỏ selector CASH/MoMo trong info tab
- **Xóa** payment selector UI (`tt-pay-selector`, `tt-pay-chip`) khỏi info tab
- **Refactor** `handleThanhToan` → logic 2 nhánh:

```
Chưa có order (order == null):
  → api.orders.create({ totalPrice:0, items, orderTables })
  → setOrder(result)
  → api.reservations.changeStatus(id, 'ARRIVED')  [try/catch riêng — không block nếu fail]
  → setActiveView('info')

Đã có order (PENDING hoặc PREPARE):
  → for each cartItem: api.orderItems.addToOrder(orderId, productId, { quantity, priceInPurchase })
  → merge confirmedItems (tăng qty nếu trùng món, thêm mới nếu chưa có)
  → api.orders.getById(orderId)  ← refresh totalPrice mới từ BE
  → setActiveView('info')
```

- **Sửa** `orderPayMethod`: fallback từ `payMethod` → `'CASH'` (vì `payMethod` state đã xóa)
- **Sửa** Cart props: bỏ `onCheckout`, thêm `orderLoading={orderLoading}` và `hasOrder={!!order}`

#### `FLOW.md`
- **Thêm** mục **7b — Flow: OrderItem** gồm: endpoint, payload, FE logic 2 nhánh, bảng trạng thái nút Cart, ghi lại fix StackOverflowError `OrderTableDto`
- **Cập nhật** payload tạo order trong mục 7 cho đúng với FE thực tế (`items` thay `orderItems`, gửi `0` để BE tự tính)

*Cập nhật lần cuối: 2026-05-10*

---

## [2026-05-11] – Cập nhật TestTablePage, tăng JWT TTL

### Backend

#### `restaurant/.../services/impl/AuthenticationServiceImpl.java`
- **Sửa** JWT TTL từ `1 HOURS` → `24 HOURS`
  - **Nguyên nhân:** Trong quá trình test, sau 1 giờ mọi API call có auth đều trả 401 → `apiService.js` tự xóa token và reload trang (auto-logout). Gây nhầm lẫn khi debug vì trông như click nút add-to-cart gây logout.
  - **Lưu ý:** Chỉ nên dùng TTL dài trong môi trường dev/test. Production nên giữ ngắn + implement refresh token.

### Frontend

#### `test_anti/src/pages/TestTablePage.jsx`
- **Sửa** filter reservation: chấp nhận cả `CONFIRMED` và `ARRIVED` (trước chỉ lấy `CONFIRMED`)
  - Khi reservation là `ARRIVED` → tự động fetch order đang mở (PENDING/PREPARE/AWAITING_PAYMENT) gắn với bàn N-01 qua `api.orders.getMy()` + `api.orders.getById()` và load vào state
- **Xóa** toàn bộ card **Lịch sử giao dịch**
- **Xóa** nút **"+ Đơn mới"** khỏi header card "Món đã đặt"
- **Xóa** các phần trong card "Món đã đặt": order summary box (ID, badges), reservation status bar, MoMo URL, action buttons — chỉ giữ lại danh sách món và tổng cộng

#### `test_anti/src/pages/TestTablePage.css`
- **Sửa** `.tt-item-total`: font-size `13px` → `16px`, font-weight `700` → `800`, thêm `border-top: 2px solid #90caf9`, tăng padding để tổng cộng nổi bật hơn

*Cập nhật lần cuối: 2026-05-11*

---

## [2026-05-11 #2] – Fix order_id = NULL khi thêm món vào order

### Backend

#### `restaurant/.../services/impl/OrderItemServiceImpl.java`
- **Thêm** inject `OrderRepository` vào constructor
- **Fix** `createOrderItem()`: fetch `OrderEntity` từ `orderId` (path variable) và gán vào entity trước khi save
  - **Nguyên nhân:** `orderId` được truyền qua URL path nhưng service không dùng để set `orderItemEntity.setOrder(order)` → JPA save với `order_id = NULL` → item bị orphan, không gắn vào order nào
  - **Hậu quả:** Tất cả item thêm qua `POST /orderItem/order/{orderId}/product/{productId}` đều có `order_id = null` trong DB, `totalPrice` của order không được cập nhật đúng
- **Thêm** comment giải thích lý do phải fetch order trước khi save

---

## [2026-05-11 #3] – Cải thiện UX cart & nút thanh toán nhanh

### Frontend

#### `test_anti/src/pages/TestTablePage.jsx`
- **Sửa** `onAddToCart` trên `FoodCard`: bỏ phân nhánh theo order state, luôn dùng `addToCart` (local cart) — submit từ Cart sẽ tự xử lý 2 nhánh (tạo order mới hoặc thêm vào order PENDING/PREPARE)
- **Xóa** điều kiện `!order` bao quanh `CartFloatingBtn` và `Cart` sidebar — cart có thể mở bất kể có order hay không
- **Thêm** nút thanh toán nhanh (xanh dương, icon ✓) bên dưới floating cart button
  - Luôn hiển thị (không phụ thuộc vào `cartCount`)
  - Click → hiện modal xác nhận giữa màn hình trước khi gọi `handleThanhToan()`
  - Disabled + spinner khi đang xử lý
- **Thêm** modal xác nhận: overlay tối phủ toàn màn hình, click ra ngoài để hủy
- **Sửa** `CartFloatingBtn`: cart icon (🛒) chỉ hiện khi `cartCount > 0`, nút thanh toán luôn hiện

#### `test_anti/src/App.css`
- **Thêm** `.floating-cart-group`: flex column container cố định góc phải dưới, chứa cả 2 nút
- **Sửa** `.floating-cart-btn`: bỏ `position: fixed` (nay dùng qua group)
- **Thêm** `.floating-checkout-btn`: nút tròn xanh dương `#1565c0`
- **Thêm** `.floating-confirm-overlay`, `.floating-confirm-box`, `.floating-confirm-actions`, `.floating-confirm-yes`, `.floating-confirm-no`: style modal xác nhận

*Cập nhật lần cuối: 2026-05-11*

---

## [2026-05-11 #4] – Thêm section thanh toán trong tab Thông tin bàn

### Frontend

#### `test_anti/src/pages/TestTablePage.jsx`

- **Thêm** `SUCCESS` và `FAILED` vào `STATUS_MAP`:
  - `SUCCESS` → badge xanh lá (reuse class `paid`)
  - `FAILED` → badge đỏ (reuse class `noshow`)

- **Thêm** state `payMethod` (mặc định `'CASH'`): lưu phương thức thanh toán user chọn khi order đang ở trạng thái `PREPARE`

- **Sửa** tổng tiền trong danh sách món (Section 2): dùng `order.totalPrice ?? confirmedTotal`
  - `order.totalPrice` từ BE đã nhân `additionalFee` theo loại bàn (STANDARD 1.0×, SPECIAL 1.1×, VIP 1.2×)
  - `confirmedTotal` chỉ là fallback khi chưa có `order`

- **Thêm** Section 3 — card **Thanh toán** trong tab Thông tin bàn (hiện khi có `reservation` và `order`):

  | Trạng thái order | UI |
  |---|---|
  | `PENDING` | Nút **▶ Bắt đầu nấu** (→ PREPARE) + **✕ Hủy đơn** |
  | `PREPARE` | Chip chọn **💵 Tiền mặt** / **💜 MoMo** → nút thanh toán tương ứng + **✕ Hủy đơn** |
  | `AWAITING_PAYMENT` | Link **💜 Mở trang thanh toán MoMo** + nút **↺ Kiểm tra trạng thái** |
  | `PAID` | Banner xanh thành công |
  | `CANCELLED` | Banner đỏ + nút **↺ Đặt lại** (gọi `handleReset`) |

  Card luôn hiển thị tóm tắt đơn hàng (mã đơn rút gọn, tổng tiền, badge trạng thái, badge phương thức).

  Bên dưới action buttons: bảng **Giao dịch** (hiện khi `txList.length > 0`) gồm các cột Phương thức / Trạng thái / Số tiền / Thời gian.

*Cập nhật lần cuối: 2026-05-11*

---

## [2026-05-13] – Redesign sơ đồ bàn ReservationPage theo layout right_map

### Frontend

#### `test_anti/src/pages/ReservationPage.jsx` _(viết lại hoàn toàn)_

- **Xóa** logic động: `RIGHT_MAX`, `sortTables()`, `splitHalls()`, hall tabs (Right/Left Main Hall)
- **Thêm** layout cố định theo cấu trúc `right_map.tsx`:
  - `LEFT_VIP_LARGE`: mảng tên bàn V-01 → V-04 (VIP 8-slot) cho cột trái
  - `VIP_SMALL_SET`: Set tên bàn V-05, V-06 để render bordered cell trong grid
  - `FLOOR_GRID`: ma trận 7 cột × 6 hàng, `null` = ô trống, chuỗi = tên bàn
    ```
    Row 1: [_, N-01, _, N-02, _, N-03, _]      Standard 4-slot, cột 2/4/6
    Row 2: [_, _, N-04, _, N-05, _, _]          Standard 4-slot, cột 3/5
    Row 3: [_, _, N-06, _, N-07, _, _]          Standard 4-slot, cột 3/5
    Row 4: [_, _, _, N-08, N-09, _, _]          Standard 8-slot, cột 4/5
    Row 5: [S-01, _, S-02, _, S-03, _, S-04]   Special 8-slot, cột 1/3/5/7
    Row 6: [_, _, S-05, _, V-05, V-06, _]       Special + VIP 4-slot bordered
    ```
- **Đổi** state `allTables[]` → `tableMap{}` (object key = tableName) để tra O(1) theo tên bàn
- **Thêm** `loadTables()` helper tách riêng để tái dùng sau khi đặt bàn thành công
- **Thêm** component `TableSeat`: render seat-box màu theo type (VIP/Special/Normal) và status (available/occupied/reserved)
- **Cấu trúc render mới:**
  - `rmap-left`: cột trái — V-01 → V-04 trong `rmap-left-cell` (bordered, nền vàng nhạt)
  - `rmap-right`: grid phải — duyệt `FLOOR_GRID`, ô null → `rmap-empty`, VIP small → `rmap-bordered-cell`, còn lại → `TableSeat`
- **Giữ nguyên:** fetch từ `api.tables.getAll()`, click bàn available → `TableBookingModal`, refetch sau confirm

#### `test_anti/src/pages/ReservationPage.css`

- **Thêm** block CSS `rmap-*` (không xóa class cũ):

| Class | Mô tả |
|---|---|
| `.rmap-wrapper` | Flex row, padding 32px 28px, overflow-x auto |
| `.rmap-left` | Cột trái, flex column, border-right phân cách |
| `.rmap-section-label` | Label "VIP ROOM" nhỏ phía trên cột |
| `.rmap-left-cell` | Bordered cell vàng `#d1a520` cho VIP large |
| `.rmap-left-cell-selected` | Border amber 3px + glow khi selected |
| `.rmap-right` | Grid phải, flex column, gap 12px |
| `.rmap-row` | `grid-template-columns: repeat(7, 88px)`, gap 12px |
| `.rmap-empty` | Ô trống 88×88px |
| `.rmap-bordered-cell` | Bordered cell vàng cho VIP small in-grid |
| `.rmap-bordered-cell-selected` | Border amber + glow |
| `.rmap-seat` | Flex column, seat-box + label |
| `.rmap-seat-clickable` | cursor pointer + hover scale 1.06 |
| `.rmap-seat-box` | 64×64px, border-radius 10px |
| `.rmap-seat-normal` | Xanh đậm `#2E7D32` |
| `.rmap-seat-special` | Xanh lá `#43A047` |
| `.rmap-seat-vip` | Vàng `#FFC107`, chữ đen |
| `.rmap-seat-occupied` | Xám nhạt `#e2e8f0`, chữ xám |
| `.rmap-seat-reserved` | Xanh xám `#93a1b8` |
| `.rmap-seat-selected` | Outline amber 3px offset |

*Cập nhật lần cuối: 2026-05-13*

---

## [2026-05-13 #2] – Tách sơ đồ bàn thành 2 khu vực theo layout trong `./map`

### Frontend

#### `test_anti/src/pages/ReservationPage.jsx` _(viết lại)_

Thay vì một zone kết hợp (v1), chia thành **2 tab khu vực**, mỗi khu dùng đúng cấu trúc grid của file map tương ứng. Hai file trong `./map` **không bị chỉnh sửa**.

**Tab "Main Hall"** — layout theo `map.tsx` (`Show_map`):

| Hàng | Cols CSS | Bàn được gán | Ghi chú |
|---|---|---|---|
| Row 1 | `repeat(8, 88px)` — ghế tại 2,4,6,8 | N-01, N-02, N-03, N-04 | `row-individual` |
| Row 2 | `repeat(8, 88px)` — ghế tại 3,5,7 | N-05, N-06, N-07 | `row2and4` |
| Row 3 | `repeat(7, 88px)` — ghế tại 2,4,6 | N-08, N-09, S-01 | `row-individual-for-row-3` |
| Row 4 | `repeat(8, 88px)` — ghế tại 3,5,7 | S-02, S-03, S-04 | `row2and4` |

- Tổng: 13 bàn (N-01..N-09, S-01..S-04)

**Tab "VIP Hall"** — layout theo `right_map.tsx` (`RightMap`):

| Khu | Nội dung |
|---|---|
| Cột trái `rmap-left` (bordered) | V-01, V-02, V-03, V-04 — VIP 8-slot |
| Grid phải hàng 1, cột 4 | S-05 — Special 8-slot (mirrors N-4 row) |
| Grid phải hàng 2, cột 4-5 (bordered) | V-05, V-06 — VIP 4-slot (mirrors V-4 row) |

- Tổng: 7 bàn (V-01..V-04, S-05, V-05, V-06)

**Thay đổi khác:**
- `MAIN_HALL_ROWS`: ma trận 4 × 8 (hàng 3 là 7 cột) thay cho `FLOOR_GRID` cũ
- `VIP_LEFT_COL`, `VIP_RIGHT_ROWS`, `VIP_SMALL_SET`: định nghĩa layout VIP Hall
- `loadTables()`: tách thành helper riêng để gọi lại sau khi confirm đặt bàn
- Giữ nguyên: fetch `api.tables.getAll()`, `tableMap{}`, `TableSeat`, click → `TableBookingModal`

#### `test_anti/src/pages/ReservationPage.css`

- **Thêm** `.mhall-wrapper`: flex column, gap 16px, padding 40px 28px
- **Thêm** `.mhall-row`: `grid-template-columns: repeat(8, 88px)`, gap 16px — tương đương `.row-individual`
- **Thêm** `.mhall-row.mhall-row-short`: `repeat(7, 88px)` — tương đương `.row-individual-for-row-3`
- Giữ nguyên toàn bộ `rmap-*` classes từ [2026-05-13]

*Cập nhật lần cuối: 2026-05-13*

---

## [2026-05-14] – Phân tích & fix luồng thanh toán MoMo, thiết kế menu Ý

### Phân tích luồng MoMo (FE → BE → IPN callback)

Kiểm tra toàn bộ luồng thanh toán MoMo và phát hiện các vấn đề sau:

#### Bugs đã xác nhận

| # | Vị trí | Vấn đề | Severity |
|---|---|---|---|
| B1 | `OrderServiceImpl.processMomoPaymentSuccess/Failed()` | `@PreAuthorize("hasAnyRole('ADMIN')")` — đã được comment out trước đó | ✅ Đã fix |
| B2 | `MomoPaymentServiceImpl.initPayment()` | Transaction được tạo với `CASH` (default khi FE không gửi `transactions`), `initPayment()` kiểm tra `paymentMethod != MOMO` → throw `PAYMENT_METHOD_MOMO_REQUIRED (13004)` | 🔴 Fix trong session này |
| B3 | `OrderServiceImpl.processMomoPaymentFailed()` | Reset order về `PENDING` dù order đang ở `PREPARE` — mất trạng thái | 🟡 Chưa fix |
| B4 | `TestTablePage.jsx` state `momoUrl` | Bị mất nếu user reload trang khi order đang `AWAITING_PAYMENT` → không lấy lại được payUrl | 🟡 Chưa fix |
| B5 | `TransactionRepository` | `findFirstByOrder_OrderIdOrderByPaymentTimeDesc` — ordering bất định khi nhiều transaction có `paymentTime = null` | 🟢 Chưa fix |

#### Những phần hoạt động đúng

- `SecurityConfig`: `/payment/momo/ipn` đã `permitAll()` đúng
- HMAC-SHA256 signature verification trong `MomoPaymentServiceImpl.verifyIpnSignature()`
- `extractOriginalOrderId()`: parse `uuid_timestamp` → UUID gốc
- `POST /payment/momo/initiate` yêu cầu JWT (ADMIN/CUSTOMER)
- `changeStatus(PREPARE→PAID)` chặn đúng với MOMO orders (yêu cầu đi qua PaymentController)

---

### Backend

#### `restaurant/.../services/impl/MomoPaymentServiceImpl.java`

**Fix Bug B2 — Transaction CASH bị reject khi initiate MoMo:**

- **Vấn đề:** Khi FE tạo order không gửi `transactions` field → BE `createOrder()` gọi `resolvePaymentMethod()` → default `CASH` → lưu TransactionEntity với `paymentMethod = CASH`. Khi user chọn MoMo ở UI và gọi `initPayment()`, BE kiểm tra:
  ```java
  if (pendingTransaction.getPaymentMethod() != PaymentMethod.MOMO) {
      throw new AppException(ErrorCode.PAYMENT_METHOD_MOMO_REQUIRED);
  }
  ```
  → Luôn throw vì transaction là CASH → MoMo không bao giờ khởi tạo được từ UI.

- **Fix:** Thay vì throw, tự động cập nhật transaction sang MOMO:
  ```java
  if (pendingTransaction.getPaymentMethod() != PaymentMethod.MOMO) {
      pendingTransaction.setPaymentMethod(PaymentMethod.MOMO);
  }
  ```
  Logic hợp lý: user đã chọn MoMo → update payment method theo intent của user.

---

### Hướng dẫn cấu hình ngrok cho MoMo IPN

MoMo IPN webhook cần public URL. Các bước kết nối ngrok:

```bash
# 1. Cài ngrok (Windows)
winget install ngrok.ngrok

# 2. Đăng ký tài khoản tại ngrok.com → lấy authtoken
ngrok config add-authtoken <token>

# 3. Chạy tunnel (Spring Boot phải đang chạy)
ngrok http 8080
# → Copy URL dạng https://xxxx.ngrok-free.app
```

Cập nhật `application.properties`:
```properties
momo.ipn-url=https://xxxx.ngrok-free.app/payment/momo/ipn
```

**Lưu ý:** Free ngrok tạo URL ngẫu nhiên mỗi lần restart → phải cập nhật lại `momo.ipn-url` và restart Spring Boot mỗi lần.
**Tip:** Dùng free static domain của ngrok (1 domain cố định/tài khoản):
```bash
ngrok http --domain=your-free-domain.ngrok-free.app 8080
```

**Test MoMo Sandbox:** Mở `payUrl` trên trình duyệt, không quét QR bằng app MoMo thật.

| Phương thức | Thông tin test |
|---|---|
| Ví MoMo | SĐT: `0000000000` / Mật khẩu: `000000` / OTP: `000000` |
| Thẻ ATM | Số thẻ: `9704000000000018` / Tên: `NGUYEN VAN A` / Ngày: `03/07` / SĐT: `0000000000` / OTP: `otp` |

---

### Thiết kế Menu Nhà Hàng Ý

Thiết kế menu 35 món cho **Viet Green Italian** gồm 7 category:

| Category | Type | Số món |
|---|---|---|
| Khai vị (Antipasti) | FOOD | 4 |
| Súp (Zuppa) | FOOD | 3 |
| Pizza | FOOD | 5 |
| Pasta & Risotto | FOOD | 7 |
| Món chính (Secondi) | FOOD | 4 |
| Đồ uống (Bevande) | DRINK | 7 |
| Tráng miệng (Dolci) | DESSERT | 5 |

**Khoảng giá:** 35,000đ (nước khoáng) → 350,000đ (Osso Buco)

**Image strategy:** Dùng `https://placehold.co/400x300/<màu>/white?text=<tên>` hoặc URL trực tiếp từ Wikimedia Commons.

*Cập nhật lần cuối: 2026-05-14*

---

## [2026-05-27] – Tích hợp Google Login (OAuth2 via Google Identity Services)

### Tổng quan

Thêm chức năng đăng nhập bằng tài khoản Google cho cả FE và BE. Luồng hoạt động:

```
Frontend (Google Identity Services)
  → Lấy idToken từ Google khi user bấm nút "Sign in with Google"
  → POST /auth/google { idToken }
Backend
  → Verify idToken với Google tokeninfo API (kiểm tra aud + email_verified)
  → Tìm user theo googleId; nếu không có → tìm theo email; nếu vẫn không → tạo mới
  → Trả về JWT nội bộ (HS512, 24h) giống flow đăng nhập thường
Frontend
  → Lưu JWT vào localStorage, gọi onLoginSuccess(sub)
```

---

### Backend (`restaurant/`)

#### `domain/dto/request/GoogleLoginRequest.java` *(file mới)*
- DTO nhận request từ FE: `{ "idToken": "..." }`

#### `domain/entities/UserEntity.java` *(chỉnh sửa)*
- **Thêm** `googleId` (`google_id` VARCHAR UNIQUE) — Google `sub` claim; `null` với user đăng ký thường
- **Thêm** `avatarUrl` (`avatar_url` VARCHAR) — URL ảnh đại diện từ Google profile
- `ddl-auto=update` sẽ tự migrate 2 cột này khi khởi động

#### `repositories/UserRepository.java` *(chỉnh sửa)*
- **Thêm** `findByGoogleId(String googleId)` — tra cứu user theo Google ID
- **Thêm** `findByEmail(String email)` — tra cứu user theo email (dùng để liên kết tài khoản)

#### `services/AuthenticationService.java` *(chỉnh sửa)*
- **Thêm** method signature: `AuthenticationResponse loginWithGoogle(GoogleLoginRequest request)`

#### `services/impl/AuthenticationServiceImpl.java` *(chỉnh sửa)*
- **Thêm** inject `RestTemplate restTemplate` (bean từ `RestTemplateConfig`)
- **Thêm** `@Value("${google.client-id}") String GOOGLE_CLIENT_ID`
- **Thêm** `loginWithGoogle()` — 3 nhánh xử lý:
  1. `findByGoogleId` có kết quả → đăng nhập luôn
  2. Không có googleId nhưng email trùng → liên kết googleId + avatarUrl vào tài khoản cũ
  3. Không có gì → tạo tài khoản mới với `userName = email`, role CUSTOMER
- **Thêm** `verifyGoogleIdToken()` (private) — gọi `https://oauth2.googleapis.com/tokeninfo?id_token=...`, kiểm tra:
  - `sub` tồn tại (token hợp lệ)
  - `aud` khớp với `GOOGLE_CLIENT_ID` (ngăn token của app khác bị dùng)
  - `email_verified = true` (chỉ chấp nhận email đã xác thực)

#### `controller/AuthenticationController.java` *(chỉnh sửa)*
- **Thêm** `POST /auth/google` — gọi `loginWithGoogle()`, trả về `AuthenticationResponse`

#### `configuration/SecurityConfig.java` *(chỉnh sửa)*
- **Thêm** `/auth/google` vào `PUBLIC_ENDPOINTS` (permit POST không cần JWT)

#### `resources/application.properties` *(chỉnh sửa)*
- **Thêm** `google.client-id=YOUR_GOOGLE_CLIENT_ID_HERE`
  - Thay bằng Client ID từ Google Cloud Console trước khi chạy

---

### Frontend (`test_anti/`)

#### `index.html` *(chỉnh sửa)*
- **Thêm** `<script src="https://accounts.google.com/gsi/client" async defer>` — load Google Identity Services

#### `src/services/apiService.js` *(chỉnh sửa)*
- **Thêm** `api.auth.loginWithGoogle(idToken)` — gọi `POST /api/auth/google`, lưu JWT vào localStorage

#### `src/components/LoginPanel.jsx` *(chỉnh sửa)*
- **Thêm** import `useEffect`, `useRef`
- **Thêm** `googleBtnRef` — ref gắn vào div chứa nút Google
- **Thêm** `useEffect([currentUser, mode])`:
  - Khởi tạo `google.accounts.id.initialize({ client_id, callback })`
  - `callback` gửi idToken lên BE, giải mã JWT lấy `sub`, gọi `onLoginSuccess`
  - Gọi `google.accounts.id.renderButton()` để Google inject nút vào DOM
- **Thêm** JSX: divider "Hoặc" + `<div ref={googleBtnRef}>` — chỉ hiện ở tab Đăng nhập
- **Yêu cầu:** tạo file `.env` trong `test_anti/` với `VITE_GOOGLE_CLIENT_ID=<client-id>`

#### `src/components/LoginPanel.css` *(chỉnh sửa)*
- **Thêm** `.lp-divider` — dòng kẻ ngang với chữ "Hoặc" ở giữa
- **Thêm** `.lp-google-btn` — container căn giữa cho nút Google

---

### Bảo mật

| Vấn đề | Cách xử lý |
|---|---|
| Token của app Google khác bị dùng | Kiểm tra `aud == GOOGLE_CLIENT_ID` trong `verifyGoogleIdToken()` |
| Email chưa xác thực | Kiểm tra `email_verified == "true"` |
| idToken hết hạn | Google tokeninfo API tự reject, không cần xử lý thêm |
| Client ID lộ ra FE | Đây là thiết kế bình thường — Client ID là public, secret key nằm ở BE |

### Checklist cần làm trước khi chạy

- [ ] Vào Google Cloud Console → Credentials → tạo OAuth 2.0 Client ID (Web application)
- [ ] Thêm `http://localhost:5173` vào Authorized JavaScript origins
- [ ] Cập nhật `google.client-id=<id>` trong `application.properties`
- [ ] Tạo `test_anti/.env` với `VITE_GOOGLE_CLIENT_ID=<id>`
- [ ] Rebuild backend: `mvn clean compile` (Hibernate tự thêm cột `google_id`, `avatar_url`)

*Cập nhật lần cuối: 2026-05-27*

---

## [2026-05-27 #2] – Tích hợp Admin Panel vào routing chính

### Tổng quan

Nối các trang admin (`AdminShell`, `AdminReservationManagement`, `AdminMenuManagement`, `AdminStorageManagement`, `AdminUserManagement`) vào routing của `App.jsx`. Sau khi đăng nhập bằng tài khoản ADMIN, hệ thống tự động chuyển hướng sang `/admin/reservations`.

---

### Frontend (`test_anti/`)

#### `src/App.jsx` *(chỉnh sửa)*

**Decode JWT nâng cấp — `decodeJwtUser`:**
- **Đổi tên** `decodeJwtUsername(token)` → `decodeJwtUser(token)`
- **Trả về** `{ username, roles }` thay vì chỉ string username
- **Parse** field `scope` trong JWT payload (vd `"ROLE_ADMIN"`) → `roles: ['ADMIN']`
  ```js
  const scope = payload.scope || '';
  const roles = scope.split(' ').filter(Boolean).map(r => r.replace(/^ROLE_/, '').toUpperCase());
  ```

**`currentUser` state — từ string → object:**
- Trước: `useState(null)` lưu username string
- Sau: `useState(null)` lưu `{ username, roles }` hoặc `null`

**`handleLoginSuccess` — redirect admin:**
- Sau khi đăng nhập, đọc JWT từ `localStorage` và decode để lấy roles
- Nếu `roles.includes('ADMIN')` → `navigate('/admin/reservations')` (tự động chuyển vào admin panel)
- Customer → ở lại trang hiện tại như cũ

**Tương thích ngược Navbar / LoginPanel:**
- Tính `const username = currentUser?.username ?? null` trước khi return
- Truyền `username` (string) xuống tất cả customer routes — Navbar và LoginPanel không cần sửa

**Import admin components:**
```js
import AdminShell from './pages/AdminPage/AdminShell';
import AdminReservationManagement from './pages/AdminPage/AdminReservationManagement';
import AdminMenuManagement from './pages/AdminPage/AdminMenuManagement';
import AdminStorageManagement from './pages/AdminPage/AdminStorageManagement';
import AdminUserManagement from './pages/AdminPage/AdminUserManagement';
```

**Admin routes (thêm mới):**

| Route | Component | Ghi chú |
|---|---|---|
| `/admin` | `<Navigate to="/admin/reservations" replace />` | Redirect mặc định |
| `/admin/reservations` | `AdminShell` → `AdminReservationManagement` | Quản lý đặt bàn + sơ đồ |
| `/admin/menu` | `AdminShell` → `AdminMenuManagement` | Quản lý thực đơn |
| `/admin/storage` | `AdminShell` → `AdminStorageManagement` | Quản lý kho nguyên liệu |
| `/admin/users` | `AdminShell` → `AdminUserManagement` | Quản lý người dùng |

- `AdminShell` nhận `currentUser` (object) để kiểm tra `isAdminUser()` — nếu không phải ADMIN sẽ hiện trang "Truy cập bị từ chối"
- `AdminReservationManagement`, `AdminMenuManagement`, `AdminStorageManagement` cũng nhận `currentUser` prop (chúng tự check role bên trong)

**Luồng xác thực admin:**
```
Đăng nhập admin/admin
  → JWT scope = "ROLE_ADMIN"
  → decodeJwtUser() → { username: "admin", roles: ["ADMIN"] }
  → handleLoginSuccess → roles.includes("ADMIN") = true
  → navigate("/admin/reservations")

Truy cập /admin/* khi không phải admin
  → AdminShell.isAdminUser() = false → "Truy cập bị từ chối"

Nút "Site khách" trong admin topbar
  → navigate("/")  ← vẫn được, currentUser giữ nguyên
```

*Cập nhật lần cuối: 2026-05-27*

---

## [2026-05-27 #3] – Tạo `adminApiService.js` — API client riêng cho Admin

### Tổng quan

Tách toàn bộ API call của các trang Admin ra một file riêng thay vì dùng chung `apiService.js`. Lý do: `apiService.js` chỉ có một số method cần thiết cho customer-facing pages; các trang Admin cần thêm nhiều method (CRUD đầy đủ) và một số method có signature khác (vd `reservations.updateStatus` nhận object payload thay vì string).

### Frontend (`test_anti/`)

#### `src/services/adminApiService.js` _(file mới)_

Cấu trúc request helper giống `apiService.js` (fetch wrapper, auto-logout 401, extract `.result`), nhưng độc lập — không import từ `apiService.js`.

**Các nhóm API được bao gồm:**

| Nhóm | Methods | Ghi chú so với apiService.js |
|---|---|---|
| `reservations` | `getAll`, `getById`, `updateStatus(id, payload)`, `changeStatus(id, status)`, `getByTableAndDate` | **Thêm** `updateStatus` — nhận object `{ reservationStatus }` trực tiếp (đúng với `AdminReservationManagement`) |
| `users` | `getAll`, `getById`, `update(userId, data)` | **Thêm** `update` → `PATCH /users` (admin chỉnh sửa thông tin user) |
| `tables` | `getAll`, `getById`, `patch(id, data)` | **Thêm** `getById` và `patch` → `PATCH /tables/{id}` |
| `tableTypes` | `getAll`, `getById`, `patch(id, data)` | **Mới hoàn toàn** — `GET/PATCH /tableTypes` |
| `products` | `getAll`, `getById`, `getByCategory`, `create(categoryId, data)`, `update(id, data)`, `patch`, `delete` | **Thêm** `update` → `PUT /products/{id}` (apiService.js chỉ có `patch`) |
| `categories` | `getAll`, `getById`, `create`, `patch`, `delete` | Như cũ |
| `ingredients` | `getAll`, `getById`, `create`, `update`, `patch`, `delete` | Như cũ |
| `orders` | `getAll`, `getById`, `changeStatus(id, status)` | Subset dành cho admin xem và duyệt đơn |

**Method bị thiếu trong `apiService.js` gốc (đã bổ sung trong file này):**

| Method | Endpoint | Lý do thiếu |
|---|---|---|
| `reservations.updateStatus(id, payload)` | `PATCH /reservations/{id}` | `apiService.js` chỉ có `changeStatus(id, status)` với signature khác — `AdminReservationManagement` gọi `updateStatus` sẽ bị `undefined` |
| `users.update(userId, data)` | `PATCH /users` | `apiService.js` không có method sửa thông tin user — `AdminUserManagement` gọi `api.users.update(...)` sẽ crash |
| `products.update(id, data)` | `PUT /products/{id}` | `apiService.js` chỉ có `patch` (PATCH); `AdminMenuManagement` cần `update` (PUT) để cập nhật toàn bộ sản phẩm |
| `tables.getById(id)` | `GET /tables/{id}` | `apiService.js` chỉ có `getAll` |
| `tables.patch(id, data)` | `PATCH /tables/{id}` | `apiService.js` chỉ có `getAll` |
| `tableTypes.*` | `GET/PATCH /tableTypes` | Nhóm này hoàn toàn không có trong `apiService.js` |

**Cách dùng trong AdminPage components:**
```js
// Đổi import từ:
import api from '../../services/apiService';

// Thành:
import adminApi from '../../services/adminApiService';
```

*Cập nhật lần cuối: 2026-05-27*

---

## [2026-05-27 #4] – Fix layout sơ đồ bàn Admin: dùng đúng matrix từ ReservationPage

### Vấn đề

Trang `/admin/reservations` hiển thị toàn bộ bàn xếp thành **1 cột dọc** thay vì lưới 2D như trang `/reservation` của khách.

**Nguyên nhân gốc (2 lỗi kết hợp):**

| # | Lỗi | Chi tiết |
|---|---|---|
| 1 | Class CSS thiếu | JSX dùng `.admin-res-seat-grid` nhưng class này **không tồn tại** trong `AdminReservationManagement.css` — chỉ có `.admin-res-table-grid` không được dùng → container không có `display: grid` → các seat xếp thành 1 cột |
| 2 | Render flat list | `filteredTables.map()` render bàn theo thứ tự sort thay vì theo ma trận vị trí — không có cấu trúc hàng/cột |

---

### Frontend (`test_anti/`)

#### `src/pages/AdminPage/AdminReservationManagement.jsx` _(chỉnh sửa lớn)_

**Thêm layout constants** (copy y chang từ `ReservationPage.jsx`):
```js
const MAIN_HALL_ROWS = [  // 4 hàng × 8 cột, N-01..N-09, S-01..S-04
  [null, 'N-01', null, 'N-02', null, 'N-03', null, 'N-04'],
  [null, null,   'N-05', null, 'N-06', null, 'N-07', null],
  [null, 'N-08', null,  'N-09', null, 'S-01', null],
  [null, null,   'S-02', null, 'S-03', null, 'S-04', null],
];
const VIP_LEFT_COL   = ['V-01', 'V-02', 'V-03', 'V-04'];
const VIP_RIGHT_ROWS = [
  [null, null, null, 'S-05', null, null, null],
  [null, null, null, 'V-05', 'V-06', null, null],
];
const VIP_SMALL_SET = new Set(['V-05', 'V-06']);
const HALL_TABS = [{ key: 'main', label: 'Main Hall' }, { key: 'vip', label: 'VIP Hall' }];
```

**Đổi hall tabs:** từ filter theo `tableType.name` (STANDARD/SPECIAL/VIP) → cố định `'main'` / `'vip'` — giống trang user.

**Thêm `tableByName` useMemo:** `{ tableName → tableEntity }` để tra O(1) khi render matrix thay vì `filteredTables.map()`.

**Thay toàn bộ floor render:**
- `activeHall === 'main'` → duyệt `MAIN_HALL_ROWS`, ô `null` render `<div className="rmap-empty" />`, ô có tên → `<AdminFloorSeat />`
- `activeHall === 'vip'` → `rmap-wrapper` với cột trái `rmap-left` (V-01..V-04) + lưới phải `rmap-right` (S-05, V-05/V-06 bordered)

**Import CSS từ ReservationPage:**
```js
import '../../pages/ReservationPage.css';
```
Để dùng `mhall-wrapper`, `mhall-row`, `rmap-*` classes mà không cần duplicate.

**Xóa `filteredTables` useMemo** — không còn dùng cho floor render. Stat "Bàn đang hiển thị" → "Tổng bàn" dùng `tables.length`.

**Fix `AdminTableDetailModal`:** Component này được import nhưng file không tồn tại → gây lỗi build. Thay bằng `ReservationDetailModal` (đã có trong cùng file). Click bàn → mở chi tiết reservation đang gắn với bàn đó (nếu có).

#### `src/pages/AdminPage/AdminReservationManagement.css` _(chỉnh sửa)_

**Thêm `.admin-res-seat-grid`** (fix lỗi #1):
```css
.admin-res-seat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 88px));
  gap: 16px 20px;
  justify-content: center;
  padding: 8px 0;
}
```
Class này không còn được dùng sau khi chuyển sang matrix render, nhưng được giữ để tránh regression nếu có code khác tham chiếu đến.

*Cập nhật lần cuối: 2026-05-27*

---

## [2026-05-27 #5] – Fix modal chi tiết bàn trong Admin không hiển thị + cải thiện kiểm tra conflict

### Vấn đề

Nhấn vào bàn bất kỳ trong sơ đồ `/admin/reservations` không có phản ứng gì — `AdminTableDetailModal` không xuất hiện.

**Nguyên nhân gốc (3 lỗi kết hợp):**

| # | File | Lỗi | Hậu quả |
|---|---|---|---|
| 1 | `AdminReservationManagement.jsx` | `AdminTableDetailModal` **không được import** dù đã có file | Build không báo lỗi (chưa dùng), modal không bao giờ render |
| 2 | `AdminReservationManagement.jsx` | Điều kiện render: `tableDetailModal.open && tableDetailModal.reservation &&` | Khi click bàn trống (không có reservation), `reservation = null` → điều kiện falsy → modal không hiện dù `open = true` |
| 3 | `AdminReservationManagement.jsx` → `StatusChangeModal` | Gọi `api.reservations.updateStatus(...)` — method **không tồn tại** trong `apiService.js` | Đổi trạng thái trong modal sẽ throw `TypeError: api.reservations.updateStatus is not a function` |

---

### Frontend (`test_anti/`)

#### `src/pages/AdminPage/AdminReservationManagement.jsx` _(chỉnh sửa)_

- **Thêm** import `AdminTableDetailModal` từ `../../components/AdminTableDetailModal`
- **Sửa** điều kiện render: `tableDetailModal.open && tableDetailModal.reservation` → `tableDetailModal.open && tableDetailModal.table`
  - Bàn trống (không có reservation) vẫn mở được modal để xem timeline và form đặt bàn walk-in
- **Thay** `<ReservationDetailModal>` bằng `<AdminTableDetailModal>` trong nhánh `tableDetailModal`:
  ```jsx
  <AdminTableDetailModal
    table={tableDetailModal.table}
    allReservations={reservations}
    onClose={...}
    onChangeStatus={(res) => { ... setStatusModal({ open: true, reservation: res }) }}
    onReservationCreated={fetchReservations}
  />
  ```
- **Sửa** `api.reservations.updateStatus(id, { reservationStatus })` → `api.reservations.changeStatus(id, status)`
  - `changeStatus` là method đúng trong `apiService.js` với signature `(id, status: string)`

#### `src/components/AdminTableDetailModal.jsx` _(chỉnh sửa)_

**Phân biệt reservation active / terminal trên timeline:**

- **Thêm** hằng `ACTIVE_STATUSES = new Set(['PENDING', 'CONFIRMED', 'ARRIVED'])`
- **Sửa** render slot trên timeline: chỉ vẽ `activeDayReservations` (PENDING/CONFIRMED/ARRIVED) — reservation COMPLETED/CANCELLED/NO_SHOW/EXPIRED **không hiện** để tránh nhầm lẫn
- **Sửa** tab "Reservation" bên phải: chỉ liệt kê và đếm reservation active — terminal không xuất hiện trong danh sách

**Thêm kiểm tra conflict cho form đặt bàn walk-in:**

- **Thêm** `activeDayReservations` useMemo — lọc `dayReservations` chỉ giữ lại status PENDING/CONFIRMED/ARRIVED
- **Thêm** `hasConflict` useMemo — `true` khi preview slot (bookTime + bookDuration) đè lên bất kỳ reservation active nào theo công thức `previewStart < resEnd && previewEnd > resStart`
- **Thêm** banner cảnh báo màu cam ⚠ trong form hiện khi `hasConflict = true`, đặt ngay trước nút submit
  - Admin vẫn có thể bấm submit; BE sẽ trả `RESERVATION_TABLE_CONFLICT` nếu thực sự trùng giờ

**Sửa UX sau khi đặt bàn thành công:**

- **Sửa** nút "Đóng" trong màn hình success: trước đây gọi `onClose()` → đóng toàn bộ modal; nay gọi `resetBookForm()` → xóa thông báo thành công và reset form, modal vẫn mở
- **Xóa** nút "Đặt thêm" (chức năng trùng với nút "Đóng" mới)

*Cập nhật lần cuối: 2026-05-27*

---

---

## [2026-05-28] – Server-side Pagination + About layout fix

### Backend (`restaurant/`)

#### `repositories/ProductRepository.java`
- **Sửa:** Đổi `CrudRepository` → `JpaRepository` (superset, không mất method nào cũ)
  - `JpaRepository` cung cấp thêm `findAll(Pageable)` → Spring tự sinh SQL `LIMIT/OFFSET`
- **Thêm:** Overload `findByCategory_CategoryId(UUID id, Pageable pageable)` bên cạnh method cũ trả `List`

#### `services/ProductService.java`
- **Thêm:** Method `Page<ProductEntity> findAllPaged(int page, int size)` — lấy toàn bộ sản phẩm theo trang
- **Thêm:** Method `Page<ProductEntity> findByCategoryPaged(UUID categoryId, int page, int size)` — lọc theo category + phân trang

#### `services/impl/ProductServiceImpl.java`
- **Thêm:** Implement `findAllPaged` dùng `PageRequest.of(page, size)`
- **Thêm:** Implement `findByCategoryPaged` dùng `PageRequest.of(page, size)` + kiểm tra category tồn tại

#### `controller/ProductController.java`
- **Sửa:** `GET /products` — nhận thêm `?page=0&size=12` (default: page=0, size=1000), trả `Page<ProductDto>` thay vì `List<ProductDto>`; code cũ comment lại
- **Sửa:** `GET /products/category/{categoryId}` — tương tự, trả `ApiResponse<Page<ProductDto>>`; code cũ (trả `List` thẳng không có `ApiResponse` wrapper) comment lại
- **Lưu ý:** Khi FE gọi không có param → default size=1000, hiệu quả như "lấy tất cả" → backward compat

---

### Frontend (`test_anti/`)

#### `src/services/apiService.js`
- **Sửa:** `products.getAll()` — giữ nguyên signature, nhưng nội bộ extract `data?.content ?? data` để backward compat với code cũ (admin, homepage) khi BE đã đổi sang trả `Page` object
- **Sửa:** `products.getByCategory(categoryId)` — tương tự, tự extract `.content`
- **Thêm:** `products.getAllPaged(page, size)` — gọi `GET /products?page=&size=`, trả về Page object đầy đủ `{ content, totalPages, totalElements, ... }`
- **Thêm:** `products.getByCategoryPaged(categoryId, page, size)` — gọi `GET /products/category/{id}?page=&size=`

#### `src/App.jsx` — `MenuPageRoute`
- **Thêm:** State `totalPages` (nhận từ BE, thay cho tính toán ở FE)
- **Sửa:** Fetch products dùng `getAllPaged` / `getByCategoryPaged`, extract `data.content` và `data.totalPages`
- **Sửa:** Thêm `page` vào dependency array của fetch useEffect — đổi trang URL → tự động fetch trang mới từ BE
- **Comment out:** 3 dòng client-side pagination cũ (`totalPages` tính từ length, `startIndex`, `pagedItems = slice(...)`)
- **Fix bug:** Chuyển khai báo `ITEMS_PER_PAGE` và `page` lên **trước** `useEffect` — tránh TDZ ReferenceError khi dependency array `[..., page]` được evaluate ngay lúc `useEffect()` gọi

#### `src/pages/HomePage.css`
- **Thêm:** CSS cho `.about-inner` — `display: grid; grid-template-columns: 1fr 1fr; gap: 64px` — khớp layout với `.story-inner` (side-by-side thay vì stack dọc)
- **Sửa:** `.about-image` height 400px → 420px (đồng nhất với `story-image`)
- **Sửa:** `.about-image-badge` vị trí từ `bottom-left` → `bottom-right` cho phù hợp layout 2 cột

---

## [2026-05-28] – UI/UX: Menu, ProfilePage, HomePage

### Frontend (`test_anti/`)

#### `src/App.jsx` + `src/App.css`
- **Thêm:** URL-based pagination cho trang Menu — dùng `useSearchParams` để đồng bộ số trang vào URL (`/menu?page=2`)
- **Thêm:** Skeleton loading (shimmer) cho lưới sản phẩm — hiển thị 12 skeleton cards ngay lập tức thay vì text "Đang tải..."
- **Cải thiện:** Style pagination — nút pill-shape, màu xanh theme, nút `‹ ›` tách biệt với class `pg-arrow`
- **Xoá:** Duplicate `@media (max-width: 480px)` block cho `.floating-cart-btn`
- **Thêm:** Responsive cho pagination ở màn ≤ 480px (nút nhỏ hơn, gap hẹp hơn)

#### `src/pages/ProfilePage.jsx` + `ProfilePage.css`
- **Thêm:** Tab **Đánh giá** (icon ngôi sao) vào ProfilePage
- **Thêm:** Component `ReviewTab` — UI viết / xem / sửa / xóa đánh giá (local state, chưa nối BE)
  - Form: chọn sao (1–5), tiêu đề, textarea (đếm ký tự)
  - Hiển thị đánh giá đã viết với nút **Sửa** và **Xóa** (có confirm dialog)
- **Sửa responsive:** `.prof-detail-table-name` giảm font-size 28px → 20px trên mobile
- **Sửa responsive:** `.prof-detail-meta-row` chuyển thành column trên mobile
- **Thêm responsive:** `.rev-card-header` wrap, `.rev-actions` căn phải, star size tăng trên cảm ứng

#### `src/pages/HomePage.jsx` + `HomePage.css`
- **Thêm:** Component `SigCardSkeleton` — skeleton loading cho section "Signature Selection" (4 cards, shimmer animation khớp tỉ lệ ảnh `padding-top: 72%`)
- **Sửa:** `signatureDishes` khởi tạo `[]` + state `loadingDishes` thay vì dùng fallback tĩnh ngay từ đầu; fallback vẫn được dùng khi API lỗi

---

## [2026-05-28 #2] – Fix bug "The given id must not be null" khi tạo Review

### Backend (`restaurant/`)

#### `services/impl/ReviewServiceImpl.java`
- **Fix** `createReview()`: xóa dòng `if(reviewRepository.existsById(reviewEntity.getReviewId()))` — khi tạo mới, `reviewId` luôn `null` do dùng `@GeneratedValue(UUID)`, gọi `existsById(null)` khiến JPA throw `IllegalArgumentException: The given id must not be null`
- **Nguyên nhân gốc:** Code cũ kiểm tra trùng ID trước khi save, nhưng ID chưa tồn tại ở thời điểm đó nên check này không có ý nghĩa và gây crash

---

## [2026-05-28] – Kết nối tính năng Đánh giá (Review) với API thật

### Tổng quan

Review là đánh giá **về quán nói chung** (không gắn với món ăn cụ thể). Mỗi user có tối đa 1 review. Backend đã có khung CRUD cơ bản nhưng thiếu field `rating`, thiếu query theo user và thiếu endpoint lấy review của người đang đăng nhập. Frontend hoàn toàn dùng local state (mất khi reload). Session này bổ sung toàn bộ phần còn thiếu.

---

### Backend (`restaurant/`)

#### `domain/entities/ReviewEntity.java`
- **Thêm** field `Integer rating` (cột `rating` trong DB)
  - `ddl-auto=update` sẽ tự thêm cột khi restart, không cần migration thủ công

#### `domain/dto/ReviewDto.java`
- **Thêm** field `Integer rating` với validation `@Min(1)` / `@Max(5)`, message `REVIEW_RATING_INVALID`
- **Xóa** import thừa (`ProductEntity`, `jakarta.persistence.*`)
- **Lưu ý:** `rating` nullable khi PATCH chỉ cập nhật title/comment

#### `repositories/ReviewRepository.java`
- **Thêm** `findByUserEntity(UserEntity userEntity)` → dùng cho `GET /reviews/my`

#### `services/ReviewService.java`
- **Thêm** method signature `List<ReviewEntity> getMyReviews()`

#### `services/impl/ReviewServiceImpl.java`
- **Thêm** `getMyReviews()`: lấy username từ `SecurityContextHolder` → tra `UserRepository` → gọi `findByUserEntity()`
- **Sửa** `partialUpdate()`: bổ sung update field `rating` (trước chỉ update title/comment/imageUrl)

#### `controller/ReviewController.java`
- **Thêm** `GET /reviews/my` — yêu cầu JWT, `@PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")`
  - Trả về `List<ReviewDto>` của user đang đăng nhập
  - Đặt trước `GET /reviews/{reviewId}` để Spring MVC ưu tiên đường dẫn cụ thể

---

### Frontend (`test_anti/`)

#### `src/services/apiService.js`
- **Sửa** `reviews.create(data)`: đổi từ `POST /reviews/products/{id}/users/{id}` (endpoint không tồn tại) → `POST /reviews` với body `{ title, comment, rating }`
- **Thêm** `reviews.getMy()` → `GET /reviews/my`
- **Xóa** `reviews.update()` (PUT — endpoint bị comment out ở BE) và `reviews.getByProduct()` (endpoint không tồn tại)

#### `src/pages/ProfilePage.jsx` – `ReviewTab`
- **Thêm** `useEffect` khi mount: gọi `api.reviews.getMy()` → load review đầu tiên vào state (nếu có); `catch` bỏ qua 401 (chưa đăng nhập)
- **Sửa** `handleSubmit`:
  - Khi tạo mới: gọi `api.reviews.create({ title, comment, rating })`
  - Khi chỉnh sửa: gọi `api.reviews.patch(review.reviewId, { title, comment, rating })`
  - Cả hai: dùng kết quả trả về từ BE để cập nhật state (không dùng local form data)
- **Sửa** `handleDelete`: gọi `api.reviews.delete(review.reviewId)` trước khi xóa state
- **Thêm** state `loading` / `submitting` / `error`:
  - `loading`: hiện "Đang tải..." khi mount
  - `submitting`: disabled nút + đổi label thành "Đang gửi..." / "Đang xóa..."
  - `error`: hiện inline dưới form khi API thất bại
- **Sửa** nút Sửa/Xóa: thêm `disabled={submitting}` để tránh double-submit

---

## [2026-05-28 #3] – HomePage: lấy Reviews từ DB thay vì placeholder

### Frontend (`test_anti/`)

#### `src/pages/HomePage.jsx`
- **Đổi tên** `reviews` (const tĩnh) → `FALLBACK_REVIEWS` — giữ lại làm dữ liệu dự phòng khi API lỗi hoặc chưa có review nào
- **Thêm** state `reviews` (khởi tạo từ `FALLBACK_REVIEWS`) + `loadingReviews`
- **Thêm** `useEffect` fetch `api.reviews.getAll()` khi mount:
  - Thành công và có data → map `{ reviewId, userDto, rating, comment }` → `{ id, name, rating, text }` rồi set state
    - `name`: ưu tiên `userDto.displayName`, fallback `userDto.userName`, fallback `'Khách hàng'`
    - `text`: bọc comment trong dấu ngoặc kép
  - Lỗi → giữ nguyên `FALLBACK_REVIEWS`, không crash
- **Thêm** skeleton loading (3 card shimmer) khi `loadingReviews = true`
- **Sửa** render card: dùng `r.rating` thay `r.stars` (field cũ của placeholder)

---

## [2026-05-28 #4] – Fix ReviewMapper không map userEntity → userDto

### Backend (`restaurant/`)

#### `mapper/ReviewMapper.java`
- **Fix** thêm `@Mapping(source = "userEntity", target = "userDto")` trên `mapTo()` và `@Mapping(source = "userDto", target = "userEntity")` trên `mapFrom()`
- **Thêm** `uses = {UserMapper.class}` vào `@Mapper` để MapStruct biết dùng `UserMapper` khi convert `UserEntity ↔ UserDto`
- **Nguyên nhân gốc:** `ReviewMapper` là MapStruct interface — MapStruct generate implementation lúc compile. File `mapper/Impl/ReviewMapperImpl.java` (viết tay, dùng ModelMapper) không bao giờ được Spring inject vào `ReviewController`. Thiếu `@Mapping` khiến MapStruct bỏ qua field `userEntity` → `userDto` luôn `null` → FE fallback hiển thị "Khách hàng"

#### `mapper/Impl/ReviewMapperImpl.java`
- **Revert** về code gốc — file này không được dùng (MapStruct generate implementation riêng tại `target/`)


*Cập nhật lần cuối: 2026-05-28*
---

## [2026-05-29] – Fix menu không hiển thị khi chưa đăng nhập + kết nối API chỉnh sửa hồ sơ

### Backend (`restaurant/`)

#### `configuration/SecurityConfig.java`
- **Fix** `PUBLIC_UNAUTHORIZE_ENDPOINT`: thêm các pattern còn thiếu vào danh sách GET public
  - `"/categories"` — danh sách danh mục
  - `"/products/category/*"` — sản phẩm theo danh mục (có phân trang)
  - `"/products/*"` — chi tiết sản phẩm theo ID
  - `"/reviews"` — danh sách đánh giá (hiển thị ở Homepage)
  - `"/reviews/*"` — chi tiết đánh giá theo ID
- **Nguyên nhân gốc:** Chỉ có `/products` được khai báo public. Các endpoint còn lại trả `401` với khách chưa đăng nhập → trang Menu chỉ hiện tab "Tất cả", không load được danh mục, sản phẩm theo category, chi tiết món; Homepage không hiện reviews
- **Thêm** comment giải thích pattern matching của `requestMatchers`

#### `controller/ProductController.java`
- **Comment out** `@PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")` trên `GET /products/category/{categoryId}`
- **Nguyên nhân gốc:** `@PreAuthorize` chạy SAU SecurityConfig filter — dù đã `permitAll()` trong SecurityConfig, annotation này vẫn từ chối request không có role, trả về `{"code":1007,"message":"You do not have that permission"}`. Hai GET endpoint kia (`/products`, `/products/{id}`) đã comment out `@PreAuthorize` từ trước nên không bị ảnh hưởng

---

### Frontend (`test_anti/`)

#### `src/services/apiService.js`
- **Thêm** `users.update(data)` → `PATCH /users` — cập nhật thông tin cá nhân (`displayName`, `email`, `phone`)

#### `src/pages/ProfilePage.jsx` — `EditProfileModal`
- **Fix** `handleSave`: bỏ comment `// TODO`, gọi `api.users.update({ displayName, email, phone })` thật
- **Sửa** dùng kết quả trả về từ BE (`updated`) để cập nhật state thay vì dùng local form data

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

## [2026-05-29 #6] – Fix Admin Panel: routing thiếu, crash giao dịch, danh sách user rỗng

### Frontend (`test_anti/`)

#### `src/App.jsx`
- **Thêm** import `AdminTransactionManagement` từ `./pages/AdminPage/AdminTransactionManagement`
- **Thêm** route `/admin/transactions` → `<AdminTransactionManagement />` bọc trong `<AdminShell>` — tab "Giao dịch" trong thanh nav admin trước đây dẫn đến 404
- **Dời** route `/admin/orders` vào đúng khối admin (trước đó đặt lạc trước comment `{/* Admin routes */}`, thụt lề sai)

#### `src/services/apiService.js`
- **Thêm** `transactions.getAll(page, size)` → `GET /transactions?page=&size=` — giải quyết lỗi crash `TypeError: api.transactions.getAll is not a function` khi mở `/admin/transactions`
- **Sửa** `users.update(data)` → `users.update(userId, data)` — signature cũ chỉ nhận 1 tham số, khiến component gọi `update(user.id, payload)` sẽ gửi `user.id` (string) lên BE thay vì payload thực

#### `src/pages/AdminPage/AdminUserManagement.jsx`
- **Sửa** `loadUsers`: đổi `api.users.getAll(page, size)` → `api.users.getAll()` — BE endpoint `GET /users` trả về plain `List<UserDto>` (không có phân trang server-side), các tham số page/size bị ignore hoàn toàn
- **Sửa** parse response: đổi `response?.content ?? []` → `Array.isArray(response) ? response : (response?.content ?? [])` — khi BE trả về array thẳng thì `response.content` là `undefined`, dẫn đến danh sách user luôn rỗng dù API thành công

**Nguyên nhân gốc lỗi danh sách user rỗng:** Component giả định BE trả về `Page<UserDto>` (có field `.content`) nhưng `GET /users` trả về `List<UserDto>` thẳng. `response?.content` luôn `undefined` → `content = []` → không hiển thị user nào dù API call thành công.

**Lưu ý:** `transactions.getAll` phụ thuộc vào endpoint `GET /transactions` chưa tồn tại trên BE. Trang "Giao dịch" Admin sẽ hiện thông báo lỗi thay vì crash — khi BE bổ sung endpoint đó thì hoạt động tự động.

---



## [2026-05-29 #2] – FoodDetail: xóa reviews, thêm gợi ý món; HomePage: xóa rating; ProfilePage: tab lịch sử đặt món nối với reservation

### Frontend (`test_anti/`)

#### `src/components/FoodDetail.jsx`
- **Xóa** toàn bộ phần đánh giá (`Customer Reviews`, `Rating Summary Card`, `StarDisplay`, `mapReview`)
- **Xóa** rating pill trong info header (giá trị luôn là fallback 4.8 vì sản phẩm không có field `rating` từ BE)
- **Thêm** section **"Gợi ý món"** thay thế phần dưới:
  - Hiển thị tối đa 4 card dạng sig-card (giống Signature Selection ở HomePage)
  - Mỗi card: ảnh (padding-top 72%), tên, mô tả (clamp 2 dòng), giá VND, tag "Hết hàng" nếu `OUT_OF_STOCK`
  - Click vào card → điều hướng đến trang chi tiết món đó
  - Không hiển thị section nếu `suggestedItems` rỗng
- **Thay đổi props:** bỏ `reviews`, `onViewAllReviews`; thêm `suggestedItems = []`, `onSuggestedClick`

#### `src/components/FoodDetail.css`
- **Xóa** toàn bộ CSS của reviews và rating summary (`.reviews-section`, `.review-card`, `.rating-summary-card`, `.rating-bars`, `.bar-*`, v.v.)
- **Xóa** `.detail-bottom` grid layout (không còn 2 cột)
- **Thêm** `.suggested-section`, `.suggested-header`, `.suggested-eyebrow`, `.suggested-title`
- **Thêm** `.suggested-grid` — 4 cột trên desktop, 2 cột trên tablet/mobile
- **Thêm** các class card `.fd-sig-card`, `.fd-sig-img-wrap`, `.fd-sig-img`, `.fd-sig-tag`, `.fd-sig-body`, `.fd-sig-name`, `.fd-sig-desc`, `.fd-sig-price` — sao chép visual từ `.sig-card` của HomePage

#### `src/App.jsx` — `DetailPageRoute`
- **Thay** state `reviews` → `suggestedItems`
- **Xóa** bước fetch `api.reviews.getByProduct(itemId)`
- **Thêm** logic fetch suggested items:
  - Gọi song song `api.products.getByCategory(categoryId)` + `api.products.getAll()`
  - Ưu tiên fill từ cùng category trước (loại trừ món hiện tại)
  - Nếu chưa đủ 4 → fill thêm từ `getAll()` cho đủ 4 món
  - `categoryId` lấy từ `p.category?.categoryId` trong response `getById`
- **Cập nhật** props truyền vào `<FoodDetail>`: bỏ `reviews`, `onViewAllReviews`; thêm `suggestedItems`, `onSuggestedClick={(id) => navigate('/menu/${id}')}`

---

#### `src/pages/HomePage.jsx`
- **Xóa** phần hiển thị rating (`sig-card-rating` div với icon sao và số điểm) khỏi mỗi sig-card trong "Signature Selection"
- **Xóa** field `rating: item.rating ?? 4.5` khỏi `mapMenuDish()`

#### `src/pages/HomePage.css`
- **Xóa** CSS class `.sig-card-rating`

---

#### `src/pages/ProfilePage.jsx`
- **Thêm** import `useMemo`
- **Mở rộng** `STATUS_CONFIG`: bổ sung các trạng thái còn thiếu
  - Reservation: `ARRIVED` (tím), `NO_SHOW` (xám)
  - Order: `PREPARE` (xanh dương), `AWAITING_PAYMENT` (cam), `PAID` (xanh lá)
- **Thêm** component `OrderHistoryTab`:
  - Fetch song song `api.orders.getMy()` + `api.reservations.getMyReservations()`
  - Build `resMap: { tableId → reservation }` bằng `useMemo` — ưu tiên status COMPLETED > ARRIVED > CONFIRMED > PENDING
  - Mỗi order card hiển thị:
    - Tên bàn + badge trạng thái order
    - Mã đơn rút gọn `#XXXXXXXX`
    - Preview 2 món đầu (tên × số lượng · giá) + "+X món khác"
    - Tổng cộng
    - **Dòng nối màu xanh lá** nếu tìm thấy reservation cùng tableId: ngày giờ đặt bàn · số khách · badge trạng thái reservation
- **Thêm** tab button "Lịch sử đặt món" (icon túi mua hàng) vào thanh tabs
- **Thêm** section render `activeTab === 'orders'` gọi `<OrderHistoryTab />`

#### `src/pages/ProfilePage.css`
- **Thêm** CSS cho order history: `.prof-order-list`, `.prof-order-card` (hover shadow), `.prof-order-header`, `.prof-order-title-row`, `.prof-order-table`, `.prof-order-id`, `.prof-order-items` (nền xám nhạt), `.prof-order-item-row`, `.prof-order-item-name`, `.prof-order-item-qty`, `.prof-order-item-price`, `.prof-order-extra`, `.prof-order-total`, `.prof-order-res-link` (nền xanh lá nhạt, border xanh), `.prof-order-res-text`

## [2026-05-29 #3] – ProfilePage: gộp tab "Lịch sử đặt món" vào "Lịch sử đặt bàn", hiển thị đơn trong modal Chi tiết

### Frontend (`test_anti/`)

#### `src/pages/ProfilePage.jsx`
- **Xóa** tab "Lịch sử đặt món" (button `tab-orders` và block render `activeTab === 'orders'`)
- **Xóa** component `OrderHistoryTab` (không còn dùng)
- **Sửa** `useEffect` của tab history: fetch song song `api.reservations.getMyReservations()` + `api.orders.getMy()` thay vì chỉ fetch reservations
- **Thêm** state `orders` + `detailOrders` vào `ProfilePage`
- **Thêm** `orderMap` useMemo: map `tableId → Order[]` để tìm đơn liên kết với mỗi reservation
- **Sửa** nút "Chi tiết": gọi `setDetailRes(res)` + `setDetailOrders(linkedOrders)` → truyền orders vào modal
- **Sửa** `<ReservationDetailModal>`: thêm prop `orders` và reset `detailOrders` khi đóng

#### `src/pages/ProfilePage.jsx` – `ReservationDetailModal`
- **Thêm** prop `orders = []` thay vì đọc từ `res.orders` (field này luôn rỗng vì API reservation không trả về orders)
- **Sửa** section "DANH SÁCH MÓN ĐÃ ĐẶT": render theo danh sách `orders` prop:
  - Mỗi đơn (`prof-detail-order-block`) hiển thị: mã đơn rút gọn `#XXXXXXXX`, badge trạng thái, tổng tiền (căn phải), bảng món (STT / Tên / SL)
  - Nhiều đơn → nhiều block, phân tách bằng `border-bottom`
  - Chưa có đơn → "Không có đơn đặt món nào."

#### `src/pages/ProfilePage.css`
- **Thêm** `.prof-detail-order-block`, `.prof-detail-order-meta`, `.prof-detail-order-id`, `.prof-detail-order-total` cho layout đơn hàng trong modal
- **Xóa** CSS inline-card cũ: `.prof-res-orders-wrap`, `.prof-res-order-card`, `.prof-res-order-*` (không còn dùng)
- **Revert** `flex-wrap: wrap` trên `.prof-res-card` (chỉ giữ ở media query mobile)

---

## [2026-05-29 #4] – Fix lỗi compile: ReservationRepository & ReservationService

### Backend (`restaurant/`)

#### `repositories/ReservationRepository.java`
- **Giữ nguyên** `extends CrudRepository<ReservationEntity, UUID>` (không đổi sang JpaRepository)

#### `services/ReservationService.java`
- **Thêm** method signature `Page<ReservationEntity> findAllPaged(int page, int size)` vào interface
- **Thêm** import `org.springframework.data.domain.Page`
- **Nguyên nhân:** `ReservationServiceImpl` đã có implement `findAllPaged` với `@Override` nhưng method này chưa khai báo trong interface → lỗi "method does not override or implement a method from a supertype"

#### `services/impl/ReservationServiceImpl.java`
- **Sửa** `findAll()`: đổi `return reservationRepository.findAll()` → wrap bằng `StreamSupport.stream(...).collect(Collectors.toList())` vì `CrudRepository.findAll()` trả `Iterable<T>`, không phải `List<T>`
- **Sửa** `findAllPaged()`: thay `reservationRepository.findAll(PageRequest)` (không tồn tại trong `CrudRepository`) bằng in-memory pagination dùng `StreamSupport` + sort theo `startTime` DESC + `PageImpl`
- **Thêm** import: `PageImpl`, `ArrayList`, `Comparator`, `Collectors`

---

---

## [2026-05-29 #5] – Fix lỗi validation: @NotBlank dùng sai kiểu dữ liệu

### Backend (`restaurant/`)

#### `domain/dto/IngredientDto.java`
- **Sửa** `@NotBlank` → `@NotNull` trên field `Double quantity`
- **Thêm** import `jakarta.validation.constraints.NotNull`
- **Xóa** import thừa `jakarta.persistence.*` (không dùng trong DTO)

#### `domain/dto/ProductDto.java`
- **Sửa** `@NotBlank` → `@NotNull` trên `ProductUnit unitName` (enum)
- **Sửa** `@NotBlank` → `@NotNull` trên `ProductStatus status` (enum)
- **Sửa** `@NotBlank` → `@NotNull` trên `Long price`
- **Sửa** `@NotBlank` → `@NotEmpty` trên `List<ProductIngredientDto> productIngredients`
- **Thêm** import `jakarta.validation.constraints.NotEmpty`, `jakarta.validation.constraints.NotNull`

**Nguyên nhân:** `@NotBlank` chỉ hợp lệ cho kiểu `String` (kiểm tra không null và không toàn khoảng trắng). Dùng trên `Double`, `Long`, enum, hoặc `List` sẽ gây lỗi runtime `HV000030: No validator could be found for constraint 'jakarta.validation.constraints.NotBlank'`. Các field không phải String phải dùng `@NotNull` (kiểm tra khác null) hoặc `@NotEmpty` (kiểm tra collection không rỗng).

---

*Cập nhật lần cuối: 2026-05-29*

---

## [2026-05-30] – Tích hợp Cloudinary upload ảnh: Admin Menu, Profile, Admin User

### Tổng quan

Kết nối toàn bộ luồng upload ảnh lên Cloudinary (`POST /upload/image`) vào 3 điểm trên giao diện:
1. **Admin Menu Management** – upload ảnh sản phẩm khi tạo/sửa món
2. **Profile Page** – đổi ảnh đại diện (avatar) của user
3. **Admin User Management** – admin đổi avatar khi chỉnh sửa tài khoản

---

### Backend (`restaurant/`)

#### `configuration/CloudinaryConfig.java`
- **Sửa** package: `com.project.restaurant.configuration` (trước đó file nằm nhầm trong thư mục `config/` với package sai → Spring không scan được bean `Cloudinary`)

#### `domain/dto/UserDto.java`
- **Thêm** field `String avatarUrl` (nullable, không validation) → cho phép `PATCH /users` nhận và trả về URL ảnh đại diện

#### `services/impl/UserServiceImpl.java`
- **Thêm** vào `partialUpdate()`:
  ```java
  Optional.ofNullable(userEntity.getAvatarUrl())
          .ifPresent(user::setAvatarUrl);
  ```
  → `PATCH /users` giờ có thể cập nhật `avatarUrl` cùng với `displayName`, `email`, `phone`

---

### Frontend (`test_anti/`)

#### `src/pages/AdminPage/AdminMenuManagement.jsx`
- **Thêm** state `uploadingImage` và `fileInputRef` vào `DishModal`
- **Thêm** hàm `handleImageFileChange`: gọi `api.uploads.uploadImage(file)` → tự điền URL Cloudinary trả về vào `form.imageUrl`
- **Cập nhật** phần aside ảnh:
  - Thêm nút **"📁 Tải ảnh lên"** (hidden `<input type="file">` phía sau)
  - Giữ ô nhập URL làm fallback
  - Nút disabled + label "Đang tải lên..." trong khi upload

#### `src/pages/ProfilePage.jsx`
- **Thêm** import `useRef`
- **Thêm** state `uploadingAvatar`, ref `avatarFileRef`
- **Thêm** hàm `handleAvatarUpload`:
  1. Gọi `api.uploads.uploadImage(file)` → lấy Cloudinary URL
  2. Gọi `api.users.update({ avatarUrl: url })` → lưu lên BE
  3. `setUser(prev => ({ ...prev, avatarUrl: url }))` → cập nhật UI ngay
- **Cập nhật** avatar area:
  - Hiển thị `<img>` nếu `user.avatarUrl` có giá trị, ngược lại hiện chữ viết tắt
  - Nút 📷 nhỏ góc dưới phải avatar để trigger upload

#### `src/pages/ProfilePage.css`
- **Thêm** `.prof-avatar-wrap` – container `position: relative` bọc avatar + nút upload
- **Thêm** `.prof-avatar-img` – ảnh tròn `object-fit: cover` 100% wrapper
- **Thêm** `.prof-avatar-upload-btn` – nút tròn nhỏ 20×20px, `position: absolute` góc dưới phải

#### `src/pages/AdminPage/AdminUserManagement.jsx`
- **Fix bug:** `handleAvatarFile` trước đây dùng `FileReader.readAsDataURL()` → lưu chuỗi **base64** (vài MB) vào `avatarUrl` → backend không lưu được, ảnh không hiển thị
- **Sửa:** Đổi thành `async`, gọi `api.uploads.uploadImage(file)` → nhận Cloudinary URL → `updateField('avatarUrl', url)`
- **Thêm** state `uploadingAvatar` – nút "Tải lên ảnh mới" disabled + đổi text khi đang upload

*Cập nhật lần cuối: 2026-05-30*

---

## [2026-05-30 #2] – Hiển thị avatar user trên Navbar

### Vấn đề
`currentUser` trong `App.jsx` chỉ chứa `{ username, roles }` decode từ JWT — `avatarUrl` không có trong JWT payload mà chỉ lưu trong DB. Navbar luôn hiển thị chữ viết tắt dù user đã upload ảnh đại diện.

---

### Frontend (`test_anti/`)

#### `src/App.jsx`
- **Thêm** fetch `api.users.getMyInfo()` sau khi set `currentUser`, cả 2 nơi:
  - Lúc **mount** (khôi phục auth từ `localStorage`)
  - Lúc **login thành công** (`handleLoginSuccess`)
- Merge `avatarUrl` vào state: `setCurrentUser(prev => ({ ...prev, avatarUrl: info.avatarUrl || '' }))`
- Không block render hoặc redirect — fetch bất đồng bộ, lỗi được bỏ qua

#### `src/components/Navbar.jsx`
- **Cập nhật** `normalizeUser()`: thêm trường `avatarUrl` từ `currentUser`
- **Thêm** component `Avatar({ avatarUrl, initials, className })`:
  - Có `avatarUrl` → render `<img>` với class `{className}-img`
  - Không có → render chữ viết tắt như cũ
- **Thay** `{initials}` bằng `<Avatar .../>` tại 2 vị trí:
  - Nút user trên navbar (`.nb-avatar`, 32×32px)
  - Avatar trong dropdown menu (`.nb-dd-avatar`, 40×40px)

#### `src/components/Navbar.css`
- **Thêm** `overflow: hidden` vào `.nb-avatar` và `.nb-dd-avatar` (để ảnh không tràn ra ngoài hình tròn)
- **Thêm** `.nb-avatar-img` – ảnh 100%×100%, `object-fit: cover`, `border-radius: 50%`
- **Thêm** `.nb-dd-avatar-img` – tương tự cho avatar trong dropdown

*Cập nhật lần cuối: 2026-05-30*