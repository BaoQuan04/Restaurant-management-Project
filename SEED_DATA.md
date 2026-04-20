# 🗃️ Seed Data – Dữ Liệu Mẫu

File này chứa các câu lệnh curl (HTTP) để tạo dữ liệu mẫu test kết nối FE-BE.

> ⚠️ Đảm bảo backend đang chạy trên `http://localhost:8080` trước khi chạy các lệnh dưới.

---

## Bước 0 – Đăng Ký User Admin & Lấy Token

### Tạo user admin (public endpoint)
```bash
curl -X POST http://localhost:8080/users \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "Admin@123",
    "role": "ADMIN"
  }'
```

### Đăng nhập – lấy JWT token
```bash
curl -X POST http://localhost:8080/auth/token \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "Admin@123"
  }'
```
👉 Lưu lại giá trị `token` trong response. Thay `<TOKEN>` bên dưới bằng token đó.

---

## Bước 1 – Tạo Nguyên Liệu (Ingredients)

```bash
# 1. Xương bò
curl -X POST http://localhost:8080/ingredients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Xương bò", "quantity": 1000}'

# 2. Bánh phở tươi
curl -X POST http://localhost:8080/ingredients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Bánh phở tươi", "quantity": 200}'

# 3. Hành tây
curl -X POST http://localhost:8080/ingredients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Hành tây", "quantity": 50}'

# 4. Hồi quế
curl -X POST http://localhost:8080/ingredients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Hồi quế", "quantity": 10}'

# 5. Thịt bò tái
curl -X POST http://localhost:8080/ingredients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Thịt bò tái", "quantity": 150}'

# 6. Bắp bò
curl -X POST http://localhost:8080/ingredients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Bắp bò", "quantity": 200}'

# 7. Gà ta
curl -X POST http://localhost:8080/ingredients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Gà ta", "quantity": 300}'

# 8. Bún sợi
curl -X POST http://localhost:8080/ingredients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Bún sợi", "quantity": 200}'

# 9. Cua đồng
curl -X POST http://localhost:8080/ingredients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Cua đồng", "quantity": 100}'

# 10. Tôm tươi
curl -X POST http://localhost:8080/ingredients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Tôm tươi", "quantity": 200}'
```

> Sau mỗi lệnh, lưu lại `ingredientId` (UUID) trong phần `result.ingredientId` để dùng khi tạo sản phẩm.

---

## Bước 2 – Tạo Categories (Danh Mục)

```bash
# 1. Phở
curl -X POST http://localhost:8080/categories \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Phở", "type": "FOOD"}'

# 2. Bún
curl -X POST http://localhost:8080/categories \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Bún", "type": "FOOD"}'

# 3. Lẩu
curl -X POST http://localhost:8080/categories \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Lẩu", "type": "FOOD"}'

# 4. Đồ uống
curl -X POST http://localhost:8080/categories \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Đồ uống", "type": "DRINK"}'

# 5. Khai vị
curl -X POST http://localhost:8080/categories \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"name": "Khai vị", "type": "FOOD"}'
```

> Lưu lại `categoryId` của từng category để dùng ở bước sau.

---

## Bước 3 – Tạo Products (Món Ăn)

> Thay `<CATEGORY_PHO_ID>` bằng UUID của category "Phở", và thay `<ING_XUONG_BO_ID>` bằng UUID nguyên liệu tương ứng.

