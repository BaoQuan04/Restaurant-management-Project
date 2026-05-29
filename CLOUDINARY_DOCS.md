# HƯỚNG DẪN VẬN HÀNH & KỸ THUẬT CLOUDINARY

Tài liệu này giải thích chi tiết cơ chế hoạt động, cấu trúc code, cách cấu hình và quy trình vận hành hệ thống lưu trữ hình ảnh Cloudinary trong dự án Restaurant Management (Spring Boot + React).

---

## 1. Cơ Chế Hoạt Động & Vận Hành (Data Flow)

### Luồng Tải Lên (Upload Flow)
Khi người dùng tải lên một hình ảnh (Ảnh món ăn hoặc ảnh đại diện):

```
[Máy Khách (React)]
    │
    ▼ 1. Chọn ảnh và gửi MultipartFile (FormData) qua HTTP POST /api/upload/image
[Spring Boot Backend]
    │
    ▼ 2. Validate định dạng (chỉ nhận image/*) và giới hạn kích thước (tối đa 2MB)
    │
    ▼ 3. Chuyển byte array của ảnh sang Cloudinary qua SDK
[Cloudinary Cloud]
    │
    ▼ 4. Lưu trữ ảnh vào thư mục cấu hình 'restaurant', nén và tối ưu hóa ảnh tự động
    │
    ▼ 5. Trả về thông tin metadata gồm có Secure URL (link https://res.cloudinary.com/...)
[Spring Boot Backend]
    │
    ▼ 6. Trả URL này về dưới dạng JSON response
[Máy Khách (React)]
    │
    ▼ 7. Lưu URL này vào state và gửi lên DB PostgreSQL khi nhấn nút "Lưu" (chỉ lưu URL dài ~100 ký tự)
```

### Luồng Hiển Thị (Rendering Flow)
Khi tải danh sách món ăn hoặc trang cá nhân:
- Trình duyệt kéo dữ liệu JSON chứa đường dẫn URL ảnh từ DB.
- Trình duyệt gọi trực tiếp link ảnh từ máy chủ CDN của Cloudinary. Tải ảnh nhanh nhờ cơ chế phân phối bộ nhớ đệm (Caching CDN) toàn cầu.

---

## 2. Cấu Trúc Thành Phần Kỹ Thuật (System Architecture)

Dịch vụ Cloudinary được xây dựng từ các thành phần sau trong mã nguồn:

### A. Phía Backend (Spring Boot)
1. **Thư viện SDK (`pom.xml`)**:
   Sử dụng thư viện `com.cloudinary:cloudinary-http5` để tối ưu kết nối HTTP client khi giao tiếp với API Cloudinary.
2. **Cấu hình kết nối ([CloudinaryConfig.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/configuration/CloudinaryConfig.java))**:
   - Đọc 3 tham số từ `application.properties`: `cloud-name`, `api-key`, `api-secret`.
   - Tạo ra Bean `@Bean public Cloudinary cloudinary()` để sẵn sàng tiêm (inject) vào các lớp service.
3. **Lớp dịch vụ ([CloudinaryService.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/services/CloudinaryService.java) & [CloudinaryServiceImpl.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/services/impl/CloudinaryServiceImpl.java))**:
   - Thực hiện hàm `uploadFile(MultipartFile file)`.
   - Gọi lệnh `cloudinary.uploader().upload(file.getBytes(), ObjectUtils.asMap("folder", "restaurant"))` để phân loại ảnh vào thư mục `restaurant` trên Cloud.
4. **Bộ điều khiển HTTP ([UploadController.java](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/java/com/project/restaurant/controller/UploadController.java))**:
   - Lắng nghe tại endpoint `POST /upload/image`.
   - Bảo mật: Được bảo vệ bởi Spring Security, chỉ cho phép người dùng có JWT token hợp lệ với vai trò `ADMIN` hoặc `CUSTOMER` gọi API này.

