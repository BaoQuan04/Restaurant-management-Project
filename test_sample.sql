

INSERT INTO users (user_id, user_name, password, role)
VALUES (gen_random_uuid(), 'admin', '123456', 'ADMIN');

--Phan truy van
SELECT * FROM users;
SELECT * FROM products;
SELECT * FROM ingredients;
SELECT * FROM categories;
SELECT * FROM table_type;
SELECT * FROM tables;
SELECT * FROM order_table;
SELECT * FROM orders;

--Phan them du lieu
INSERT INTO ingredients (ingredient_id, name, quantity)
VALUES (gen_random_uuid(), 'Thit bo', 100);

INSERT INTO categories (category_id, name, type)
VALUES (gen_random_uuid(), 'Bun', 'FOOD');

INSERT INTO products (product_id, name, description, image_url, price, status, unit, category_id)
VALUES (
    gen_random_uuid(),                        -- Tự tạo UUID ngẫu nhiên cho món ăn
    'Phở Đặc Biệt',                             -- Tên món ăn (Tối đa 50 ký tự)
    'Nước dùng ngọt thanh từ xương bò hầm 24H', -- Mô tả
    '/pho_dac_biet.png',                        -- Đường dẫn/URL ảnh (BẮT BUỘC có)
    120000,                                     -- Giá bán (kiểu float/số nguyên)
    'AVAILABLE',                                -- Trạng thái (AVAILABLE hoặc OUT_OF_STOCK)
    'BOWL',                                     -- Đơn vị tính (PLATE, BOWL, CUP, BOTTLE, PIECE, PORTION)
    'ec259737-6099-4c21-94ce-47de5b7ceacd'     -- Thay bằng category_id (UUID) CÓ THẬT trong bảng categories. Có thể để NULL nếu chưa có danh mục.
);

DELETE FROM table_type WHERE table_type_id = 'fbddcfd3-2908-44ce-ac06-e63a47640347';

UPDATE products SET description = 'Nước dùng ngọt thanh từ xương bò hầm 24H',
name = 'Phở Đặc Biệt' 
WHERE product_id = '97736402-f00f-456f-ae65-ceca1db10c95'

INSERT INTO table_type (table_type_id, "additional_fee_%", table_style)
VALUES (gen_random_uuid(), 1.00, 'STANDARD');

INSERT INTO "tables" (table_id, max_slot, table_status, table_type_id)
VALUES (gen_random_uuid(), 8, 0, '1f841c55-a967-41a9-9d41-23cdcdc0b273');

UPDATE "tables" SET table_status = 0 WHERE table_id = 'c0f60c7a-4fe6-47ea-912a-643dd0aff7bb';
UPDATE orders SET order_status = 'PAID' WHERE order_id = 'fc323c8e-ed96-4020-b77f-2ef6378221e2';