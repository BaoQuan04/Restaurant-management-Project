import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Routes, Route, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Navbar from './components/Navbar';
import CategoryTabs from './components/CategoryTabs';
import FoodCard from './components/FoodCard';
import Cart from './components/Cart';
import FoodDetail from './components/FoodDetail';
import HomePage from './pages/HomePage';
import AllReviews from './pages/AllReviews';
import ReservationPage from './pages/ReservationPage';
import ProfilePage from './pages/ProfilePage';
import TestTablePage from './pages/TestTablePage';
import AdminShell from './pages/AdminPage/AdminShell';
import AdminReservationManagement from './pages/AdminPage/AdminReservationManagement';
import AdminMenuManagement from './pages/AdminPage/AdminMenuManagement';
import AdminStorageManagement from './pages/AdminPage/AdminStorageManagement';
import AdminUserManagement from './pages/AdminPage/AdminUserManagement';
import AdminTransactionManagement from './pages/AdminPage/AdminTransactionManagement';
import AdminOrderManagement from './pages/AdminPage/AdminOrderManagement';
import AdminStatisticsPage from './pages/AdminPage/AdminStatisticsPage';
import ChatWidget from './components/ChatWidget';
import api from './services/apiService';
import { useToast } from './components/Toast';
import './App.css';
import './index.css';

/* ─────────────────────────────────────────────────────────── *
 *  Cart state lives at the top – shared across all routes
 * ─────────────────────────────────────────────────────────── */
