import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useParams } from 'react-router-dom';
import Navbar from './components/Navbar';
import CategoryTabs from './components/CategoryTabs';
import FoodCard from './components/FoodCard';
import Cart from './components/Cart';
import FoodDetail from './components/FoodDetail';
import HomePage from './pages/HomePage';
import AllReviews from './pages/AllReviews';
import ReservationPage from './pages/ReservationPage';
import api from './services/apiService';
import './App.css';
import './index.css';

/* ─────────────────────────────────────────────────────────── *
 *  Cart state lives at the top – shared across all routes
 * ─────────────────────────────────────────────────────────── */
function useCart() {
  const [cartItems, setCartItems] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  const addToCart = (item) => {
    setCartItems(prev => {
      const existing = prev.find(ci => ci.id === item.id);
      if (existing) return prev.map(ci => ci.id === item.id ? { ...ci, qty: ci.qty + 1 } : ci);
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const removeFromCart = (id) => setCartItems(prev => prev.filter(ci => ci.id !== id));
  const clearCart = () => setCartItems([]);
  const totalCount = cartItems.reduce((sum, ci) => sum + ci.qty, 0);

  const placeOrder = async () => {
    if (cartItems.length === 0) return;
    try {
      const payload = {
        totalPrice: cartItems.reduce((sum, item) => sum + item.price * item.qty, 0),
        items: cartItems.map(item => ({
          priceInPurchase: item.price,
          quantity: item.qty,
          product: { productId: item.id }
        })),
        orderTables: [
          {
            table: { tableId: "c0f60c7a-4fe6-47ea-912a-643dd0aff7bb" }
          }
        ]
      };
      await api.orders.create(payload);
      alert('Đặt hàng thành công!');
      clearCart();
      setCartOpen(false);
    } catch (err) {
      alert('Lỗi đặt hàng: ' + err.message);
    }
  };

  return { cartItems, cartOpen, setCartOpen, addToCart, removeFromCart, clearCart, totalCount, placeOrder };
}

/* ─────────────────────────────────────────────────────────── *
 *  Pages
 * ─────────────────────────────────────────────────────────── */

function HomePageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  const navigate = useNavigate();
  return (
    <>
      <div className="home-navbar-wrapper">
        <Navbar currentPage="home" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
      </div>
      <HomePage onNavigate={(page) => navigate(page === 'menu' ? '/menu' : '/')} />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} />}
    </>
  );
}

function MenuPageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null); // { id, name }
  const [products, setProducts] = useState([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [loadingProds, setLoadingProds] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch categories khi mount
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

  // Fetch products khi đổi category
  useEffect(() => {
    if (!activeCategory) return;
    setLoadingProds(true);
    setProducts([]);

    const fetchProds = activeCategory.id === 'ALL'
      ? api.products.getAll()
      : api.products.getByCategory(activeCategory.id);

    fetchProds
      .then(data => {
        const list = Array.isArray(data) ? data : [];
        // Map field từ backend → format FoodCard dùng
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
      .catch(() => setProducts([]))
      .finally(() => setLoadingProds(false));
  }, [activeCategory?.id]);

  const filteredItems = searchQuery
    ? products.filter(i => i.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : products;

  // Tạo danh sách tab từ categories BE, fallback về chuỗi tên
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
            <div className="no-results"><span>⏳</span><p>Đang tải dữ liệu...</p></div>
          ) : filteredItems.length > 0 ? (
            <div className="menu-grid">
              {filteredItems.map(item => (
                <FoodCard
                  key={item.id}
                  item={item}
                  onAddToCart={cart.addToCart}
                  onViewDetail={() => navigate(`/menu/${item.id}`)}
                />
              ))}
            </div>
          ) : (
            <div className="no-results">
              <span>🔍</span>
              <p>Không tìm thấy món phù hợp</p>
            </div>
          )}
        </div>
      </main>
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} />}
    </>
  );
}

function DetailPageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  const { itemId } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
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
        // Fetch reviews cùng lúc
        return api.reviews.getByProduct(itemId);
      })
      .then(data => setReviews(Array.isArray(data) ? data : []))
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
        reviews={reviews}
        onBack={() => navigate('/menu')}
        onAddToCart={cart.addToCart}
        cartCount={cart.totalCount}
        onCartClick={() => cart.setCartOpen(true)}
        onViewAllReviews={() => navigate(`/menu/${itemId}/reviews`)}
      />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} />}
    </>
  );
}

function ReviewsPageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  const { itemId } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.products.getById(itemId),
      api.reviews.getByProduct(itemId),
    ])
      .then(([p, r]) => {
        setItem({ id: p.productId, name: p.name, rating: 4.5, reviewCount: Array.isArray(r) ? r.length : 0 });
        setReviews(Array.isArray(r) ? r : []);
      })
      .catch(() => { })
      .finally(() => setLoading(false));
  }, [itemId]);

  if (loading) {
    return (
      <>
        <Navbar currentPage="menu" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
        <div className="no-results" style={{ paddingTop: 80 }}><span>⏳</span><p>Đang tải...</p></div>
      </>
    );
  }

  if (!item) {
    return (
      <>
        <Navbar currentPage="menu" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
        <div className="no-results" style={{ paddingTop: 80 }}><span>😕</span><p>Không tìm thấy món ăn này.</p></div>
      </>
    );
  }

  return (
    <>
      <Navbar currentPage="menu" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
      <AllReviews
        item={item}
        reviews={reviews}
        onBack={() => navigate('/menu')}
        onBackToDetail={() => navigate(`/menu/${itemId}`)}
      />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} />}
    </>
  );
}

function ReservationPageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  return (
    <>
      <Navbar currentPage="reservation" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
      <ReservationPage />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} />}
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
  const cart = useCart();
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState(null); // username đang đăng nhập
  const [loginToast, setLoginToast] = useState(null);   // { username }

  // Decode username từ JWT payload
  const decodeJwtUsername = (token) => {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.sub || payload.username || null;
    } catch {
      return null;
    }
  };

  const showToast = (username) => {
    setCurrentUser(username);
    setLoginToast({ username });
    setTimeout(() => setLoginToast(null), 3000);
  };

  const handleLoginSuccess = (username) => showToast(username);

  const handleLogout = () => {
    api.auth.logout().catch(() => { });
    setCurrentUser(null);
  };

  // Đảm bảo lấy JWT token từ localStorage TRƯỚC khi render màn hình (nếu có)
  useEffect(() => {
    const token = localStorage.getItem('jwt_token');
    if (token) {
      const username = decodeJwtUsername(token);
      if (username) setCurrentUser(username);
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
        <Route path="/" element={<HomePageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/menu" element={<MenuPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/menu/:itemId" element={<DetailPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/menu/:itemId/reviews" element={<ReviewsPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/reservation" element={<ReservationPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="*" element={<HomePageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
      </Routes>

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