```bash
# Phở Đặc Biệt
curl -X POST http://localhost:8080/products/category/<CATEGORY_PHO_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "name": "Phở Đặc Biệt",
    "unitName": "BOWL",
    "status": "AVAILABLE",
    "imageUrl": "/pho_dac_biet.png",
    "price": 120000,
    "description": "Phở bò đặc sản с nước dùng hầm 24 tiếng, thịt bò tái mềm ngon.",
    "productIngredients": [
      { "ingredient": { "ingredientId": "<ING_XUONG_BO_ID>" }, "requiredAmount": 500.0 },
      { "ingredient": { "ingredientId": "<ING_BANH_PHO_ID>" }, "requiredAmount": 200.0 },
      { "ingredient": { "ingredientId": "<ING_THIT_BO_ID>" }, "requiredAmount": 150.0 }
    ]
  }'

# Phở Thin Bò Hổ
curl -X POST http://localhost:8080/products/category/<CATEGORY_PHO_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "name": "Phở Thin Bò Hổ",
    "unitName": "BOWL",
    "status": "AVAILABLE",
    "imageUrl": "/pho_thin_bo_ho.png",
    "price": 95000,
    "description": "Phở bò đặc trưng với nước dùng hầm xương bò trong hơn 12 tiếng.",
    "productIngredients": [
      { "ingredient": { "ingredientId": "<ING_XUONG_BO_ID>" }, "requiredAmount": 400.0 },
      { "ingredient": { "ingredientId": "<ING_BANH_PHO_ID>" }, "requiredAmount": 200.0 }
    ]
  }'

# Phở Gà Lá Chanh
curl -X POST http://localhost:8080/products/category/<CATEGORY_PHO_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "name": "Phở Gà Lá Chanh",
    "unitName": "BOWL",
    "status": "AVAILABLE",
    "imageUrl": "/pho_ga_la_chanh.png",
    "price": 85000,
    "description": "Phở gà thanh mát với nước dùng gà hầm cùng lá chanh thơm nồng.",
    "productIngredients": [
      { "ingredient": { "ingredientId": "<ING_GA_TA_ID>" }, "requiredAmount": 300.0 },
      { "ingredient": { "ingredientId": "<ING_BANH_PHO_ID>" }, "requiredAmount": 200.0 }
    ]
  }'

# Bún Bò Huế
curl -X POST http://localhost:8080/products/category/<CATEGORY_BUN_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "name": "Bún Bò Huế",
    "unitName": "BOWL",
    "status": "AVAILABLE",
    "imageUrl": "/pho_bo_vien.png",
    "price": 85000,
    "description": "Đặc sản xứ Huế với nước dùng cay nồng từ sả và ớt.",
    "productIngredients": [
      { "ingredient": { "ingredientId": "<ING_BAP_BO_ID>" }, "requiredAmount": 200.0 },
      { "ingredient": { "ingredientId": "<ING_BUN_SOI_ID>" }, "requiredAmount": 200.0 }
    ]
  }'

# Bún Riêu Cua
curl -X POST http://localhost:8080/products/category/<CATEGORY_BUN_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "name": "Bún Riêu Cua",
    "unitName": "BOWL",
    "status": "AVAILABLE",
    "imageUrl": "/pho_ga_la_chanh.png",
    "price": 90000,
    "description": "Nước dùng từ cua đồng giã nhuyễn kết hợp cà chua chín tươi.",
    "productIngredients": [
      { "ingredient": { "ingredientId": "<ING_CUA_DONG_ID>" }, "requiredAmount": 100.0 },
      { "ingredient": { "ingredientId": "<ING_BUN_SOI_ID>" }, "requiredAmount": 200.0 }
    ]
  }'

# Lẩu Thái
curl -X POST http://localhost:8080/products/category/<CATEGORY_LAU_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "name": "Lẩu Thái",
    "unitName": "PORTION",
    "status": "AVAILABLE",
    "imageUrl": "/pho_dac_biet.png",
    "price": 250000,
    "description": "Lẩu Thái chua cay đặc trưng với nước dùng từ sả, lá chanh và ớt tươi.",
    "productIngredients": [
      { "ingredient": { "ingredientId": "<ING_TOM_TUOI_ID>" }, "requiredAmount": 200.0 }
    ]
  }'

# Trà Đá
curl -X POST http://localhost:8080/products/category/<CATEGORY_DO_UONG_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "name": "Trà Đá",
    "unitName": "CUP",
    "status": "AVAILABLE",
    "imageUrl": "/pho_ga_la_chanh.png",
    "price": 15000,
    "description": "Trà đen pha đậm, ướp lạnh với đá bào mịn.",
    "productIngredients": []
  }'

# Chả Giò
curl -X POST http://localhost:8080/products/category/<CATEGORY_KHAI_VI_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "name": "Chả Giò",
    "unitName": "PIECE",
    "status": "AVAILABLE",
    "imageUrl": "/pho_cuon_hanoi.png",
    "price": 55000,
    "description": "Chả giò vàng giòn được cuốn từ thịt heo xay, miến, mộc nhĩ và cà rốt bào.",
    "productIngredients": []
  }'
```

---

## Bước 4 – Tạo Reviews (Đánh Giá)

> Thay `<PRODUCT_ID>` và `<USER_ID>` bằng UUID tương ứng.

```bash
# Review 1 – 5 sao
curl -X POST "http://localhost:8080/reviews/products/<PRODUCT_ID>/users/<USER_ID>" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "title": "Tuyệt vời!",
    "comment": "Phở ngon nhất mà tôi từng ăn, nước dùng đậm đà và thơm lắm.",
    "imageUrl": null
  }'

# Review 2 – 4 sao
curl -X POST "http://localhost:8080/reviews/products/<PRODUCT_ID>/users/<USER_ID>" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "title": "Rất ngon!",
    "comment": "Thịt bò tươi, nước dùng ngọt. Sẽ quay lại lần sau.",
    "imageUrl": null
  }'

# Review 3 – 5 sao
curl -X POST "http://localhost:8080/reviews/products/<PRODUCT_ID>/users/<USER_ID>" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "title": "Đúng gu người Hà Nội",
    "comment": "Nước phở trong, ngọt tự nhiên từ xương. Hành chần thơm. Đúng vị phở Hà Nội truyền thống.",
    "imageUrl": null
  }'
```

---

## Kiểm Tra Nhanh (GET Requests)

```bash
# Lấy danh sách sản phẩm
curl http://localhost:8080/products \
  -H "Authorization: Bearer <TOKEN>"

# Lấy reviews của 1 sản phẩm
curl http://localhost:8080/reviews/product/<PRODUCT_ID> \
  -H "Authorization: Bearer <TOKEN>"

# Lấy danh sách nguyên liệu
curl http://localhost:8080/ingredients \
  -H "Authorization: Bearer <TOKEN>"

# Lấy danh mục
curl http://localhost:8080/categories \
  -H "Authorization: Bearer <TOKEN>"
```

---

## Response Format Chuẩn

Mọi API đều trả về dạng:
```json
{
  "code": 1000,
  "message": "success",
  "result": { ... }
}
```

Frontend (`apiService.js`) đã tự động extract phần `result` để dùng.

---

## SQL Seed Trực Tiếp (tuỳ chọn)

Nếu muốn seed nhanh qua SQL (cần kết nối trực tiếp PostgreSQL):

```sql
-- Kết nối: psql -h localhost -U admin -d restaurant_db

-- Xem các bảng đã tạo
\dt

-- Kiểm tra dữ liệu
SELECT * FROM categories;
SELECT * FROM products;
SELECT * FROM reviews;
SELECT * FROM ingredients;
SELECT * FROM product_ingredients;
```
