import React, { useState, useEffect, useMemo } from 'react';
import { Routes, Route, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Navbar from './components/Navbar';
import CategoryTabs from './components/CategoryTabs';
import FoodCard from './components/FoodCard';
import Cart from './components/Cart';
import FoodDetail from './components/FoodDetail';
import HomePage from './pages/HomePage';
import AllReviews from './pages/AllReviews';
import ReviewsPage from './pages/ReviewsPage';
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
import api from './services/apiService';
import './App.css';
import './index.css';

/* ─────────────────────────────────────────────────────────── *
 *  Cart state lives at the top – shared across all routes
 * ─────────────────────────────────────────────────────────── */
function useCart() {
  const [cartItems, setCartItems] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [allTables, setAllTables] = useState([]);
  const [selectedTableId, setSelectedTableId] = useState('');

  useEffect(() => {
    api.tables.getAll()
      .then(data => setAllTables(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  const addToCart = (item) => {
    setCartItems(prev => {
      const existing = prev.find(ci => ci.id === item.id);
      if (existing) return prev.map(ci => ci.id === item.id ? { ...ci, qty: ci.qty + 1 } : ci);
      return [...prev, { ...item, qty: 1 }];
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
    if (!selectedTableId) { alert('Vui lòng chọn bàn trước khi đặt hàng'); return; }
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
      alert('Đặt hàng thành công!');
      clearCart();
      setCartOpen(false);
    } catch (err) {
      alert('Lỗi đặt hàng: ' + err.message);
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

function HomePageRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  const navigate = useNavigate();
  const homeLinks = [
    { label: 'Trang chủ', path: '/' },
    { label: 'Thực đơn', path: '/menu' },
    { label: 'Đặt bàn', path: '/reservation' },
    { label: 'Đánh giá', path: '/reviews' },
    { label: 'Hồ sơ', path: '/profile', authOnly: true },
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

  const activeCategoryId = activeCategory?.id;
  useEffect(() => {
    if (!activeCategoryId) return;
    setTimeout(() => {
      setLoadingProds(true);
      setProducts([]);
    }, 0);

    const fetchProds = activeCategoryId === 'ALL'
      ? api.products.getAll()
      : api.products.getByCategory(activeCategoryId);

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
  }, [activeCategoryId]);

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

function ReviewsPageStandaloneRoute({ cart, currentUser, onLoginSuccess, onLogout }) {
  return (
    <>
      <Navbar currentPage="reviews" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
      <ReviewsPage />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} />}
    </>
  );
}

function ProfilePageRoute({ cart, currentUser, onLoginSuccess, onLogout, onUserUpdate }) {
  return (
    <>
      <Navbar currentPage="profile" currentUser={currentUser} onLoginSuccess={onLoginSuccess} onLogout={onLogout} />
      <ProfilePage onUserUpdate={onUserUpdate} />
      <CartFloating cart={cart} />
      {cart.cartOpen && <Cart items={cart.cartItems} onClose={() => cart.setCartOpen(false)} onRemove={cart.removeFromCart} onClear={cart.clearCart} onOrder={cart.placeOrder} />}
    </>
  );
}


/* ─────────────────────────────────────────────────────────── *
 *  Root App — only defines routes
 * ─────────────────────────────────────────────────────────── */
export default function App() {
  const cart = useCart();
  const [currentUser, setCurrentUser] = useState(() => {
    const token = localStorage.getItem('jwt_token');
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const username = payload.sub || payload.username || null;
        const roles = Array.isArray(payload.roles)
          ? payload.roles
          : typeof payload.scope === 'string'
            ? payload.scope.split(' ')
            : [];
        return username ? { username, roles } : null;
      } catch {
        return null;
      }
    }
    return null;
  });
  const [loginToast, setLoginToast] = useState(null); // { username }

  useEffect(() => {
    const token = localStorage.getItem('jwt_token');
    if (token) {
      console.log('[App] Token exists, fetching getMyInfo...');
      api.users.getMyInfo()
        .then(userObj => {
          console.log('[App] getMyInfo success:', userObj);
          if (userObj) {
            setCurrentUser(prev => {
              const updated = {
                ...prev,
                username: userObj.displayName || userObj.userName || prev?.username,
                avatarUrl: userObj.avatarUrl || '',
                roles: userObj.role ? [userObj.role] : prev?.roles || []
              };
              console.log('[App] Updating currentUser state:', updated);
              return updated;
            });
          }
        })
        .catch(err => {
          console.error('Lỗi khi tải thông tin người dùng lúc khởi chạy:', err);
        });
    }
  }, []);

  /** Giải mã roles từ JWT vừa được lưu vào localStorage sau khi đăng nhập */
  function buildUserFromToken(username) {
    const token = localStorage.getItem('jwt_token');
    if (!token) return { username, roles: [] };
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const roles = Array.isArray(payload.roles)
        ? payload.roles
        : typeof payload.scope === 'string'
          ? payload.scope.split(' ')
          : [];
      return { username, roles };
    } catch {
      return { username, roles: [] };
    }
  }

  const showToast = (userObj) => {
    setCurrentUser(userObj);
    const username = typeof userObj === 'string' ? userObj : userObj?.username;
    setLoginToast({ username });
    setTimeout(() => setLoginToast(null), 3000);
  };

  const handleLoginSuccess = (username) => {
    const initialUser = buildUserFromToken(username);
    console.log('[App] handleLoginSuccess, initialUser:', initialUser);
    showToast(initialUser);
    
    api.users.getMyInfo()
      .then(userObj => {
        console.log('[App] handleLoginSuccess getMyInfo success:', userObj);
        if (userObj) {
          setCurrentUser(prev => {
            const updated = {
              ...prev,
              username: userObj.displayName || userObj.userName || prev?.username,
              avatarUrl: userObj.avatarUrl || '',
              roles: userObj.role ? [userObj.role] : prev?.roles || []
            };
            console.log('[App] handleLoginSuccess updating currentUser state:', updated);
            return updated;
          });
        }
      })
      .catch(err => {
        console.error('Lỗi khi tải thông tin chi tiết người dùng sau đăng nhập:', err);
      });
  };

  const handleLogout = () => {
    api.auth.logout().catch(() => { });
    setCurrentUser(null);
  };


  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<HomePageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/menu" element={<MenuPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/menu/:itemId" element={<DetailPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/menu/:itemId/reviews" element={<ReviewsPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/reservation" element={<ReservationPageRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/reviews" element={<ReviewsPageStandaloneRoute cart={cart} currentUser={currentUser} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />} />
        <Route path="/profile" element={
          <ProfilePageRoute 
            cart={cart} 
            currentUser={currentUser} 
            onLoginSuccess={handleLoginSuccess} 
            onLogout={handleLogout} 
            onUserUpdate={(updatedUser) => {
              setCurrentUser(prev => {
                if (!prev) return null;
                return {
                  ...prev,
                  username: updatedUser.displayName || updatedUser.userName || prev.username,
                  avatarUrl: updatedUser.avatarUrl || '',
                };
              });
            }}
          />
        } />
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
            <AdminUserManagement currentUser={currentUser} />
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
