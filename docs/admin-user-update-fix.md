# Sua loi admin cap nhat thong tin khach hang

## Boi canh

Khi vao trang admin va chinh sua thong tin khach hang, frontend bao loi:

```text
api.users.update is not a function
```

Loi nay xay ra o trang quan ly nguoi dung admin khi bam luu thay doi thong tin khach hang.

## Nguyen nhan

Trong `test_anti/src/pages/AdminPage/AdminUserManagement.jsx`, component dang import API tu:

```js
import api from '../../services/apiService';
```

Nhung trong `test_anti/src/services/apiService.js`, object `users` chi co:

```js
register
getMyInfo
getAll
```

Khong co ham `update`, nen khi code goi:

```js
api.users.update(user.id, payload)
```

thi JavaScript bao `api.users.update is not a function`.

Ngoai ra, backend truoc do chi co endpoint:

```http
PATCH /users
```

Endpoint nay cap nhat user dang dang nhap dua tren JWT. Neu admin dung endpoint nay de sua khach hang khac thi se co nguy co cap nhat nham tai khoan admin dang dang nhap, khong phai khach hang duoc chon trong bang.

## Da sua o dau

### 1. Frontend admin dung dung service admin

File:

```text
test_anti/src/pages/AdminPage/AdminUserManagement.jsx
```

Da doi import tu:

```js
import api from '../../services/apiService';
```

thanh:

```js
import api from '../../services/adminApiService';
```

Ly do: `AdminUserManagement` la man hinh admin, nen nen dung `adminApiService.js`. Service nay tap trung cac API danh cho admin nhu users, reservations, products, tables.

### 2. Frontend goi endpoint update user theo id

File:

```text
test_anti/src/services/adminApiService.js
```

Da doi ham update cua `users` tu:

```js
update: (userId, data) => request('PATCH', `/users`, data),
```

thanh:

```js
update: (userId, data) => request('PATCH', `/users/${userId}`, data),
```

Ly do: khi admin sua mot khach hang cu the, request phai mang theo `userId` cua khach hang do. Neu khong co `userId`, backend khong co cach phan biet admin muon sua user nao.

### 3. Backend them endpoint admin update user theo id

File:

```text
restaurant/src/main/java/com/project/restaurant/controller/UserController.java
```

Da them endpoint:

```java
@PreAuthorize("hasAnyRole('ADMIN')")
@PatchMapping(path = "/users/{userId}")
public ResponseEntity<ApiResponse<UserDto>> partialUpdateByAdmin(
        @PathVariable UUID userId,
        @RequestBody UserDto userDto
){
    UserEntity userEntity = userMapper.mapFrom(userDto);
    UserEntity savedUser = userService.partialUpdate(userId, userEntity);

    return new ResponseEntity<>(
            ApiResponse.<UserDto>builder()
                    .code(ErrorCode.SUCCESS.getCode())
                    .message(ErrorCode.SUCCESS.getMessage())
                    .result(userMapper.mapTo(savedUser))
                    .build()
            ,HttpStatus.OK);
}
```

Ly do: admin can endpoint rieng de cap nhat user bat ky theo `userId`. Endpoint cu `PATCH /users` van giu nguyen cho truong hop user tu cap nhat thong tin cua chinh minh.

### 4. Backend them service update theo userId

File:

```text
restaurant/src/main/java/com/project/restaurant/services/UserService.java
```

Da them method:

```java
UserEntity partialUpdate(UUID userId, UserEntity userEntity);
```

File:

```text
restaurant/src/main/java/com/project/restaurant/services/impl/UserServiceImpl.java
```

Da them implementation:

```java
@Override
@PreAuthorize("hasRole('ADMIN')")
public UserEntity partialUpdate(UUID userId, UserEntity userEntity) {
    UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_EXISTED));

    Optional.ofNullable(userEntity.getUserName())
            .ifPresent(user::setUserName);
    Optional.ofNullable(userEntity.getPhone())
            .ifPresent(user::setPhone);
    Optional.ofNullable(userEntity.getEmail())
            .ifPresent(user::setEmail);
    Optional.ofNullable(userEntity.getDisplayName())
            .ifPresent(user::setDisplayName);
    Optional.ofNullable(userEntity.getAvatarUrl())
            .ifPresent(user::setAvatarUrl);

    if(userEntity.getPassword() != null){
        user.setPassword(passwordEncoder.encode(userEntity.getPassword()));
    }

    return userRepository.save(user);
}
```

Ly do:

- Tim user can sua bang `userId` tren URL.
- Chi cap nhat cac field duoc gui len, field nao `null` thi giu nguyen.
- Neu co password moi thi ma hoa bang `passwordEncoder` truoc khi luu.
- Gioi han quyen bang `@PreAuthorize("hasRole('ADMIN')")`.

## Luong chay sau khi sua

1. Admin mo trang quan ly nguoi dung.
2. Frontend load danh sach qua `adminApi.users.getAll()`.
3. Admin bam sua mot khach hang va luu.
4. Frontend goi:

```http
PATCH /api/users/{userId}
```

voi payload dang:

```json
{
  "userName": "customer_username",
  "displayName": "Ten moi",
  "phone": "0123456789",
  "avatarUrl": "...",
  "password": "mat_khau_moi_neu_co"
}
```

5. Backend kiem tra quyen ADMIN, tim user theo `userId`, cap nhat thong tin va tra ve user da update.
6. Frontend normalize user tra ve va cap nhat lai dong trong bang.

## Vi sao khong chi them `update` vao `apiService.js`

Co the them nhanh `users.update` vao `apiService.js` de het loi JavaScript, nhung cach do chua du vi:

- `apiService.js` la service dung chung cho user/customer.
- Endpoint cu `PATCH /users` cap nhat user dang dang nhap, khong phai user duoc admin chon.
- Admin dang sua khach hang can endpoint co `userId` ro rang de tranh cap nhat nham tai khoan.

Vi vay cach sua dung hon la:

- Trang admin dung `adminApiService`.
- Admin update user qua `PATCH /users/{userId}`.
- Backend co endpoint rieng danh cho ADMIN.

## Da kiem chung

Da chay frontend build:

```bash
npm run build
```

Ket qua: build thanh cong.

Da chay backend test:

```bash
cmd /c mvnw.cmd clean test
```

Ket qua: test thanh cong, 2 tests pass.


Phần hồ sơ hiện có modal chỉnh sửa nhưng chưa gọi API lưu thật, và avatar chưa render từ avatarUrl. Tôi sẽ sửa API user self-update, modal hồ sơ và các nhãn tiếng Anh rõ ràng như Profile/Admin/Customer trước; sau đó chạy build để bắt lỗi.

Tôi sẽ lưu avatar dưới dạng data URL đã resize trên trình duyệt trước khi gửi lên avatarUrl, vì backend hiện có field avatarUrl dạng text chứ chưa có endpoint upload file riêng. Cách này không cần thêm storage server, nhưng vẫn giới hạn ảnh để tránh payload quá lớn.

 Tôi tiếp tục Việt hóa các chuỗi tiếng Anh còn thấy rõ ở trang chủ, navbar, quản lý user và một trang kho cũ còn sót.