/**
 * adminApiService.js
 * Tổng hợp toàn bộ API mà các trang Admin sử dụng.
 * Dùng riêng thay cho apiService.js trong AdminPage components.
 *
 * Cách dùng:
 *   import adminApi from '../../services/adminApiService';
 *   const reservations = await adminApi.reservations.getAll();
 */

const BASE = '/api';

function getToken() {
  return localStorage.getItem('jwt_token');
}

function headers() {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request(method, path, body) {
  const opts = { method, headers: headers() };
  if (body !== undefined) opts.body = JSON.stringify(body);

  const res = await fetch(`${BASE}${path}`, opts);

  if (res.status === 401) {
    if (getToken()) {
      localStorage.removeItem('jwt_token');
      window.location.reload();
    }
    throw new Error('Unauthorized');
  }

  if (res.status === 204) return null;

  let json;
  try {
    json = await res.json();
  } catch {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return {};
  }

  if (!res.ok) {
    throw new Error(json?.message || `HTTP ${res.status}`);
  }

  return json.result ?? json;
}

// ─────────────────────────────────────────────────────
//  RESERVATIONS  (Admin: xem tất cả + đổi trạng thái)
// ─────────────────────────────────────────────────────
const reservations = {
  /** GET /reservations — Lấy toàn bộ reservation (ADMIN) */
  getAll: () => request('GET', '/reservations'),

  /** GET /reservations/{id} */
  getById: (id) => request('GET', `/reservations/${id}`),

  /**
   * PATCH /reservations/{id} — Đổi trạng thái.
   * @param {string} id reservationId
   * @param {{ reservationStatus: string }} payload  vd { reservationStatus: 'CONFIRMED' }
   */
  updateStatus: (id, payload) => request('PATCH', `/reservations/${id}`, payload),

  /** Shorthand: đổi trạng thái bằng chuỗi đơn giản */
  changeStatus: (id, status) =>
    request('PATCH', `/reservations/${id}`, { reservationStatus: status }),

  /** GET /reservations/table?tableName=&date= */
  getByTableAndDate: (tableName, date) =>
    request('GET', `/reservations/table?tableName=${encodeURIComponent(tableName)}&date=${date}`),
};

// ─────────────────────────────────────────────────────
//  USERS  (Admin: xem + chỉnh sửa)
// ─────────────────────────────────────────────────────
const users = {
  /** GET /users — Danh sách tất cả user (ADMIN) */
  getAll: () => request('GET', '/users'),

  /** GET /users/{userId} */
  getById: (userId) => request('GET', `/users/${userId}`),

  /**
   * PATCH /users/{userId} — Admin cập nhật user bất kỳ theo userId.
   * BE xác định user qua path variable, không dùng JWT principal.
   * Payload: { displayName?, email?, phone?, avatarUrl?, password? }
   */
  update: (userId, data) => request('PATCH', `/users/${userId}`, data),
};

// ─────────────────────────────────────────────────────
//  TABLES  (Admin: xem + cập nhật)
// ─────────────────────────────────────────────────────
const tables = {
  /** GET /tables */
  getAll: () => request('GET', '/tables'),

  /** GET /tables/{id} */
  getById: (id) => request('GET', `/tables/${id}`),

  /** PATCH /tables/{id} — Cập nhật bàn (tableStatus, tableName, maxSlot…) */
  patch: (id, data) => request('PATCH', `/tables/${id}`, data),
};

// ─────────────────────────────────────────────────────
//  PRODUCTS  (Admin: CRUD)
// ─────────────────────────────────────────────────────
const products = {
  /** GET /products */
  getAll: () => request('GET', '/products'),

  /** GET /products/{id} */
  getById: (id) => request('GET', `/products/${id}`),

  /** GET /products/category/{categoryId} */
  getByCategory: (categoryId) => request('GET', `/products/category/${categoryId}`),

  /**
   * POST /products/category/{categoryId}
   * @param {string} categoryId
   * @param {{ name, unitName, status, imageUrl, price, description, productIngredients? }} data
   */
  create: (categoryId, data) => request('POST', `/products/category/${categoryId}`, data),

  /** PUT /products/{id} — Cập nhật toàn bộ */
  update: (id, data) => request('PUT', `/products/${id}`, data),

  /** PATCH /products/{id} — Cập nhật một phần */
  patch: (id, data) => request('PATCH', `/products/${id}`, data),

  /** DELETE /products/{id} */
  delete: (id) => request('DELETE', `/products/${id}`),
};

// ─────────────────────────────────────────────────────
//  CATEGORIES  (Admin: CRUD)
// ─────────────────────────────────────────────────────
const categories = {
  /** GET /categories */
  getAll: () => request('GET', '/categories'),

  /** GET /categories/{id} */
  getById: (id) => request('GET', `/categories/${id}`),

  /** POST /categories — { name, type } */
  create: (data) => request('POST', '/categories', data),

  /** PATCH /categories/{id} */
  patch: (id, data) => request('PATCH', `/categories/${id}`, data),

  /** DELETE /categories/{id} */
  delete: (id) => request('DELETE', `/categories/${id}`),
};

// ─────────────────────────────────────────────────────
//  INGREDIENTS  (Admin: CRUD kho nguyên liệu)
// ─────────────────────────────────────────────────────
const ingredients = {
  /** GET /ingredients?page=0&size=14 */
  getAll: (page = 0, size = 13) => request('GET', `/ingredients?page=${page}&size=${size}`),

  /** Lấy toàn bộ danh sách (dùng cho dropdown) */
  getAllFlat: async () => {
    const data = await request('GET', '/ingredients?page=0&size=10000');
    return data?.content ?? data;
  },

  /** GET /ingredients/{id} */
  getById: (id) => request('GET', `/ingredients/${id}`),

  /** POST /ingredients — { name, quantity } */
  create: (data) => request('POST', '/ingredients', data),

  /** PUT /ingredients/{id} — Cập nhật toàn bộ */
  update: (id, data) => request('PUT', `/ingredients/${id}`, data),

  /** PATCH /ingredients/{id} — Cập nhật một phần */
  patch: (id, data) => request('PATCH', `/ingredients/${id}`, data),

  /** DELETE /ingredients/{id} */
  delete: (id) => request('DELETE', `/ingredients/${id}`),
};

// ─────────────────────────────────────────────────────
//  ORDERS  (Admin: xem tất cả + đổi trạng thái)
// ─────────────────────────────────────────────────────
const orders = {
  /** GET /orders — Tất cả orders (ADMIN) */
  getAll: () => request('GET', '/orders'),

  /** GET /orders/{id} */
  getById: (id) => request('GET', `/orders/${id}`),

  /**
   * PATCH /orders/{id}/changeStatus
   * @param {string} status  PENDING | PREPARE | PAID | CANCELLED
   */
  changeStatus: (id, status) =>
    request('PATCH', `/orders/${id}/changeStatus`, { orderStatus: status }),
};

// ─────────────────────────────────────────────────────
//  TABLE TYPES  (Admin: xem + cập nhật)
// ─────────────────────────────────────────────────────
const tableTypes = {
  /** GET /tableTypes */
  getAll: () => request('GET', '/tableTypes'),

  /** GET /tableTypes/{id} */
  getById: (id) => request('GET', `/tableTypes/${id}`),

  /** PATCH /tableTypes/{id} — vd { additionalFee: 1.2 } */
  patch: (id, data) => request('PATCH', `/tableTypes/${id}`, data),
};

// ─────────────────────────────────────────────────────
//  UPLOADS
// ─────────────────────────────────────────────────────
const uploads = {
  async uploadImage(file) {
    const formData = new FormData();
    formData.append('file', file);
    const token = getToken();
    const res = await fetch(`${BASE}/upload/image`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Upload ảnh thất bại');
    return json.result ?? json;
  }
};


// ─────────────────────────────────────────────────────
//  EXPORT
// ─────────────────────────────────────────────────────
const adminApi = {
  reservations,
  users,
  tables,
  tableTypes,
  products,
  categories,
  ingredients,
  orders,
  uploads,
};

export default adminApi;