function useCart({ showToast } = {}) {
  const [cartItems, setCartItems] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [allTables, setAllTables] = useState([]);
  const [selectedTableId, setSelectedTableId] = useState('');

  useEffect(() => {
    api.tables.getAll()
      .then(data => setAllTables(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  const addToCart = (item, qty = 1) => {
    setCartItems(prev => {
      const existing = prev.find(ci => ci.id === item.id);
      if (existing) return prev.map(ci => ci.id === item.id ? { ...ci, qty: ci.qty + qty } : ci);
      return [...prev, { ...item, qty }];
    });
  };

  const removeFromCart = (id) => setCartItems(prev => prev.filter(ci => ci.id !== id));
  const clearCart = () => setCartItems([]);
  const changeQty = (id, qty) => {
    if (qty <= 0) { removeFromCart(id); return; }
    setCartItems(prev => prev.map(ci => ci.id === id ? { ...ci, qty } : ci));
  };
  const totalCount = cartItems.reduce((sum, ci) => sum + ci.qty, 0);

  const placeOrder = async () => {
    if (cartItems.length === 0) return;
    if (!selectedTableId) { showToast?.('Vui lòng chọn bàn trước khi đặt hàng', 'warning'); return; }
    try {
      const payload = {
        totalPrice: 0,
        items: cartItems.map(item => ({
          priceInPurchase: 0,
          quantity: item.qty,
          product: { productId: item.id },
        })),
        orderTables: [{ table: { tableId: selectedTableId } }],
      };
      await api.orders.create(payload);
      showToast?.('Đặt hàng thành công!', 'success');
      clearCart();
      setCartOpen(false);
    } catch (err) {
      showToast?.(err.message, 'error');
    }
  };

  return { cartItems, cartOpen, setCartOpen, addToCart, removeFromCart, clearCart, changeQty, totalCount, placeOrder, allTables, selectedTableId, setSelectedTableId };
}

/* ─────────────────────────────────────────────────────────── *
 *  Skeleton card — hiện trong lúc fetch products
 * ─────────────────────────────────────────────────────────── */
function SkeletonCard() {
  return (
    <div style={{
      borderRadius: 16, overflow: 'hidden',
      background: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,0.07)',
    }}>
      <style>{`
        @keyframes shimmer {
          0%   { background-position: -400px 0; }
          100% { background-position:  400px 0; }
        }
        .skeleton-shine {
          background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
          background-size: 800px 100%;
          animation: shimmer 1.4s infinite linear;
        }
      `}</style>
      <div className="skeleton-shine" style={{ height: 180 }} />
      <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="skeleton-shine" style={{ height: 18, borderRadius: 6, width: '70%' }} />
        <div className="skeleton-shine" style={{ height: 14, borderRadius: 6, width: '45%' }} />
        <div className="skeleton-shine" style={{ height: 36, borderRadius: 8, marginTop: 4 }} />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── *
 *  Pages (customer-facing) — currentUser prop = string | null
 * ─────────────────────────────────────────────────────────── */

function HomePageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  const navigate = useNavigate();
  const homeLinks = [
    { label: 'Trang chủ', path: '/' },
    { label: 'Thực đơn', path: '/menu' },
    { label: 'Đặt bàn', path: '/reservation' },
    { label: 'Profile', path: '/profile', authOnly: true },
  ];

  return (
    <>
      <div className="home-navbar-wrapper">
        <Navbar currentPage="home" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} links={homeLinks} />
      </div>
      <HomePage onNavigate={(page) => navigate(page === 'menu' ? '/menu' : '/')} />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} onQtyChange={cart.changeQty} tables={cart.allTables} selectedTableId={cart.selectedTableId} onTableChange={cart.setSelectedTableId} />}
    </>
  );
}

function MenuPageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [loadingProds, setLoadingProds] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  // debouncedQuery: chỉ cập nhật sau 400ms kể từ lần gõ cuối cùng
  // Mục đích: tránh gọi API liên tục mỗi keystroke → giảm tải server
  const [debouncedQuery, setDebouncedQuery] = useState('');
  // Tổng số trang — nhận từ BE sau mỗi lần fetch, không tính ở FE nữa
  const [totalPages, setTotalPages] = useState(1);
  // Ref ghi nhớ query cuối cùng trả về 0 kết quả — dùng để short-circuit
  // những lần gõ thêm ký tự tiếp theo (không cần fetch vì chắc chắn cũng không có)
  const noResultQueryRef = useRef('');

  // ─── Pagination ───────────────────────────────────────────────────────────
  // Khai báo TRƯỚC useEffect vì dependency array [page] được evaluate ngay khi
  // useEffect() được gọi — nếu để sau sẽ gây ReferenceError (TDZ).
  const ITEMS_PER_PAGE = 12; // phải khớp với size gửi lên BE

  // Đọc số trang từ URL (?page=2), clamp trong khoảng [1, totalPages]
  // totalPages giờ đến từ state (BE trả về), không còn tính ở FE nữa
  const page = Math.min(Math.max(1, parseInt(searchParams.get('page') || '1', 10)), totalPages);
  const setPage = (n) => setSearchParams(prev => { prev.set('page', n); return prev; });

  // [Đã bỏ — client-side pagination cũ]
  // Trước đây FE load hết sản phẩm rồi tự cắt mảng:
  // const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));
  // const startIndex = (page - 1) * ITEMS_PER_PAGE;
  // const pagedItems = filteredItems.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  // Giờ BE đã lo việc này qua SQL LIMIT/OFFSET, FE chỉ hiển thị data nhận được.

  useEffect(() => {
    api.categories.getAll()
      .then(data => {
        const list = Array.isArray(data) ? data : [];
        const allCat = { categoryId: 'ALL', name: 'Tất cả' };
        setCategories([allCat, ...list]);
        setActiveCategory({ id: 'ALL', name: 'Tất cả' });
      })
      .catch(() => {
        setCategories([{ categoryId: 'ALL', name: 'Tất cả' }]);
        setActiveCategory({ id: 'ALL', name: 'Tất cả' });
      })
      .finally(() => setLoadingCats(false));
  }, []);

  // Debounce: cập nhật debouncedQuery 400ms sau lần gõ cuối
  // Timer bị clear mỗi khi searchQuery thay đổi → chỉ gọi API khi user dừng gõ
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!activeCategory) return;

    // Short-circuit: nếu query hiện tại là phần mở rộng của query đã biết trả về 0 kết quả
    // → bỏ qua fetch, hiển thị ngay "Không tìm thấy" mà không cần gọi API
    const trimmedQuery = debouncedQuery.trim().toLowerCase();
    const cachedNoResult = noResultQueryRef.current.toLowerCase();
    if (cachedNoResult && trimmedQuery.startsWith(cachedNoResult) && trimmedQuery !== cachedNoResult) {
      setProducts([]);
      setTotalPages(1);
      return;
    }

    setLoadingProds(true);
    setProducts([]);

    // BE dùng 0-indexed: trang 1 trên UI → gửi page=0 lên BE
    const bePageIndex = page - 1;

    const fetchProds = activeCategory.id === 'ALL'
      ? api.products.getAllPaged(bePageIndex, ITEMS_PER_PAGE, debouncedQuery)
      : api.products.getByCategoryPaged(activeCategory.id, bePageIndex, ITEMS_PER_PAGE, debouncedQuery);

    fetchProds
      .then(data => {
        // data là Page object: { content: [...], totalPages: N, totalElements: M, ... }
        const list = Array.isArray(data?.content) ? data.content : [];
        setTotalPages(Math.max(1, data?.totalPages ?? 1)); // tối thiểu 1 để tránh page bị clamp về 0
        // Ghi nhớ query nếu BE trả về 0 kết quả → dùng để skip các lần gõ tiếp theo
        if (list.length === 0 && debouncedQuery.trim()) {
          noResultQueryRef.current = debouncedQuery.trim();
        } else {
          noResultQueryRef.current = '';
        }
        setProducts(list.map(p => ({
          id: p.productId,
          name: p.name,
          price: p.price,
          image: p.imageUrl,
          badge: p.status === 'OUT_OF_STOCK' ? 'HẾT HÀNG' : null,
          rating: 4.5,
          reviewCount: 0,
          description: p.description,
          unit: p.unitName,
          status: p.status,
        })));
      })
      .catch(() => { setProducts([]); setTotalPages(1); })
      .finally(() => setLoadingProds(false));
  // debouncedQuery vào dep: gõ xong 400ms → fetch lại từ BE với từ khoá mới
  }, [activeCategory?.id, page, debouncedQuery]);

  // products đã được BE lọc + phân trang → không cần filter client-side nữa
  const filteredItems = products;

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    const start = Math.max(1, Math.min(page - half, totalPages - maxButtons + 1));
    const end = Math.min(totalPages, start + maxButtons - 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  // Reset trang + xóa no-result cache khi đổi category
  useEffect(() => {
    setSearchParams(prev => { prev.set('page', 1); return prev; });
    noResultQueryRef.current = '';
  }, [activeCategory?.id]);

  // Reset trang khi query tìm kiếm thay đổi
  useEffect(() => { setSearchParams(prev => { prev.set('page', 1); return prev; }); }, [debouncedQuery]);

  const categoryNames = categories.map(c => c.name);

  return (
    <>
      <Navbar currentPage="menu" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
      <div className="category-bar-wrapper">
        <CategoryTabs
          active={activeCategory?.name ?? ''}
          categories={categoryNames}
          onChange={name => {
            const cat = categories.find(c => c.name === name);
            if (cat) { setActiveCategory({ id: cat.categoryId, name: cat.name }); setSearchQuery(''); }
          }}
          searchQuery={searchQuery}
          onSearch={setSearchQuery}
        />
      </div>

      <main className="main-content">
        <div className="menu-container">
          {loadingCats || loadingProds ? (
            <div className="menu-grid">
              {Array.from({ length: ITEMS_PER_PAGE }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : filteredItems.length > 0 ? (
            <>
              <div className="menu-grid">
                {/* filteredItems = search filter trên data của trang hiện tại từ BE */}
                {filteredItems.map(item => (
                  <FoodCard
                    key={item.id}
                    item={item}
                    onAddToCart={cart.addToCart}
                    onViewDetail={() => navigate(`/menu/${item.id}`)}
                  />
                ))}
              </div>

              {/* Chỉ hiển thị pagination khi BE báo có nhiều hơn 1 trang */}
              {totalPages > 1 && (
                <div className="menu-pagination">
                  <button className="pg-arrow" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>‹</button>
                  {pageNumbers.map(n => (
                    <button key={n} className={page === n ? 'active' : ''} onClick={() => setPage(n)}>{n}</button>
                  ))}
                  <button className="pg-arrow" onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}>›</button>
                </div>
              )}
            </>
          ) : (
            <div className="no-results">
              <span>🔍</span>
              <p>Không tìm thấy món phù hợp</p>
            </div>
          )}
        </div>
      </main>
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} onQtyChange={cart.changeQty} tables={cart.allTables} selectedTableId={cart.selectedTableId} onTableChange={cart.setSelectedTableId} />}
    </>
  );
}

function DetailPageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  const { itemId } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [suggestedItems, setSuggestedItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setSuggestedItems([]);

    const mapProduct = p => ({
      id: p.productId,
      name: p.name,
      price: p.price,
      image: p.imageUrl,
      description: p.description,
      status: p.status,
    });

    let categoryId = null;

    api.products.getById(itemId)
      .then(p => {
        setItem({
          id: p.productId,
          name: p.name,
          price: p.price,
          image: p.imageUrl,
          badge: p.status === 'OUT_OF_STOCK' ? 'HẾT HÀNG' : null,
          description: p.description,
          unit: p.unit,
          status: p.status,
        });
        categoryId = p.category?.categoryId;
        return Promise.all([
          categoryId ? api.products.getByCategory(categoryId) : Promise.resolve([]),
          api.products.getAll(),
        ]);
      })
      .then(([catItems, allItems]) => {
        const seen = new Set([itemId]);
        const result = [];
        for (const p of (Array.isArray(catItems) ? catItems : [])) {
          if (!seen.has(p.productId) && result.length < 4) {
            seen.add(p.productId);
            result.push(mapProduct(p));
          }
        }
        if (result.length < 4) {
          for (const p of (Array.isArray(allItems) ? allItems : [])) {
            if (!seen.has(p.productId) && result.length < 4) {
              seen.add(p.productId);
              result.push(mapProduct(p));
            }
          }
        }
        setSuggestedItems(result);
      })
      .catch(() => { })
      .finally(() => setLoading(false));
  }, [itemId]);

  if (loading) {
    return (
      <>
        <Navbar currentPage="menu" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
        <div className="no-results" style={{ paddingTop: 80 }}>
          <span>⏳</span><p>Đang tải món ăn...</p>
        </div>
      </>
    );
  }

  if (!item) {
    return (
      <>
        <Navbar currentPage="menu" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
        <div className="no-results" style={{ paddingTop: 80 }}>
          <span>😕</span><p>Không tìm thấy món ăn này.</p>
          <button onClick={() => navigate('/menu')} style={{ marginTop: 12, color: 'var(--green-primary)', fontWeight: 600, background: 'none', cursor: 'pointer' }}>← Quay lại Menu</button>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar currentPage="menu" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
      <FoodDetail
        item={item}
        suggestedItems={suggestedItems}
        onBack={() => navigate('/menu')}
        onAddToCart={cart.addToCart}
        cartCount={cart.totalCount}
        onCartClick={() => cart.setCartOpen(true)}
        onSuggestedClick={(id) => navigate(`/menu/${id}`)}
      />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} onQtyChange={cart.changeQty} tables={cart.allTables} selectedTableId={cart.selectedTableId} onTableChange={cart.setSelectedTableId} />}
    </>
  );
}

function ReviewsPageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  const navigate = useNavigate();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.reviews.getAll()
      .then(data => setReviews(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Navbar currentPage="home" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
      <AllReviews
        reviews={reviews}
        loading={loading}
        onBack={() => navigate('/')}
      />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} onQtyChange={cart.changeQty} tables={cart.allTables} selectedTableId={cart.selectedTableId} onTableChange={cart.setSelectedTableId} />}
    </>
  );
}

function ReservationPageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  return (
    <>
      <Navbar currentPage="reservation" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
      <ReservationPage currentUser={currentUser} />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} onQtyChange={cart.changeQty} tables={cart.allTables} selectedTableId={cart.selectedTableId} onTableChange={cart.setSelectedTableId} />}
    </>
  );
}

function ProfilePageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  return (
    <>
      <Navbar currentPage="profile" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
      <ProfilePage />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} onQtyChange={cart.changeQty} tables={cart.allTables} selectedTableId={cart.selectedTableId} onTableChange={cart.setSelectedTableId} />}
    </>
  );
}

/* ─────────────────────────────────────────────────────────── *
 *  Shared: floating cart button
 * ─────────────────────────────────────────────────────────── */
function CartFloating({ cart }) {
  if (cart.totalCount === 0) return null;
  return (
    <button className="floating-cart-btn" onClick={() => cart.setCartOpen(true)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </svg>
      <span className="floating-cart-count">{cart.totalCount}</span>
    </button>
  );
}

/* ─────────────────────────────────────────────────────────── *
 *  Root App — only defines routes
 * ─────────────────────────────────────────────────────────── */
export default function App() {
  // Toast dùng cho lỗi đặt món (OUT_OF_STOCK, thiếu nguyên liệu, v.v.)
  const { showToast: showOrderToast, toastEl } = useToast();
  const cart = useCart({ showToast: showOrderToast });
  const navigate = useNavigate();
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState(null); // { username, roles } | null
  const [loginToast, setLoginToast] = useState(null);   // { username }

  // Decode JWT payload → { username, roles }
  const decodeJwtUser = (token) => {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const username = payload.sub || payload.username || null;
      const roleClaims = [
        ...(String(payload.scope || '').split(' ')),
        ...(Array.isArray(payload.roles) ? payload.roles : []),
        ...(Array.isArray(payload.authorities) ? payload.authorities : []),
        ...(payload.role ? [payload.role] : []),
      ];
      const roles = roleClaims
        .filter(Boolean)
        .map(r => String(r).replace(/^ROLE_/, '').toUpperCase());
      return username ? { username, roles } : null;
    } catch {
      return null;
    }
  };

  const showToast = (user) => {
    setCurrentUser(user);
    setLoginToast({ username: user.username });
    setTimeout(() => setLoginToast(null), 3000);
  };

  const handleLoginSuccess = (username) => {
    const token = localStorage.getItem('jwt_token');
    const user = (token ? decodeJwtUser(token) : null) || { username, roles: [] };
    showToast(user);
    if (user.roles.includes('ADMIN')) {
      navigate('/admin/reservations');
    }
    // Lấy avatarUrl từ DB (không có trong JWT) và merge vào currentUser
    api.users.getMyInfo()
      .then(info => setCurrentUser(prev => prev ? { ...prev, avatarUrl: info.avatarUrl || '' } : prev))
      .catch(() => {});
  };

  const handleLogout = () => {
    api.auth.logout().catch(() => { });
    setCurrentUser(null);
  };

  // Khôi phục auth từ localStorage khi mount
  useEffect(() => {
    const token = localStorage.getItem('jwt_token');
    if (token) {
      const user = decodeJwtUser(token);
      if (user) {
        setCurrentUser(user);
        // Lấy avatarUrl từ DB và merge vào state
        api.users.getMyInfo()
          .then(info => setCurrentUser(prev => prev ? { ...prev, avatarUrl: info.avatarUrl || '' } : prev))
          .catch(() => {});
      }
    }
    setAuthReady(true);
  }, []);

  if (!authReady) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', flexDirection: 'column', gap: 12 }}>
        <div style={{ width: 40, height: 40, border: '3px solid #e8f5e9', borderTop: '3px solid #4caf50', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{'@keyframes spin { to { transform: rotate(360deg); } }'}</style>
        <p style={{ color: '#4caf50', fontWeight: 500 }}>Đang kết nối...</p>
      </div>
    );
  }

  return (
    <div className="app">
      <Routes>
        {/* Customer routes */}
        <Route path="/" element={<HomePageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/menu" element={<MenuPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/menu/:itemId" element={<DetailPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/reviews" element={<ReviewsPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/reservation" element={<ReservationPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/profile" element={<ProfilePageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/table/:tableName" element={<TestTablePage />} />
        {/* Admin routes — AdminShell nhận currentUser object để kiểm tra role */}
        <Route path="/admin" element={<Navigate to="/admin/reservations" replace />} />
        <Route path="/admin/reservations" element={
          <AdminShell currentUser={currentUser} onLogout={handleLogout}>
            <AdminReservationManagement currentUser={currentUser} />
          </AdminShell>
        } />
        <Route path="/admin/menu" element={
          <AdminShell currentUser={currentUser} onLogout={handleLogout}>
            <AdminMenuManagement currentUser={currentUser} />
          </AdminShell>
        } />
        <Route path="/admin/storage" element={
          <AdminShell currentUser={currentUser} onLogout={handleLogout}>
            <AdminStorageManagement currentUser={currentUser} />
          </AdminShell>
        } />
        <Route path="/admin/users" element={
          <AdminShell currentUser={currentUser} onLogout={handleLogout}>
            <AdminUserManagement />
          </AdminShell>
        } />
        <Route path="/admin/transactions" element={
          <AdminShell currentUser={currentUser} onLogout={handleLogout}>
            <AdminTransactionManagement />
          </AdminShell>
        } />
        <Route path="/admin/orders" element={
          <AdminShell currentUser={currentUser} onLogout={handleLogout}>
            <AdminOrderManagement />
          </AdminShell>
        } />
        <Route path="/admin/statistics" element={
          <AdminShell currentUser={currentUser} onLogout={handleLogout}>
            <AdminStatisticsPage />
          </AdminShell>
        } />

        <Route path="*" element={<HomePageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
      </Routes>

      {/* AI Chatbot — floating, hiển thị trên mọi trang */}
      <ChatWidget />

      {/* Toast lỗi đặt món (OUT_OF_STOCK, thiếu nguyên liệu, v.v.) */}
      {toastEl}

      {/* Login Toast */}
      {loginToast && (
        <div style={{
          position: 'fixed', bottom: 28, right: 28, zIndex: 9999,
          background: 'linear-gradient(135deg, #1b5e20 0%, #2e7d32 100%)',
          color: '#fff', borderRadius: 14, padding: '14px 20px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.28)',
          display: 'flex', alignItems: 'center', gap: 12,
          animation: 'slideInToast 0.35s cubic-bezier(.22,.68,0,1.2)',
          minWidth: 220,
        }}>
          <style>{`
            @keyframes slideInToast {
              from { opacity: 0; transform: translateY(24px) scale(0.95); }
              to   { opacity: 1; transform: translateY(0)    scale(1); }
            }
          `}</style>
          <span style={{ fontSize: 22 }}>👤</span>
          <div>
            <div style={{ fontSize: 11, opacity: 0.75, marginBottom: 2 }}>Đã đăng nhập</div>
            <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: 0.3 }}>{loginToast.username}</div>
          </div>
        </div>
      )}
    </div>
  );
}
