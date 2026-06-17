/**
 * apiService.js
 * Centralized API client cho Restaurant App.
 * Tất cả request đều đi qua /api/* → proxy Vite forward sang http://localhost:8080
 *
 * Cách dùng:
 *   import api from '../services/apiService';
 *   const products = await api.products.getAll();
 */

const BASE = import.meta.env.VITE_API_BASE_URL || '/api';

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
  } catch (err) {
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

  // [Google Login] Gửi idToken lên POST /auth/google, lưu JWT nội bộ vào localStorage
  async loginWithGoogle(idToken) {
    const res = await fetch(`${BASE}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Đăng nhập Google thất bại');
    const token = json.result?.token ?? json.token;
    if (token) localStorage.setItem('jwt_token', token);
    return json.result ?? json;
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
  /**
   * Lấy tất cả sản phẩm — backward compat, trả về mảng thẳng.
   * BE giờ trả Page object { content, totalPages, ... }
   * → hàm này tự extract .content để code cũ (admin, homepage...) không bị ảnh hưởng.
   */
  getAll: async () => {
    const data = await request('GET', '/products'); // gọi với default size=1000
    return data?.content ?? data;                  // nếu BE đã cũ (trả array) thì vẫn hoạt động
  },

  /**
   * Lấy sản phẩm có phân trang — dùng cho trang Menu chính.
   * Trả về Page object đầy đủ: { content, totalPages, totalElements, number, size }
   * @param {number} page  trang (0-indexed: trang 1 trên UI → gửi 0)
   * @param {number} size  số sản phẩm mỗi trang
   * @param {string} name  từ khoá tìm kiếm — BE lọc LIKE (không phân biệt hoa/thường)
   */
  getAllPaged: (page = 0, size = 12, name = '') => {
    // Chỉ thêm &name= khi có giá trị để tránh gửi param rỗng lên BE
    const q = name ? `&name=${encodeURIComponent(name)}` : '';
    return request('GET', `/products?page=${page}&size=${size}${q}`);
  },

  /** Lấy 1 sản phẩm theo ID */
  getById: (id) => request('GET', `/products/${id}`),

  /**
   * Lấy sản phẩm theo category — backward compat, trả về mảng thẳng.
   */
  getByCategory: async (categoryId) => {
    const data = await request('GET', `/products/category/${categoryId}`);
    return data?.content ?? data;
  },

  /**
   * Lấy sản phẩm theo category có phân trang + tuỳ chọn tìm kiếm tên.
   * Trả về Page object: { content, totalPages, ... }
   * @param {string} name  từ khoá tìm kiếm, bỏ trống = không lọc tên
   */
  getByCategoryPaged: (categoryId, page = 0, size = 12, name = '') => {
    const q = name ? `&name=${encodeURIComponent(name)}` : '';
    return request('GET', `/products/category/${categoryId}?page=${page}&size=${size}${q}`);
  },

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
  /** Lấy tất cả reviews (public) */
  getAll: () => request('GET', '/reviews'),

  /** Lấy review theo ID (public) */
  getById: (id) => request('GET', `/reviews/${id}`),

  /** Lấy danh sách review của user đang đăng nhập — GET /reviews/my */
  getMy: () => request('GET', '/reviews/my'),

  /**
   * Tạo review về quán (không gắn product).
   * @param {{ title, comment, rating, imageUrl? }} data
   */
  create: (data) => request('POST', '/reviews', data),

  /** Cập nhật một phần (title / comment / rating / imageUrl) */
  patch: (id, data) => request('PATCH', `/reviews/${id}`, data),

  /** Xoá */
  delete: (id) => request('DELETE', `/reviews/${id}`),
};

// ─────────────────────────────────────────────────────
//  INGREDIENTS
// ─────────────────────────────────────────────────────
const ingredients = {
  /** Lấy tất cả nguyên liệu */

  /**getAll: () => request('GET', '/ingredients'),*/

  /** [ADMIN] Lấy nguyên liệu có phân trang, hỗ trợ tìm kiếm theo tên */
  getAll: (page = 0, size = 13, name = '') => {
    const params = new URLSearchParams({ page, size });
    if (name && name.trim()) params.set('name', name.trim());
    return request('GET', `/ingredients?${params.toString()}`);
  },

  /** Lấy toàn bộ danh sách (không phân trang, dùng trong form thêm sản phẩm) */
  getAllFlat: async () => {
    const data = await request('GET', '/ingredients?page=0&size=10000');
    return data?.content ?? data;
  },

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
  /** getAll: () => request('GET', '/orders'),*/

  /** [ADMIN] Lấy tất cả orders có phân trang, hỗ trợ lọc */
  getAll: (page = 0, size = 10, status = '', keyword = '', includeItems = false, payFrom = '', payTo = '') => {
    let url = `/orders?page=${page}&size=${size}`;
    if (status && status !== 'ALL') url += `&status=${status}`;
    if (keyword) url += `&keyword=${encodeURIComponent(keyword)}`;
    if (includeItems) url += `&includeItems=true`;
    if (payFrom) url += `&payFrom=${encodeURIComponent(payFrom)}`;
    if (payTo) url += `&payTo=${encodeURIComponent(payTo)}`;
    return request('GET', url);
  },


  /** Lấy order theo ID */
  getById: (id) => request('GET', `/orders/${id}`),

  /** Lấy orders của user hiện tại — hỗ trợ phân trang + filter BE */
  getMy: (page = 0, size = 10, sort = 'desc', from = '', to = '', status = '') => {
    let url = `/orders/my?page=${page}&size=${size}&sort=${sort}`;
    if (from)   url += `&from=${from}`;
    if (to)     url += `&to=${to}`;
    if (status) url += `&status=${status}`;
    return request('GET', url);
  },

  /** Tạo order mới */
  create: (data) => request('POST', '/orders', data),

  /** Đổi trạng thái order: PENDING→PREPARE, PREPARE→PAID, *→CANCELLED */
  changeStatus: (id, status) => request('PATCH', `/orders/${id}/changeStatus`, { orderStatus: status }),

  /** [ADMIN] Xóa vĩnh viễn một order (hoàn nguyên ingredients + bàn nếu còn active) */
  delete: (id) => request('DELETE', `/orders/${id}`),

  /**
   * Lấy tất cả order (kể cả PAID/CANCELLED) gắn với một reservation.
   * Thay thế cho heuristic ghép qua tableId trước đây.
   */
  getByReservation: (reservationId) => request('GET', `/orders/reservation/${reservationId}`),

  /**
   * Thanh toán CASH cho nhiều bàn cùng lúc (multi-table checkout).
   * @param {string[]} orderIds  Danh sách UUID của các order cần thanh toán
   */
  bulkCheckout: (orderIds) =>
    request('POST', '/orders/bulk-checkout', { orderIds, paymentMethod: 'CASH' }),

  /** Lấy order active (PENDING/PREPARE/AWAITING_PAYMENT) của một bàn, bất kể ai tạo. */
  getActiveByTable: (tableName) =>
    request('GET', `/orders/table/${encodeURIComponent(tableName)}/active`),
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

  /** Cập nhật thông tin cá nhân: { displayName, email, phone } — userId bị ignore, BE dùng JWT principal */
  update: (data) => request('PATCH', '/users', data),

  /** Lấy danh sách tất cả user (cần ADMIN) */
  getAll: () => request('GET', '/users'),

  /** Đổi mật khẩu — phải cung cấp mật khẩu hiện tại để xác nhận */
  changePassword: (oldPassword, newPassword) =>
    request('POST', '/users/change-password', { oldPassword, newPassword }),
};

// ─────────────────────────────────────────────────────
//  TABLES
// ─────────────────────────────────────────────────────
const tables = {
  getAll: () => request('GET', '/tables'),
  /** Khách đăng nhập vào trang bàn → đánh dấu OCCUPIED */
  occupy: (tableId) => request('POST', `/tables/${tableId}/occupy`),
  /** Khách đăng xuất chưa có đơn → trả về AVAILABLE */
  release: (tableId) => request('POST', `/tables/${tableId}/release`),
};

// ─────────────────────────────────────────────────────
//  RESERVATIONS
// ─────────────────────────────────────────────────────
const reservations = {
  /** Lấy reservations của user hiện tại — hỗ trợ phân trang + filter BE */
  getMyReservations: (page = 0, size = 10, sort = 'desc', from = '', to = '', status = '') => {
    let url = `/reservations/my?page=${page}&size=${size}&sort=${sort}`;
    if (from)   url += `&from=${from}`;
    if (to)     url += `&to=${to}`;
    if (status) url += `&status=${status}`;
    return request('GET', url);
  },

  /** Lấy tất cả reservations (ADMIN) */
  /**getAll: () => request('GET', '/reservations'),*/

  /** [ADMIN] Lấy tất cả reservations có phân trang, mặc định mới nhất trước */
  getAll: (page = 0, size = 10, sort = 'createdAt,desc') =>
    request('GET', `/reservations?page=${page}&size=${size}&sort=${sort}`),

  /** Lấy 1 reservation theo ID */
  getById: (id) => request('GET', `/reservations/${id}`),

  /** Lấy reservations theo tên bàn và ngày (CUSTOMER/ADMIN) */
  getByTableAndDate: (tableName, date) =>
    request('GET', `/reservations/table?tableName=${encodeURIComponent(tableName)}&date=${date}`),

  /** Tạo reservation mới */
  create: (data) => request('POST', '/reservations', data),

  /** Đổi trạng thái reservation: ARRIVED, CANCELLED, COMPLETED… */
  changeStatus: (id, status) => request('PATCH', `/reservations/${id}`, { reservationStatus: status }),

  /** Hủy reservation – shorthand cho changeStatus CANCELLED */
  cancel: (id) => request('PATCH', `/reservations/${id}`, { reservationStatus: 'CANCELLED' }),

  /** [ADMIN] Hủy reservation kèm lý do — gửi cả status lẫn note trong cùng PATCH body */
  cancelWithNote: (id, adminNote, existingNote = '') => {
    const note = existingNote
      ? `${existingNote} | [Admin hủy: ${adminNote}]`
      : `[Admin hủy: ${adminNote}]`;
    return request('PATCH', `/reservations/${id}`, { reservationStatus: 'CANCELLED', note });
  },

  /** Cập nhật reservation */
  update: (id, data) => request('PUT', `/reservations/${id}`, data),

  /** [ADMIN] Xóa vĩnh viễn một reservation (dọn side-effects trước khi xóa) */
  delete: (id) => request('DELETE', `/reservations/${id}`),
};

// ─────────────────────────────────────────────────────
//  TRANSACTIONS
// ─────────────────────────────────────────────────────
const transactions = {
  /** [ADMIN] Toàn bộ giao dịch, có phân trang */
  getAll: (page = 0, size = 10) => request('GET', `/transactions?page=${page}&size=${size}`),

  /** Lịch sử giao dịch theo đơn hàng */
  getByOrder: (orderId) => request('GET', `/transactions/order/${orderId}`),

  /** Lịch sử giao dịch của user đang đăng nhập */
  getMy: () => request('GET', '/transactions/my'),
};

// ─────────────────────────────────────────────────────
//  ORDER ITEMS
// ─────────────────────────────────────────────────────
const orderItems = {
  /**
   * Thêm 1 món vào order đã tồn tại.
   * @param {string} orderId
   * @param {string} productId
   * @param {{ quantity, priceInPurchase, note? }} data
   */
  addToOrder: (orderId, productId, data) =>
    request('POST', `/orderItem/order/${orderId}/product/${productId}`, data),
};

// ─────────────────────────────────────────────────────
//  CHECKOUT V2 — Template Method Pattern
// ─────────────────────────────────────────────────────
const checkoutV2 = {
  /** POST /checkout/v2?orderId=...&method=CASH|MOMO */
  checkout: (orderId, method) =>
    request('POST', `/checkout/v2?orderId=${orderId}&method=${method}`),
};

// ─────────────────────────────────────────────────────
//  PAYMENT
// ─────────────────────────────────────────────────────
const payment = {
  momo: {
    /** Khởi tạo link thanh toán MoMo; trả về { payUrl, deeplink, qrCodeUrl } */
    initiate: (orderId) => request('POST', '/payment/momo/initiate', { orderId }),
    /**
     * Khởi tạo link thanh toán MoMo cho bill tổng nhiều bàn (reservation nhiều bàn).
     * Amount = tổng totalPrice của tất cả order trong danh sách.
     */
    initiateBulk: (orderIds) => request('POST', '/payment/momo/initiate-bulk', { orderIds }),
  },
};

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
//  AI CHATBOT
// ─────────────────────────────────────────────────────
const ai = {
  /** Gửi tin nhắn tới AI chatbot; trả về { reply: string } */
  chat: (message) => request('POST', '/ai/chat', { message }),
};

// ─────────────────────────────────────────────────────
//  EXPORT
// ─────────────────────────────────────────────────────
const api = { auth, categories, products, reviews, ingredients, orders, orderItems, users, reservations, tables, transactions, payment, checkoutV2, uploads, ai };
export default api;
