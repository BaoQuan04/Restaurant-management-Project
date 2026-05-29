# Hướng dẫn Tích hợp & Kiểm thử Dịch vụ Cloudinary

Tài liệu này hướng dẫn chi tiết về cấu trúc tích hợp Cloudinary và quy trình chạy kiểm thử chất lượng cho dự án Restaurant Management.

---

## 1. Kiến trúc lưu trữ ảnh mới

Thay vì mã hóa ảnh thành chuỗi Base64 dài hàng triệu ký tự để lưu trong PostgreSQL (cột `TEXT`), dự án hiện tại sử dụng **Cloudinary** làm dịch vụ lưu trữ trung gian:

1. **Frontend (React)**: Gửi file ảnh nhị phân trực tiếp lên backend thông qua một API `/upload/image` có định dạng `multipart/form-data`.
2. **Backend (Spring Boot)**: Nhận file, kiểm tra định dạng và kích thước, sau đó đẩy lên Cloudinary qua Cloudinary Java SDK.
3. **Cloudinary**: Lưu trữ tệp tin trên đám mây, nén dung lượng, và trả về đường dẫn URL an toàn (HTTPS).
4. **Database (PostgreSQL)**: Chỉ lưu chuỗi URL của ảnh (khoảng 100 ký tự) thay vì dữ liệu Base64 thô.

---

## 2. Đặc tả API Upload Ảnh

- **Endpoint**: `/api/upload/image`
- **Method**: `POST`
- **Headers**:
  - `Content-Type: multipart/form-data`
  - `Authorization: Bearer <JWT_TOKEN>` (Yêu cầu đăng nhập với quyền ADMIN hoặc CUSTOMER)
- **Request Body (Form Data)**:
  - `file`: Đối tượng file ảnh thực tế (`image/png`, `image/jpeg`, `image/gif`,...).
- **Response (Thành công - `200 OK`)**:
  ```json
  {
    "code": 1000,
    "message": "Thành công",
    "result": "https://res.cloudinary.com/dubauyc0i/image/upload/v1234567/restaurant/example.jpg"
  }
  ```
- **Response (Lỗi - `400 Bad Request`)**:
  - Nếu file rỗng hoặc không đúng định dạng ảnh.
- **Response (Lỗi - `500 Internal Server Error`)**:
  - Nếu có lỗi kết nối hoặc đẩy ảnh lên dịch vụ Cloudinary.

---

## 3. Cách chạy kiểm thử tự động (Unit / Integration Tests)

Bạn có thể chạy toàn bộ các bài test có sẵn trong Spring Boot bằng Maven để đảm bảo cấu trúc dự án vẫn hoạt động tốt:

Chạy lệnh trong thư mục `restaurant`:
```bash
./mvnw.cmd test
```

Các cấu hình test đã được mock đầy đủ các biến môi trường Cloudinary nên bài kiểm thử sẽ khởi chạy nhanh chóng và độc lập.

---

## 4. Các bước chạy kiểm thử thủ công (Manual Verification)

### Bước 1: Khởi chạy dự án
1. Khởi chạy Spring Boot backend:
   ```bash
   cd restaurant
   ./mvnw.cmd spring-boot:run
   ```
2. Khởi chạy React frontend:
   ```bash
   cd test_anti
   npm run dev
   ```

### Bước 2: Thử nghiệm tải ảnh cho Món ăn (Admin)
1. Đăng nhập tài khoản Quản trị viên (`admin` / `admin`).
2. Vào **Quản lý thực đơn**.
3. Chọn một món ăn và nhấn **Thay hình ảnh** hoặc nhấn **Thêm món mới**.
4. Chọn một file ảnh từ máy của bạn (kích thước tối đa 2MB).
5. Quan sát nhãn đổi thành **"Đang tải lên..."** và preview hiển thị ảnh đúng sau khi hoàn thành.
6. Nhấn **Xác nhận** và kiểm tra xem món ăn có hiển thị ảnh mới ngoài danh sách.

### Bước 3: Thử nghiệm tải ảnh Đại diện (Khách hàng / Admin)
1. Truy cập trang **Hồ sơ cá nhân** (khách hàng) hoặc mục sửa thông tin người dùng (admin).
2. Tải ảnh đại diện mới lên.
3. Nhấn **Lưu thay đổi** và tải lại trang để xác nhận ảnh đại diện mới đã được cập nhật thành công từ URL Cloudinary.