### B. Phía Frontend (React)
1. **API Client (`apiService.js` / `adminApiService.js`)**:
   - Tích hợp hàm `uploads.uploadImage(file)` để tạo ra một đối tượng `FormData`, đính kèm file và gửi request kèm Header `Authorization: Bearer <token>`.
2. **Quản lý Trạng thái UI (State Management)**:
   - Các component `AdminMenuManagement`, `AdminUserManagement` và `ProfilePage` được bổ sung biến `uploading` (`true/false`).
   - Khi `uploading === true`: Nút lưu thay đổi (Xác nhận) và nút chọn ảnh sẽ bị vô hiệu hóa (disabled), tránh trường hợp gửi dữ liệu lên DB khi chưa tải ảnh xong. Đồng thời hiển thị dòng chữ `"Đang tải lên..."` báo hiệu cho người dùng.

---

## 3. Quản Lý Tài Khoản Cloudinary

Bạn có thể thay đổi tài khoản lưu trữ ảnh bằng cách sửa 3 biến cấu hình trong file [application.properties](file:///d:/project/test_connect_anti_test_cart/restaurant/src/main/resources/application.properties):

```properties
cloudinary.cloud-name=tên_cloud_của_bạn
cloudinary.api-key=mã_api_key_của_bạn
cloudinary.api-secret=mã_api_secret_của_bạn
```

### Các Bước Lấy Khóa Mới Trên Cloudinary:
1. Đăng nhập vào trang quản trị Cloudinary Console.
2. Tại màn hình chính (Dashboard), bạn sẽ thấy phần **Product Environment Credentials**.
3. Copy lần lượt **Cloud Name**, **API Key**, và **API Secret** tương ứng dán vào cấu hình trên.

---

## 4. Quản Lý Ảnh Trên Giao Diện Cloudinary (Media Library)

Khi vận hành ứng dụng thực tế:
1. Truy cập vào mục **Media Library** trên trang web Cloudinary.
2. Bạn sẽ thấy một thư mục tên là `restaurant` được tự động khởi tạo.
3. Tất cả các ảnh món ăn hay avatar tải lên từ app sẽ nằm tập trung tại đây. Bạn có thể xóa thủ công hoặc sắp xếp ảnh trực tiếp trên trang quản trị này của Cloudinary nếu cần.

---

## 5. Xử Lý Sự Cố Thường Gặp (Troubleshooting)

### A. Lỗi `400 Bad Request` hoặc "File is empty"
- **Nguyên nhân**: File gửi từ frontend bị thiếu hoặc không đúng định dạng.
- **Khắc phục**: Frontend phải đóng gói file vào `FormData` dưới key chính xác là `'file'` (`formData.append('file', file)`).

### B. Lỗi `500 Internal Server Error` khi Upload
- **Nguyên nhân**:
  - Thông tin cấu hình Cloudinary (`cloud-name`, `api-key`, `api-secret`) bị sai hoặc bị thu hồi trên Dashboard.
  - Thiết bị mất kết nối Internet (không thể gọi API Cloudinary).
- **Khắc phục**: Kiểm tra lại log của Spring Boot backend để xem chi tiết thông báo lỗi từ Cloudinary SDK và xác minh kết nối mạng.

### C. Ảnh tải lên bị mờ hoặc quá nặng
- **Giải pháp**: Cloudinary hỗ trợ tối ưu tự động bằng cách chèn thêm các tham số biến đổi hình ảnh trên URL. Ví dụ, bạn có thể chỉnh sửa hàm hiển thị ảnh ở Frontend để tự động lấy ảnh đã được nén:
  - Thay vì hiển thị URL gốc: `https://res.cloudinary.com/demo/image/upload/sample.jpg`
  - Bạn có thể thêm tham số `/q_auto,f_auto/` để tự động tối ưu chất lượng và định dạng: `https://res.cloudinary.com/demo/image/upload/q_auto,f_auto/sample.jpg`
