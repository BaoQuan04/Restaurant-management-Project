/**
 * apiService.js
 * Centralized API client cho Restaurant App.
 * Tất cả request đều đi qua /api/* → proxy Vite forward sang http://localhost:8080
 *
 * Cách dùng:
 *   import api from '../services/apiService';
 *   const products = await api.products.getAll();
 */

const BASE = '/api';

/** Lấy JWT token từ localStorage (sau khi đăng nhập) */
function getToken() {
  return localStorage.getItem('jwt_token');
}

/** Header mặc định cho mọi request */
function headers(extra = {}) {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

/** Hàm fetch wrapper – trả về data từ ApiResponse.result
 *  Lưu ý: một số endpoint BE dùng HttpStatus.FOUND (302) thay vì 200 → cần xử lý riêng
 */
async function request(method, path, body) {
  const opts = {
    method,
    headers: headers(),
  };
  if (body !== undefined) {
    opts.body = JSON.stringify(body);
  }

  const res = await fetch(`${BASE}${path}`, opts);

  // Xử lý chung các HTTP lỗi cơ bản trước khi parse JSON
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
    // Nếu không parse được JSON nhưng response OK (hoặc 302 proxy chuyển về 200) thì bỏ qua
    if (!res.ok && res.status !== 302 && res.status !== 200) {
      throw new Error(`HTTP ${res.status}`);
    }
    json = {};
  }

  const isSuccess = res.ok || res.status === 302 || res.status === 200;
  if (!isSuccess) {
    const msg = json?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return json.result ?? json;
}

// ─────────────────────────────────────────────────────
//  AUTH
// ─────────────────────────────────────────────────────
const auth = {
  /**
   * BE nhận: { userName, password } (chú ý chữ N hoa trong userName)
   */
  async login(username, password) {
    const res = await fetch(`${BASE}/auth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userName: username, password }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Đăng nhập thất bại');
    const token = json.result?.token ?? json.token;
    if (token) localStorage.setItem('jwt_token', token);
    return json.result ?? json;
  },

  logout() {
    const token = getToken();
    localStorage.removeItem('jwt_token');
    return request('POST', '/auth/logout', { token });
  },
};

// ─────────────────────────────────────────────────────
//  CATEGORIES
// ─────────────────────────────────────────────────────
const categories = {
  /** Lấy tất cả categories */
  getAll: () => request('GET', '/categories'),

  /** Lấy 1 category theo ID */
  getById: (id) => request('GET', `/categories/${id}`),

  /** Tạo category mới: { name, type } */
  create: (data) => request('POST', '/categories', data),

  /** Cập nhật toàn bộ */
  update: (id, data) => request('PUT', `/categories/${id}`, data),

  /** Cập nhật một phần */
  patch: (id, data) => request('PATCH', `/categories/${id}`, data),

  /** Xoá */
  delete: (id) => request('DELETE', `/categories/${id}`),
};

// ─────────────────────────────────────────────────────
//  PRODUCTS
// ─────────────────────────────────────────────────────
const products = {
  /** Lấy tất cả sản phẩm */
  getAll: () => request('GET', '/products'),

  /** Lấy 1 sản phẩm theo ID */
  getById: (id) => request('GET', `/products/${id}`),

  /** Lấy sản phẩm theo category */
  getByCategory: (categoryId) => request('GET', `/products/category/${categoryId}`),

  /**
   * Tạo sản phẩm trong 1 category.
   * @param {string} categoryId UUID của category
   * @param {{ name, unitName, status, imageUrl, price, description, productIngredients }} data
   */
  create: (categoryId, data) => request('POST', `/products/category/${categoryId}`, data),

  /** Cập nhật toàn bộ */
  update: (id, data) => request('PUT', `/products/${id}`, data),

  /** Cập nhật một phần */
  patch: (id, data) => request('PATCH', `/products/${id}`, data),

  /** Xoá */
  delete: (id) => request('DELETE', `/products/${id}`),
};

// ─────────────────────────────────────────────────────
//  REVIEWS
// ─────────────────────────────────────────────────────
const reviews = {
  /** Lấy tất cả reviews */
  getAll: () => request('GET', '/reviews'),

  /** Lấy review theo ID */
  getById: (id) => request('GET', `/reviews/${id}`),

  /** Lấy reviews của 1 món ăn */
  getByProduct: (productId) => request('GET', `/reviews/product/${productId}`),

  /** Lấy reviews của người dùng hiện tại */
  getMyReviews: () => request('GET', '/reviews/my'),

  /**
   * Tạo review mới (cho món ăn hoặc chung cho nhà hàng).
   * @param {string|null} productId
   * @param {{ title, comment, rating, imageUrl }} data
   */
  create: (productId, data) =>
    request('POST', '/reviews', {
      ...data,
      product: productId ? { productId } : null,
    }),

  /** Cập nhật toàn bộ */
  update: (id, data) => request('PUT', `/reviews/${id}`, data),

  /** Cập nhật một phần */
  patch: (id, data) => request('PATCH', `/reviews/${id}`, data),

  /** Xoá */
  delete: (id) => request('DELETE', `/reviews/${id}`),
};

// ─────────────────────────────────────────────────────
//  INGREDIENTS
// ─────────────────────────────────────────────────────
const ingredients = {
  /** Lấy tất cả nguyên liệu */
  getAll: () => request('GET', '/ingredients'),

  /** Lấy nguyên liệu theo ID */
  getById: (id) => request('GET', `/ingredients/${id}`),

  /** Tạo nguyên liệu: { name, quantity } */
  create: (data) => request('POST', '/ingredients', data),

  /** Cập nhật toàn bộ */
  update: (id, data) => request('PUT', `/ingredients/${id}`, data),

  /** Cập nhật một phần */
  patch: (id, data) => request('PATCH', `/ingredients/${id}`, data),

  /** Xoá */
  delete: (id) => request('DELETE', `/ingredients/${id}`),
};

// ─────────────────────────────────────────────────────
//  ORDERS
// ─────────────────────────────────────────────────────
const orders = {
  /** Lấy tất cả orders */
  getAll: () => request('GET', '/orders'),

  /** Lấy order theo ID */
  getById: (id) => request('GET', `/orders/${id}`),

  /** Tạo order mới */
  create: (data) => request('POST', '/orders', data),
};

// ─────────────────────────────────────────────────────
//  RESERVATIONS
// ─────────────────────────────────────────────────────
const reservations = {
  /** Lấy tất cả đặt bàn (ADMIN) */
  getAll: () => request('GET', '/reservations'),

  /** Lấy danh sách đặt bàn của user đang đăng nhập */
  getMyReservations: () => request('GET', '/reservations/my'),

  /** Lấy các đặt bàn theo bàn và ngày */
  getByTableAndDate: (tableId, date) =>
    request('GET', `/reservations/table/${tableId}?date=${date}`),

  /** Tạo đặt bàn mới */
  create: (data) => request('POST', '/reservations', data),

  /** Đổi trạng thái đặt bàn (ADMIN): CONFIRMED | CANCELLED | COMPLETED | ARRIVED */
  changeStatus: (id, status) =>
    request('PATCH', `/reservations/${id}/status`, { status }),

  /** Người dùng tự hủy đặt bàn của mình */
  cancel: (id) => request('PATCH', `/reservations/${id}/cancel`),
};

// ─────────────────────────────────────────────────────
//  TABLES (customer-facing)
// ─────────────────────────────────────────────────────
const tables = {
  /** Lấy tất cả tables */
  getAll: () => request('GET', '/tables'),

  /** Lấy table theo ID */
  getById: (id) => request('GET', `/tables/${id}`),
};

// ─────────────────────────────────────────────────────
//  USERS
// ─────────────────────────────────────────────────────
const users = {
  /** Đăng ký tài khoản mới: { userName, password, role? }
   *  Public endpoint – không cần token
   */
  async register(username, password, displayName, email, phone, role = 'CUSTOMER') {
    const res = await fetch(`${BASE}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userName: username, password, displayName, email, phone, role }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Đăng ký thất bại');
    return json.result ?? json;
  },

  /** Lấy thông tin cá nhân của user đang đăng nhập */
  getMyInfo: () => request('GET', '/users/myInfo'),

  /** Cập nhật thông tin cá nhân: { displayName, email, phone } */
  update: (data) => request('PATCH', '/users', data),

  /** Lấy danh sách tất cả user (cần ADMIN) */
  getAll: () => request('GET', '/users'),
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
const api = { auth, categories, products, reviews, ingredients, orders, tables, users, reservations, uploads };
export default api;
