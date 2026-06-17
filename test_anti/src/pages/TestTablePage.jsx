// ⚠️  TEMPLATE METHOD PATTERN — KILL SWITCH
// Đặt thành false để tắt hoàn toàn, hệ thống cũ sẽ chạy như bình thường.
// Đặt thành true để dùng endpoint /checkout/v2 (Template Method BE).
const USE_TEMPLATE_METHOD = true;

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import CategoryTabs from '../components/CategoryTabs';
import FoodCard from '../components/FoodCard';
import Cart from '../components/Cart';
import { useToast } from '../components/Toast';
import api from '../services/apiService';
import './TestTablePage.css';

const fmt     = n  => typeof n === 'number' ? Math.round(n).toLocaleString('vi-VN') + ' đ' : '—';
const shortId = id => id ? `…${id.slice(-10)}` : '—';
const fmtDate = dt => dt ? new Date(dt).toLocaleString('vi-VN') : '—';

const decodeJwtUser = (token) => {
  try { const p = JSON.parse(atob(token.split('.')[1])); return p.sub || p.username || null; }
  catch { return null; }
};

const STATUS_MAP = {
  PENDING:          ['Chờ xử lý',      'pending'],
  CONFIRMED:        ['Đã xác nhận',    'confirmed'],
  ARRIVED:          ['Đang phục vụ',   'arrived'],
  COMPLETED:        ['Hoàn thành',     'completed'],
  CANCELLED:        ['Đã hủy',         'cancelled'],
  NO_SHOW:          ['Không đến',      'noshow'],
  PREPARE:          ['Đang nấu',       'prepare'],
  AWAITING_PAYMENT: ['Chờ thanh toán', 'awaiting'],
  PAID:             ['Đã thanh toán',  'paid'],
  CASH:             ['Tiền mặt',       'cash'],
  MOMO:             ['MoMo',           'momo'],
  SUCCESS:          ['Thành công',     'paid'],
  FAILED:           ['Thất bại',       'noshow'],
};

function Badge({ status }) {
  const [label, cls] = STATUS_MAP[status] || [status, ''];
  return <span className={`tt-badge ${cls}`}>{label}</span>;
}

function CartFloatingBtn({ count, onClick, onCheckout, orderLoading }) {
  const [confirming, setConfirming] = React.useState(false);

  const handleCheckoutClick = () => setConfirming(true);
  const handleConfirm = () => { setConfirming(false); onCheckout(); };
  const handleCancel  = () => setConfirming(false);

  return (
    <div className="floating-cart-group">
      {confirming && (
        <div className="floating-confirm-overlay" onClick={handleCancel}>
          <div className="floating-confirm-box" onClick={e => e.stopPropagation()}>
            <p>Xác nhận thanh toán ?</p>
            <div className="floating-confirm-actions">
              <button className="floating-confirm-yes" onClick={handleConfirm}>Xác nhận</button>
              <button className="floating-confirm-no"  onClick={handleCancel}>Hủy</button>
            </div>
          </div>
        </div>
      )}
      {count > 0 && (
        <button className="floating-cart-btn" onClick={onClick}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </svg>
          <span className="floating-cart-count">{count}</span>
        </button>
      )}
      <button className="floating-checkout-btn" onClick={handleCheckoutClick} disabled={orderLoading}>
        {orderLoading
          ? <span className="tt-spin" />
          : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
        }
      </button>
    </div>
  );
}

export default function TestTablePage() {
  const navigate = useNavigate();
  const { tableName } = useParams();
  const { showToast, toastEl } = useToast();

  // ── View ──────────────────────────────────────────────
  const [activeView, setActiveView] = useState('menu');

  // ── Auth ─────────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState(null);

  // ── Reservation + Table ───────────────────────────────
  const [reservation,  setReservation]  = useState(null);
  const [targetTable,  setTargetTable]  = useState(null);
  const [resLoading,  setResLoading]   = useState(false);
  const [resChecked,  setResChecked]   = useState(false);
  const [resError,    setResError]     = useState('');

  // ── Cart ──────────────────────────────────────────────
  const [cartItems, setCartItems] = useState([]);
  const [cartOpen,  setCartOpen]  = useState(false);

  // ── Menu ─────────────────────────────────────────────
  const [categories,     setCategories]     = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [menuItems,      setMenuItems]      = useState([]);
  const [loadingCats,    setLoadingCats]    = useState(false);
  const [loadingProds,   setLoadingProds]   = useState(false);
  const [searchQuery,    setSearchQuery]    = useState('');
  const [page,           setPage]           = useState(1);
  const [totalPages,     setTotalPages]     = useState(1);
  const ITEMS_PER_PAGE = 12;

  // ── Order ─────────────────────────────────────────────
  const [order,        setOrder]        = useState(null);
  const [orderLoading, setOrderLoading] = useState(false);
  const [orderError,   setOrderError]   = useState('');

  // ── Transactions ──────────────────────────────────────
  const [txList,    setTxList]    = useState([]);
  const [txLoading, setTxLoading] = useState(false);

  // ── Multi-table: tất cả orders thuộc cùng reservation ─
  const [allReservationOrders, setAllReservationOrders] = useState([]);

  // ── MoMo ─────────────────────────────────────────────
  const [momoUrl,     setMomoUrl]     = useState('');
  const [momoLoading, setMomoLoading] = useState(false);

  // ── Chọn phương thức thanh toán (khi order đang PREPARE) ───
  const [payMethod, setPayMethod] = useState('CASH');

  // ── Table occupied by another user (walk-in) ──────────────
  const [tableOccupiedByOther, setTableOccupiedByOther] = useState(false);
  const currentUserRef = React.useRef(null);

  // ── Cash payment requested (waiting for staff to collect) ─
  const [cashRequested, setCashRequested] = useState(false);

  // ── Pre-login ─────────────────────────────────────────
  const [loginMode,  setLoginMode]  = useState(null); // null | 'personal' | 'table'
  const [loginForm,  setLoginForm]  = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [wrongUser,  setWrongUser]  = useState(false);
  const googleBtnRef = React.useRef(null);
  // Snapshot items of order at load time — used to show separator between original and added items
  const userOrderSnapshotRef = React.useRef(null);

  // ── Loaders ───────────────────────────────────────────
  const loadOpenOrderForTable = useCallback(async () => {
    try {
      // Bước 1: tìm trong orders của user hiện tại
      const myOrders = await api.orders.getMy().catch(() => []);
      const existing = (Array.isArray(myOrders) ? myOrders : []).find(o =>
        ['PENDING', 'PREPARE', 'AWAITING_PAYMENT'].includes(o.orderStatus) &&
        o.orderTables?.some(ot => ot.table?.tableName === tableName)
      );
      if (existing) {
        const full = await api.orders.getById(existing.orderId);
        setOrder(full);
        userOrderSnapshotRef.current = new Map(
          (full.items || []).map(it => [it.product?.productId, it.quantity])
        );
        return full;
      }
      // Bước 2: fallback — tìm order active của BÀN NÀY bất kể ai tạo
      // (trường hợp order được tạo bởi tài khoản bàn table_N hoặc user khác)
      const tableActive = await api.orders.getActiveByTable(tableName).catch(() => null);
      if (tableActive?.orderId) {
        const full = await api.orders.getById(tableActive.orderId).catch(() => tableActive);
        setOrder(full);
        userOrderSnapshotRef.current = new Map(
          (full.items || []).map(it => [it.product?.productId, it.quantity])
        );
        return full;
      }
      return null;
    } catch { return null; }
  }, [tableName]);

  const loadReservationOrders = useCallback(async (reservationId) => {
    if (!reservationId) return;
    try {
      const data = await api.orders.getByReservation(reservationId);
      setAllReservationOrders(Array.isArray(data) ? data : []);
    } catch { /* ignore */ }
  }, []);

  const loadReservationAndTable = useCallback(async () => {
    setResLoading(true); setResChecked(false); setResError('');
    try {
      const tableList = await api.tables.getAll();
      const found = (Array.isArray(tableList) ? tableList : []).find(t => t.tableName === tableName) ?? null;
      setTargetTable(found);

      // Đánh dấu bàn đang có người ngay khi đăng nhập
      if (found?.tableId) {
        api.tables.occupy(found.tableId).catch(() => {});
      }

      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      const resList = await api.reservations.getByTableAndDate(tableName, today);
      const now = new Date();
      // ARRIVED: khách đang ngồi — không check time window, giữ đến khi thanh toán xong
      // CONFIRMED: phải nằm trong khung giờ đã đặt
      const active = (Array.isArray(resList) ? resList : []).find(r => {
        if (r.reservationStatus === 'ARRIVED') return true;
        if (r.reservationStatus !== 'CONFIRMED') return false;
        return new Date(r.startTime) <= now && now <= new Date(r.endTime);
      });
      setReservation(active ?? null);
      let foundOrder = null;
      if (!active) {
        setResError('');
        foundOrder = await loadOpenOrderForTable();
        // Nếu bàn OCCUPIED nhưng không tìm thấy order của user này → bàn đang dùng bởi người khác.
        // Ngoại lệ: tài khoản bàn mặc định (table_xxx) luôn được phép vào bàn của mình,
        // kể cả khi trạng thái OCCUPIED do chính họ để lại từ lần đăng nhập trước (F5 / refresh).
        const isOwnTableAccount = currentUserRef.current === `table_${tableName}`;
        if (found?.tableStatus === 'OCCUPIED' && !foundOrder && !isOwnTableAccount) {
          setTableOccupiedByOther(true);
        } else {
          setTableOccupiedByOther(false);
        }
      } else if (active.reservationStatus === 'ARRIVED') {
        // loadOpenOrderForTable giờ đã fallback sang getActiveByTable,
        // bắt được cả order của tài khoản bàn table_N
        const [fo, reservationOrders] = await Promise.all([
          loadOpenOrderForTable(),
          api.orders.getByReservation(active.reservationId).catch(() => []),
        ]);
        foundOrder = fo;
        setAllReservationOrders(Array.isArray(reservationOrders) ? reservationOrders : []);
        setTableOccupiedByOther(false);
      } else {
        setTableOccupiedByOther(false);
      }
      // Khôi phục cashRequested từ localStorage khi có order
      if (foundOrder?.orderId) {
        const stored = localStorage.getItem(`cashReq_${foundOrder.orderId}`);
        setCashRequested(stored === '1');
      }
    } catch (err) {
      setResError(err.message || 'Không tải được reservation');
    } finally { setResLoading(false); setResChecked(true); }
  }, [tableName, loadOpenOrderForTable, loadReservationOrders]);

  const loadCategories = useCallback(async () => {
    setLoadingCats(true);
    try {
      const data = await api.categories.getAll();
      const list = Array.isArray(data) ? data : [];
      const all = { categoryId: 'ALL', name: 'Tất cả' };
      setCategories([all, ...list]);
      setActiveCategory({ id: 'ALL', name: 'Tất cả' });
    } catch {
      setCategories([{ categoryId: 'ALL', name: 'Tất cả' }]);
      setActiveCategory({ id: 'ALL', name: 'Tất cả' });
    } finally { setLoadingCats(false); }
  }, []);

  const loadTx = useCallback(async (orderId) => {
    if (!orderId) return;
    setTxLoading(true);
    try {
      const data = await api.transactions.getByOrder(orderId);
      setTxList(Array.isArray(data) ? data : []);
    } catch { /* ignore */ }
    finally { setTxLoading(false); }
  }, []);

  // ── Effects ───────────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem('jwt_token');
    if (token) {
      const u = decodeJwtUser(token);
      if (u) setCurrentUser(u);
    }
  }, []);

  // Giữ ref đồng bộ để loadReservationAndTable dùng mà không cần trong deps
  useEffect(() => { currentUserRef.current = currentUser; }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    loadReservationAndTable();
    loadCategories();
  }, [currentUser, loadReservationAndTable, loadCategories]);

  useEffect(() => {
    if (!activeCategory) return;
    setLoadingProds(true);
    setMenuItems([]);
    const bePageIndex = page - 1;
    const fetchProds = activeCategory.id === 'ALL'
      ? api.products.getAllPaged(bePageIndex, ITEMS_PER_PAGE)
      : api.products.getByCategoryPaged(activeCategory.id, bePageIndex, ITEMS_PER_PAGE);
    fetchProds
      .then(data => {
        const list = Array.isArray(data?.content) ? data.content : [];
        setTotalPages(data?.totalPages ?? 1);
        setMenuItems(list.map(p => ({
          id: p.productId, name: p.name, price: p.price,
          image: p.imageUrl, badge: p.status === 'OUT_OF_STOCK' ? 'HẾT HÀNG' : null,
          rating: 4.5, reviewCount: 0, description: p.description,
          unit: p.unitName, status: p.status,
        })));
      })
      .catch(() => { setMenuItems([]); setTotalPages(1); })
      .finally(() => setLoadingProds(false));
  }, [activeCategory?.id, page]);

  useEffect(() => {
    if (order?.orderId) loadTx(order.orderId);
  }, [order?.orderId, order?.orderStatus, loadTx]);

  // Sync cashRequested with localStorage when order id changes
  useEffect(() => {
    if (order?.orderId) {
      const stored = localStorage.getItem(`cashReq_${order.orderId}`);
      setCashRequested(stored === '1');
    } else {
      setCashRequested(false);
    }
  }, [order?.orderId]);

  // Clear cashRequested flag once order is PAID
  useEffect(() => {
    if (order?.orderStatus === 'PAID' && order?.orderId) {
      localStorage.removeItem(`cashReq_${order.orderId}`);
      setCashRequested(false);
    }
  }, [order?.orderStatus, order?.orderId]);

  // Guest = không phải chủ reservation nhưng bàn đang có order active → được thêm món, không được thanh toán
  const isGuest = wrongUser && !!order;

  // Poll cho guest: khi chủ bàn thanh toán xong → guest tự động về trang chủ
  useEffect(() => {
    if (!isGuest || !order?.orderId) return;
    if (!['PENDING', 'PREPARE', 'AWAITING_PAYMENT'].includes(order.orderStatus)) return;
    const orderId = order.orderId;
    const timer = setInterval(async () => {
      try {
        const refreshed = await api.orders.getById(orderId);
        if (!refreshed) return;
        setOrder(refreshed);
        if (refreshed.orderStatus === 'PAID' || refreshed.orderStatus === 'CANCELLED') {
          clearInterval(timer);
          const msg = refreshed.orderStatus === 'PAID'
            ? '✅ Đơn hàng đã thanh toán. Cảm ơn bạn đã dùng bữa!'
            : '❌ Đơn hàng đã bị hủy.';
          showToast(msg, refreshed.orderStatus === 'PAID' ? 'success' : 'error');
          window.setTimeout(() => navigate('/'), 2500);
        }
      } catch { /* silent */ }
    }, 5000);
    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGuest, order?.orderId, order?.orderStatus]);

  // Poll khi đang chờ admin xác nhận tiền mặt
  // Cứ 3 giây check 1 lần; khi PAID → hiện toast + redirect/logout tự động
  useEffect(() => {
    if (!cashRequested || !order?.orderId || order.orderStatus !== 'PREPARE') return;
    const orderId = order.orderId;
    const timer = setInterval(async () => {
      try {
        const refreshed = await api.orders.getById(orderId);
        if (refreshed?.orderStatus === 'PAID') {
          clearInterval(timer);
          localStorage.removeItem(`cashReq_${orderId}`);
          setOrder(refreshed);
          setCashRequested(false);
          showToast('✅ Thanh toán thành công! Cảm ơn bạn đã dùng bữa.', 'success');
          if (currentUserRef.current?.startsWith('table_')) {
            window.setTimeout(handleLogout, 2500);
          } else {
            window.setTimeout(() => navigate('/'), 2500);
          }
        }
      } catch { /* silent — sẽ thử lại vòng tiếp */ }
    }, 3000);
    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cashRequested, order?.orderId, order?.orderStatus]);

  // Reset về trang 1 khi đổi category hoặc search
  useEffect(() => { setPage(1); }, [activeCategory?.id, searchQuery]);

  // Kiểm tra xem người dùng hiện tại có khớp với chủ reservation không
  useEffect(() => {
    if (!reservation || !currentUser) { setWrongUser(false); return; }
    const ownerName = reservation.user?.userName;
    const isMultiTableReservation = (reservation.reservationTables?.length ?? 0) > 1;
    if (reservation.reservationStatus === 'ARRIVED') {
      // Reservation nhiều bàn: khi đã ARRIVED (khách đã check-in, do tự gọi món hoặc
      // do admin xác nhận tại lễ tân), mở quyền dùng bàn cho BẤT KỲ tài khoản nào —
      // mỗi bàn tự tạo order riêng, không cần đúng tài khoản đã đặt mới gọi được món.
      if (isMultiTableReservation) { setWrongUser(false); return; }
      // Reservation 1 bàn: giữ rule cũ — chỉ đúng chủ reservation mới được dùng bàn.
      // Nếu không lấy được ownerName thì cũng block (an toàn hơn là cho qua)
      setWrongUser(!ownerName || ownerName !== currentUser);
    } else if (ownerName && ownerName !== currentUser) {
      setWrongUser(true);
    } else {
      setWrongUser(false);
    }
  }, [reservation, currentUser]);

  // Nếu tài khoản bàn (walk-in) đăng nhập vào bàn đang có reservation ARRIVED
  // → tự động đăng xuất và chuyển sang form đăng nhập cá nhân
  useEffect(() => {
    if (!wrongUser || !currentUser) return;
    if (!currentUser.startsWith('table_')) return;
    api.auth.logout().catch(() => {});
    localStorage.removeItem('jwt_token');
    setCurrentUser(null);
    setWrongUser(false);
    setLoginMode('personal');
    setLoginError('Bàn này đang có đặt bàn. Vui lòng đăng nhập bằng tài khoản đã đặt bàn để tiếp tục.');
    setReservation(null); setResChecked(false); setResError('');
    setOrder(null); setTxList([]); setMomoUrl('');
    setCartItems([]); setCartOpen(false);
    setActiveView('menu');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrongUser, currentUser]);

  // Khởi tạo nút Google Sign-In trong form đăng nhập cá nhân
  useEffect(() => {
    if (loginMode !== 'personal') return;
    const timer = setTimeout(() => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
        callback: async (googleResponse) => {
          setLoginError('');
          try {
            await api.auth.loginWithGoogle(googleResponse.credential);
            const token = localStorage.getItem('jwt_token');
            const u = decodeJwtUser(token);
            if (u) setCurrentUser(u);
          } catch (err) {
            setLoginError(err.message || 'Đăng nhập Google thất bại');
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        width: googleBtnRef.current.offsetWidth || 260,
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [loginMode]);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    const start = Math.max(1, Math.min(page - half, totalPages - maxButtons + 1));
    const end = Math.min(totalPages, start + maxButtons - 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  // ── Auth handlers ─────────────────────────────────────
  const handleLoginSuccess = (username) => setCurrentUser(username);

  const handleLogout = async () => {
    // Nếu chưa có đơn hàng thì trả bàn về trạng thái trống
    if (targetTable?.tableId && !order) {
      api.tables.release(targetTable.tableId).catch(() => {});
    }
    api.auth.logout().catch(() => {});
    setCurrentUser(null);
    setWrongUser(false);
    setTableOccupiedByOther(false);
    setCashRequested(false);
    setLoginMode(null); setLoginForm({ username: '', password: '' }); setLoginError('');
    setReservation(null); setResChecked(false); setResError('');
    setOrder(null); setTxList([]); setMomoUrl('');
    setCartItems([]); setCartOpen(false);
    setActiveView('menu');
  };

  const logoutAfterPayment = () => {
    if (currentUserRef.current?.startsWith('table_')) {
      // Tài khoản bàn: đăng xuất để bàn sẵn sàng phục vụ khách tiếp theo
      window.setTimeout(handleLogout, 2000);
    } else {
      // Tài khoản cá nhân: chuyển về trang chủ (giữ nguyên phiên đăng nhập)
      window.setTimeout(() => navigate('/'), 2000);
    }
  };

  const handleAutoLogin = async () => {
    setLoginMode('table');
    setLoginError('');
    try {
      await api.auth.login(`table_${tableName}`, 'table123');
      const token = localStorage.getItem('jwt_token');
      const u = decodeJwtUser(token);
      if (u) setCurrentUser(u);
    } catch {
      setLoginMode(null);
      setLoginError('Tài khoản bàn chưa được khởi tạo. Vui lòng khởi động lại server.');
    }
  };

  const handleManualLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      await api.auth.login(loginForm.username, loginForm.password);
      const token = localStorage.getItem('jwt_token');
      const u = decodeJwtUser(token);
      if (u) setCurrentUser(u);
    } catch (err) {
      setLoginError(err.message || 'Đăng nhập thất bại');
    }
  };

  // ── Cart handlers ─────────────────────────────────────
  const addToCart = (item, qty = 1) => {
    setCartItems(prev => {
      const ex = prev.find(ci => ci.id === item.id);
      if (ex) return prev.map(ci => ci.id === item.id ? { ...ci, qty: ci.qty + qty } : ci);
      return [...prev, { ...item, qty }];
    });
  };
  const removeFromCart = (id) => setCartItems(prev => prev.filter(ci => ci.id !== id));
  const changeQty = (id, newQty) => {
    if (newQty <= 0) removeFromCart(id);
    else setCartItems(prev => prev.map(ci => ci.id === id ? { ...ci, qty: newQty } : ci));
  };
  const clearCart = () => setCartItems([]);
  const cartCount = cartItems.reduce((s, ci) => s + ci.qty, 0);

  // Cho phép thêm món trực tiếp vào order khi đang PENDING hoặc PREPARE.
  // PENDING  = đơn vừa tạo, bếp chưa nhận → vẫn có thể chỉnh.
  // PREPARE  = bếp đang nấu → nhà hàng vẫn chấp nhận món thêm trước khi thanh toán.
  // Các trạng thái còn lại (AWAITING_PAYMENT, PAID, CANCELLED) → không cho thêm.
  const canAddToExistingOrder = !!order &&
    (order.orderStatus === 'PENDING' || order.orderStatus === 'PREPARE');

  const addToExistingOrder = async (item) => {
    if (!order?.orderId) return;
    setOrderLoading(true); setOrderError('');
    try {
      await api.orderItems.addToOrder(order.orderId, item.id, {
        quantity: 1,
        priceInPurchase: item.price,
      });
      const refreshed = await api.orders.getById(order.orderId);
      setOrder(refreshed);
    } catch (err) {
      showToast(err.message || 'Thêm món vào đơn thất bại');
    } finally { setOrderLoading(false); }
  };

  // ── Tạo đơn hoặc thêm món vào đơn hiện có ───────────
  const handleThanhToan = async () => {
    if (!cartItems.length) return;
    if (!targetTable) { setOrderError(`Không tìm thấy bàn ${tableName}`); return; }
    if (wrongUser && !order) { setOrderError('Bàn này đang có reservation của tài khoản khác'); return; }
    if (!reservation && (!resChecked || resError)) { setOrderError('Không kiểm tra được reservation của bàn'); return; }

    // Order da sang thanh toan/hoan tat thi khong duoc nhan them mon; BE cung chan rule nay.
    if (order && !canAddToExistingOrder) {
      showToast('Đơn hiện tại không còn cho phép thêm món.');
      setActiveView('info');
      return;
    }

    setCartOpen(false);
    setOrderLoading(true); setOrderError('');
    try {
      if (!order) {
        // Chưa có order → tạo mới.
        // Truyền reservationId để BE gắn FK reservation_id vào orders table;
        // walk-in order (không từ reservation) để null → BE xử lý null-safe.
        const result = await api.orders.create({
          totalPrice: 0,
          reservationId: reservation?.reservationId ?? null,
          items: cartItems.map(ci => ({
            priceInPurchase: 0, quantity: ci.qty, product: { productId: ci.id },
          })),
          // Mỗi bàn luôn tạo order riêng của chính nó — kể cả khi reservation gồm nhiều bàn.
          // (Trước đây gửi cả reservation.reservationTables khiến 1 order "nuốt" hết các bàn
          // trong cụm, làm chết tính năng multi-table bulk checkout.)
          orderTables: [{ table: { tableId: targetTable.tableId } }],
        });
        setCartItems([]);
        // Fetch lại để có items đầy đủ từ BE
        const full = await api.orders.getById(result.orderId);
        setOrder(full);
        userOrderSnapshotRef.current = new Map(
          (full.items || []).map(it => [it.product?.productId, it.quantity])
        );

        if (reservation?.reservationId) {
          try {
            await api.reservations.changeStatus(reservation.reservationId, 'ARRIVED');
            setReservation(prev => ({ ...prev, reservationStatus: 'ARRIVED' }));
          } catch { /* silent */ }
        }
      } else {
        // Đã có order (PENDING/PREPARE) → thêm từng món qua OrderItem API
        for (const ci of cartItems) {
          await api.orderItems.addToOrder(order.orderId, ci.id, {
            quantity: ci.qty,
            priceInPurchase: ci.price,
          });
        }
        setCartItems([]);
        const refreshed = await api.orders.getById(order.orderId);
        setOrder(refreshed);
      }
      setActiveView('info');
    } catch (err) {
      showToast(err.message || 'Tạo đơn thất bại');
    } finally { setOrderLoading(false); }
  };

  // ── Order status actions ──────────────────────────────
  const handleChangeOrderStatus = async (newStatus) => {
    setOrderLoading(true); setOrderError('');
    try {
      const result = await api.orders.changeStatus(order.orderId, newStatus);
      setOrder(result);
      if (newStatus === 'PAID') {
        await loadReservationAndTable();
        logoutAfterPayment();
      }
    } catch (err) {
      showToast(err.message || 'Đổi trạng thái thất bại');
    } finally { setOrderLoading(false); }
  };

  const handleInitMomo = async () => {
    setMomoLoading(true); setOrderError('');
    try {
      const result = await api.payment.momo.initiate(order.orderId);
      if (result?.payUrl) setMomoUrl(result.payUrl);
      setOrder(await api.orders.getById(order.orderId));
    } catch (err) {
      showToast(err.message || 'Khởi tạo MoMo thất bại');
    } finally { setMomoLoading(false); }
  };

  // ⚠️  KILL SWITCH: Nếu USE_TEMPLATE_METHOD = false, hàm này không bao giờ được gọi.
  //     Toàn bộ luồng CASH/MOMO vẫn đi qua handleChangeOrderStatus và handleInitMomo.
  const handleCheckoutV2 = async (method) => {
    if (!order?.orderId) return;
    setOrderLoading(true);
    try {
      const result = await api.checkoutV2.checkout(order.orderId, method);
      if (method === 'MOMO' && result?.payUrl) setMomoUrl(result.payUrl);
      const refreshed = await api.orders.getById(order.orderId);
      setOrder(refreshed);
      if (refreshed.orderStatus === 'PAID') {
        await loadReservationAndTable();
        logoutAfterPayment();
      }
      showToast(result?.message || 'Thanh toán thành công', 'success');
    } catch (err) {
      showToast(err.message || 'Thanh toán thất bại (Template Method)');
    } finally { setOrderLoading(false); }
  };

  // Xử lý thanh toán từ trạng thái PENDING hoặc PREPARE:
  // CASH → chuyển PENDING→PREPARE (nếu cần) rồi thông báo nhân viên tới thu tiền.
  // MOMO → chuyển PENDING→PREPARE (nếu cần) rồi khởi tạo link MoMo.
  const handlePay = async (method) => {
    if (!order?.orderId) return;
    const orderId = order.orderId;
    setOrderLoading(true); setOrderError('');
    try {
      if (order.orderStatus === 'PENDING') {
        await api.orders.changeStatus(orderId, 'PREPARE');
      }
      if (method === 'CASH') {
        const refreshed = await api.orders.getById(orderId);
        setOrder(refreshed);
        localStorage.setItem(`cashReq_${orderId}`, '1');
        setCashRequested(true);
      } else {
        if (USE_TEMPLATE_METHOD) {
          const result = await api.checkoutV2.checkout(orderId, 'MOMO');
          if (result?.payUrl) setMomoUrl(result.payUrl);
        } else {
          const result = await api.payment.momo.initiate(orderId);
          if (result?.payUrl) setMomoUrl(result.payUrl);
        }
        const refreshed = await api.orders.getById(orderId);
        setOrder(refreshed);
      }
    } catch (err) {
      showToast(err.message || 'Thanh toán thất bại');
      try { setOrder(await api.orders.getById(orderId)); } catch {}
    } finally { setOrderLoading(false); }
  };

  // Thanh toán bill tổng nhiều bàn qua MoMo — tương tự handlePay('MOMO') của 1 bàn,
  // nhưng amount = tổng tất cả order trong nhóm (BE xử lý qua /payment/momo/initiate-bulk).
  const handleMultiTableMomo = async () => {
    if (!canBulkCheckout || !order?.orderId) return;
    setMomoLoading(true); setOrderError('');
    try {
      const orderIds = allActiveOrders.map(o => o.orderId);
      const result = await api.payment.momo.initiateBulk(orderIds);
      if (result?.payUrl) setMomoUrl(result.payUrl);
      setOrder(await api.orders.getById(order.orderId));
    } catch (err) {
      showToast(err.message || 'Khởi tạo MoMo (bill tổng) thất bại');
    } finally { setMomoLoading(false); }
  };

  const handleRefreshOrder = async () => {
    if (!order?.orderId) return;
    try {
      const refreshed = await api.orders.getById(order.orderId);
      setOrder(refreshed);
      await loadTx(order.orderId);
      if (reservation?.reservationId) {
        await loadReservationOrders(reservation.reservationId);
      }
      if (refreshed.orderStatus === 'PAID') {
        await loadReservationAndTable();
        showToast('✅ Thanh toán thành công! Cảm ơn bạn đã dùng bữa.', 'success');
        logoutAfterPayment();
      }
    } catch { /* ignore */ }
  };

  const handleReset = () => {
    if (order?.orderId) localStorage.removeItem(`cashReq_${order.orderId}`);
    userOrderSnapshotRef.current = null;
    setCashRequested(false);
    setOrder(null); setTxList([]); setMomoUrl(''); setOrderError('');
    setCartItems([]); setActiveView('menu');
    loadReservationAndTable();
  };

  const confirmedItems = (order?.items || []).map(it => ({
    id:    it.product?.productId,
    name:  it.product?.name,
    price: it.priceInPurchase,
    qty:   it.quantity,
  }));

  const orderPayMethod = txList.length > 0 ? txList[txList.length - 1].paymentMethod : 'CASH';
  const filteredItems  = searchQuery
    ? menuItems.filter(i => i.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : menuItems;
  const categoryNames  = categories.map(c => c.name);
  const confirmedTotal = confirmedItems.reduce((s, i) => s + i.price * i.qty, 0);
  const canUseTable = !!currentUser && (!wrongUser || isGuest) && (reservation || (resChecked && !resError));

  // ── Multi-table computed ──────────────────────────────
  // Orders của bàn khác trong cùng reservation (chỉ tính active orders)
  const siblingOrders = useMemo(() =>
    allReservationOrders.filter(o =>
      ['PENDING', 'PREPARE', 'AWAITING_PAYMENT'].includes(o.orderStatus) &&
      !o.orderTables?.some(ot => ot.table?.tableName === tableName)
    ), [allReservationOrders, tableName]);

  const isMultiTable = siblingOrders.length > 0;

  // Reservation đặt từ 2 bàn trở lên: chỉ chủ reservation (người đã đặt những bàn đó)
  // mới có quyền thanh toán, và khi thanh toán phải thanh toán toàn bộ đơn (mọi bàn).
  const isMultiTableReservation = (reservation?.reservationTables?.length ?? 0) > 1;
  const isReservationOwner = !!reservation?.user?.userName && reservation.user.userName === currentUser;
  const canPayMultiTable = !isMultiTableReservation || isReservationOwner;

  // Tất cả active orders trong reservation (gồm cả bàn hiện tại)
  const allActiveOrders = useMemo(() => [
    ...(order ? [order] : []),
    ...siblingOrders,
  ], [order, siblingOrders]);

  const combinedTotal = useMemo(() =>
    allActiveOrders.reduce((s, o) => s + (o.totalPrice ?? 0), 0),
    [allActiveOrders]);

  // Cho phép thanh toán gộp khi tất cả orders đều PREPARE
  const canBulkCheckout = isMultiTable &&
    allActiveOrders.length > 1 &&
    allActiveOrders.every(o => o.orderStatus === 'PREPARE');

  // ── Render ────────────────────────────────────────────
  return (
    <div className="tt-page">

      {/* Toast thông báo lỗi (OUT_OF_STOCK, thiếu nguyên liệu, v.v.) */}
      {toastEl}

      {/* Navbar */}
      <Navbar
        currentUser={currentUser}
        onLoginSuccess={handleLoginSuccess}
        onLogout={handleLogout}
        hideAuth={!currentUser}
        disableDropdown={!!currentUser?.startsWith('table_')}
        tabs={currentUser ? [
          {
            label: 'Thực đơn',
            active: activeView === 'menu',
            badge: !order && cartCount > 0 ? cartCount : 0,
            onClick: () => setActiveView('menu'),
          },
          {
            label: 'Thông tin bàn',
            active: activeView === 'info',
            onClick: () => setActiveView('info'),
          },
        ] : undefined}
        links={currentUser ? undefined : [{ label: `Bàn ${tableName}`, path: `/table/${tableName}` }]}
      />

      {/* ── Màn pre-login: chưa đăng nhập ── */}
      {!currentUser && (
        <div className="ttp-prelogin">
          <div className="ttp-prelogin-card">
            <div className="ttp-prelogin-title">
              <span className="ttp-prelogin-table-badge">Bàn {tableName}</span>
            </div>
            <h2 className="ttp-prelogin-heading">Chào mừng</h2>

            {loginError && <p className="ttp-login-error">{loginError}</p>}

            {loginMode === null && (
              <div className="ttp-prelogin-options">
                <p className="ttp-prelogin-hint">Chọn cách tiếp tục:</p>
                <button className="ttp-prelogin-btn personal" onClick={() => setLoginMode('personal')}>
                  <span>
                    <span className="ttp-prelogin-btn-title">Đăng nhập tài khoản</span>
                    <span className="ttp-prelogin-btn-sub">Đã đặt bàn trước? Đăng nhập với tài khoản đó</span>
                  </span>
                </button>
                <button className="ttp-prelogin-btn table-acc" onClick={handleAutoLogin}>
                  <span>
                    <span className="ttp-prelogin-btn-title">Tài khoản bàn mặc định</span>
                    <span className="ttp-prelogin-btn-sub">Khách walk-in, không cần đặt bàn trước</span>
                  </span>
                </button>
              </div>
            )}

            {loginMode === 'table' && (
              <div className="ttp-prelogin-loading">
                <span className="tt-spin dark" />
                <span>Đang đăng nhập tài khoản bàn...</span>
              </div>
            )}

            {loginMode === 'personal' && (
              <form className="ttp-login-form" onSubmit={handleManualLogin}>
                <input
                  className="ttp-login-input"
                  placeholder="Tên đăng nhập"
                  value={loginForm.username}
                  onChange={e => setLoginForm(p => ({ ...p, username: e.target.value }))}
                  required
                  autoFocus
                />
                <input
                  className="ttp-login-input"
                  type="password"
                  placeholder="Mật khẩu"
                  value={loginForm.password}
                  onChange={e => setLoginForm(p => ({ ...p, password: e.target.value }))}
                  required
                />
                <button className="ttp-prelogin-btn personal" type="submit">Đăng nhập</button>
                <button
                  className="ttp-prelogin-btn back"
                  type="button"
                  onClick={() => { setLoginMode(null); setLoginError(''); }}
                >
                  ← Quay lại
                </button>
                <div className="ttp-login-divider"><span>hoặc</span></div>
                <div ref={googleBtnRef} className="ttp-google-btn-container" />
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── Overlay sai tài khoản (chỉ hiện khi chưa có order để thêm món) ── */}
      {wrongUser && !order && (
        <div className="ttp-wrong-user">
          <div className="ttp-wrong-user-card">
            <div className="ttp-wrong-user-icon">⚠️</div>
            <h3>Sai tài khoản</h3>
            <p>
              Bàn này có reservation của <strong>tài khoản khác</strong>.
            </p>
            <p className="ttp-wrong-user-sub">
              Vui lòng đăng xuất và đăng nhập lại với tài khoản đã đặt bàn.
            </p>
            <button className="ttp-wrong-user-btn" onClick={handleLogout}>Đăng xuất</button>
          </div>
        </div>
      )}

      {/* ── Overlay bàn đang được dùng bởi người khác ── */}
      {tableOccupiedByOther && !wrongUser && (
        <div className="ttp-wrong-user">
          <div className="ttp-wrong-user-card">
            <div className="ttp-wrong-user-icon">🔒</div>
            <h3>Bàn đang có khách</h3>
            <p>
              Bàn <strong>{tableName}</strong> hiện đang được sử dụng bởi khách khác.
            </p>
            <p className="ttp-wrong-user-sub">
              Chỉ tài khoản bàn mặc định mới có thể tiếp tục. Vui lòng chờ đến khi thanh toán xong.
            </p>
            <button className="ttp-wrong-user-btn" onClick={handleLogout}>Đăng xuất</button>
          </div>
        </div>
      )}

      {/* ── KHU 1: Thực đơn ── */}
      {currentUser && activeView === 'menu' && (
        <>
          {resLoading || !resChecked ? (
            <div className="tt-center tt-muted" style={{ paddingTop: 48 }}>Đang tải...</div>
          ) : !canUseTable ? (
            <div className="tt-empty-state">
              <p>⚠️ {resError || 'Không thể sử dụng bàn này'}</p>
              <button className="tt-btn secondary" onClick={loadReservationAndTable}>↺ Thử lại</button>
            </div>
          ) : (
            <>
              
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
                    <>
                      <div className="menu-grid tt-no-detail">
                        {filteredItems.map(item => (
                          <FoodCard
                            key={item.id}
                            item={item}
                            onAddToCart={addToCart}
                            hideDetail
                            showQty
                            showAddToCart
                          />
                        ))}
                      </div>
                      {totalPages > 1 && (
                        <div className="menu-pagination">
                          <button className="pg-arrow" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>‹</button>
                          {pageNumbers.map(n => (
                            <button key={n} className={page === n ? 'active' : ''} onClick={() => setPage(n)}>{n}</button>
                          ))}
                          <button className="pg-arrow" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>›</button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="no-results"><span>🔍</span><p>Không tìm thấy món phù hợp</p></div>
                  )}
                </div>
              </main>

              <CartFloatingBtn count={cartCount} onClick={() => setCartOpen(true)} onCheckout={handleThanhToan} orderLoading={orderLoading} />
              {cartOpen && (
                <Cart
                  items={cartItems}
                  onClose={() => setCartOpen(false)}
                  onRemove={removeFromCart}
                  onClear={clearCart}
                  onQtyChange={changeQty}
                  onOrder={handleThanhToan}
                  orderLoading={orderLoading}
                  hasOrder={canAddToExistingOrder}
                  orderLocked={!!order && !canAddToExistingOrder}
                />
              )}
            </>
          )}
        </>
      )}

      {/* ── KHU 2: Thông tin bàn ── */}
      {currentUser && activeView === 'info' && (
        <div className="main-content">
          <div className="tt-info-panel">

            {/* Không có reservation */}
            {!canUseTable && !resLoading && resChecked && (
              <div className="tt-card">
                <div className="tt-card-body">
                  <p className="tt-error">⚠️ {resError || 'Không thể sử dụng bàn này'}</p>
                  <button className="tt-btn secondary" onClick={loadReservationAndTable} style={{ marginTop: 10 }}>↺ Thử lại</button>
                </div>
              </div>
            )}

            {/* Layout 2 cột khi có reservation hoặc walk-in */}
            {canUseTable && (
              <div className="tt-two-col">

                {/* Cột trái: Danh sách món đã đặt */}
                <div className="tt-col-left">
                  <div className="tt-card">
                    <div className="tt-card-header">
                      <h2>Món đã đặt</h2>
                      {order && (
                        <button className="tt-btn secondary sm" onClick={handleRefreshOrder} style={{ marginLeft: 'auto' }}>↺ Refresh</button>
                      )}
                    </div>
                    <div className="tt-card-body">

                      {orderLoading && !order && (
                        <div className="tt-center tt-muted">Đang tạo đơn hàng...</div>
                      )}

                      {orderError && !order && (
                        <>
                          <p className="tt-error">❌ {orderError}</p>
                          <button className="tt-btn secondary" onClick={() => { setOrderError(''); setActiveView('menu'); }} style={{ marginTop: 10 }}>
                            ← Về thực đơn
                          </button>
                        </>
                      )}

                      {!order && !orderLoading && !orderError && (
                        <div className="tt-center tt-muted">
                          <p style={{ marginBottom: 10 }}>Chưa có đơn hàng</p>
                          <button className="tt-btn secondary sm" onClick={() => setActiveView('menu')}>
                            🍽 Chọn món
                          </button>
                        </div>
                      )}

                      {/* Hiển thị đơn hàng: 1 bàn → layout cũ; nhiều bàn → phân theo bàn */}
                      {order && !isMultiTable && confirmedItems.length > 0 && (
                        <div className="tt-items-list">
                          {(() => {
                            const snap = userOrderSnapshotRef.current;
                            const oldItems = confirmedItems.filter(item => {
                              if (!snap) return true;
                              const prevQty = snap.get(item.id);
                              return prevQty !== undefined && item.qty <= prevQty;
                            });
                            const newItems = !snap ? [] : confirmedItems.filter(item => {
                              const prevQty = snap.get(item.id);
                              return prevQty === undefined || item.qty > prevQty;
                            });
                            const hasNew = newItems.length > 0;
                            const renderRow = (item) => {
                              const prevQty = snap?.get(item.id);
                              const isNew = snap && prevQty === undefined;
                              const added = snap && prevQty !== undefined && item.qty > prevQty ? item.qty - prevQty : 0;
                              return (
                                <div key={item.id} className="tt-item-row">
                                  <span className="tt-item-name">{item.name}</span>
                                  <span className="tt-item-qty">x{item.qty}</span>
                                  {isNew && <span className="tt-new-badge">MỚI</span>}
                                  {added > 0 && <span className="tt-new-badge">+{added}</span>}
                                  <span className="tt-item-price">{fmt(item.price * item.qty)}</span>
                                </div>
                              );
                            };
                            return (
                              <>
                                {(hasNew ? oldItems : confirmedItems).map(renderRow)}
                                {hasNew && (
                                  <>
                                    <div className="tt-order-separator"><span>Gọi thêm</span></div>
                                    {newItems.map(renderRow)}
                                  </>
                                )}
                              </>
                            );
                          })()}
                          {(() => {
                            const total  = order.totalPrice ?? confirmedTotal;
                            const feePct = confirmedTotal > 0 ? Math.round((total / confirmedTotal - 1) * 100) : 0;
                            return (
                              <>
                                <div className="tt-item-subtotal"><span>Tạm tính</span><span>{fmt(confirmedTotal)}</span></div>
                                {feePct !== 0 && (
                                  <div className="tt-item-fee">
                                    <span>{feePct > 0 ? `Phụ phí bàn (+${feePct}%)` : `Chiết khấu bàn (${feePct}%)`}</span>
                                    <span className={feePct > 0 ? 'tt-fee-surcharge' : 'tt-fee-discount'}>
                                      {feePct > 0 ? '+' : ''}{fmt((order.totalPrice ?? confirmedTotal) - confirmedTotal)}
                                    </span>
                                  </div>
                                )}
                                <div className="tt-item-total"><span>Tổng cộng</span><span>{fmt(total)}</span></div>
                              </>
                            );
                          })()}
                        </div>
                      )}

                      {/* Multi-table: hiển thị breakdown từng bàn */}
                      {isMultiTable && allActiveOrders.length > 0 && (
                        <div className="tt-items-list">
                          {allActiveOrders.map(o => {
                            const oTableName = o.orderTables?.[0]?.table?.tableName ?? '?';
                            const oItems = (o.items || []).map(it => ({
                              id:    it.product?.productId,
                              name:  it.product?.name,
                              price: it.priceInPurchase,
                              qty:   it.quantity,
                            }));
                            const oSubtotal = oItems.reduce((s, i) => s + i.price * i.qty, 0);
                            const oFeePct   = oSubtotal > 0 ? Math.round(((o.totalPrice ?? oSubtotal) / oSubtotal - 1) * 100) : 0;
                            const isCurrent = oTableName === tableName;
                            return (
                              <div key={o.orderId} style={{ marginBottom: 14 }}>
                                <div className="tt-multitable-header">
                                  <span>Bàn {oTableName}{isCurrent ? ' (bàn này)' : ''}</span>
                                  <Badge status={o.orderStatus} />
                                </div>
                                {oItems.length > 0 ? oItems.map(item => (
                                  <div key={item.id} className="tt-item-row">
                                    <span className="tt-item-name">{item.name}</span>
                                    <span className="tt-item-qty">x{item.qty}</span>
                                    <span className="tt-item-price">{fmt(item.price * item.qty)}</span>
                                  </div>
                                )) : (
                                  <div className="tt-center tt-muted" style={{ fontSize: 12, padding: '4px 0' }}>Chưa có món</div>
                                )}
                                <div className="tt-item-subtotal">
                                  <span>Tạm tính bàn {oTableName}</span>
                                  <span>{fmt(oSubtotal)}</span>
                                </div>
                                {oFeePct !== 0 && (
                                  <div className="tt-item-fee">
                                    <span>{oFeePct > 0 ? `Phụ phí (+${oFeePct}%)` : `Chiết khấu (${oFeePct}%)`}</span>
                                    <span className={oFeePct > 0 ? 'tt-fee-surcharge' : 'tt-fee-discount'}>
                                      {oFeePct > 0 ? '+' : ''}{fmt((o.totalPrice ?? oSubtotal) - oSubtotal)}
                                    </span>
                                  </div>
                                )}
                                <div className="tt-item-total" style={{ borderBottom: '1px dashed #e5e7eb', paddingBottom: 10, marginBottom: 4 }}>
                                  <span>Tổng bàn {oTableName}</span>
                                  <span>{fmt(o.totalPrice ?? oSubtotal)}</span>
                                </div>
                              </div>
                            );
                          })}
                          <div className="tt-item-grand-total">
                            <span>TỔNG TẤT CẢ ({allActiveOrders.length} bàn)</span>
                            <span>{fmt(combinedTotal)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Cột phải: Thông tin đặt bàn + Thanh toán */}
                <div className="tt-col-right">

                  {/* Section 1: Thông tin đặt bàn / walk-in */}
                  <div className="tt-card">
                    <div className="tt-card-header">
                      <h2>{reservation ? 'Thông tin đặt bàn' : 'Khách walk-in'}</h2>
                      <button className="tt-btn secondary sm" onClick={loadReservationAndTable} disabled={resLoading} style={{ marginLeft: 'auto' }}>
                        {resLoading ? <span className="tt-spin dark" /> : '↺'}
                      </button>
                    </div>
                    <div className="tt-card-body">
                      {reservation ? (
                        <div className="tt-res-detail-grid">
                          <div className="tt-res-detail-row">
                            <span className="tt-detail-label">Bàn</span>
                            <span className="tt-detail-value">
                              <strong>{reservation.reservationTables?.map(rt => rt.table?.tableName).filter(Boolean).join(', ') || tableName}</strong>
                            </span>
                          </div>
                          <div className="tt-res-detail-row">
                            <span className="tt-detail-label">Trạng thái</span>
                            <span className="tt-detail-value"><Badge status={reservation.reservationStatus} /></span>
                          </div>
                          <div className="tt-res-detail-row">
                            <span className="tt-detail-label">Bắt đầu</span>
                            <span className="tt-detail-value">{fmtDate(reservation.startTime)}</span>
                          </div>
                          <div className="tt-res-detail-row">
                            <span className="tt-detail-label">Kết thúc</span>
                            <span className="tt-detail-value">{fmtDate(reservation.endTime)}</span>
                          </div>
                          <div className="tt-res-detail-row">
                            <span className="tt-detail-label">Số khách</span>
                            <span className="tt-detail-value">{reservation.numberOfGuests} người</span>
                          </div>
                          {reservation.note && (
                            <div className="tt-res-detail-row">
                              <span className="tt-detail-label">Ghi chú</span>
                              <span className="tt-detail-value">{reservation.note}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="tt-res-detail-grid">
                          <div className="tt-res-detail-row">
                            <span className="tt-detail-label">Bàn</span>
                            <span className="tt-detail-value"><strong>{tableName}</strong></span>
                          </div>
                          <div className="tt-res-detail-row">
                            <span className="tt-detail-label">Loại khách</span>
                            <span className="tt-detail-value">Walk-in</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Section 3: Thanh toán */}
                  {order && (
                    <div className="tt-card">
                      <div className="tt-card-header">
                        <h2>Thanh toán</h2>
                        <button
                          className="tt-btn secondary sm"
                          onClick={handleRefreshOrder}
                          disabled={orderLoading}
                          style={{ marginLeft: 'auto' }}
                        >
                          {orderLoading ? <span className="tt-spin dark" /> : '↺'}
                        </button>
                      </div>
                      <div className="tt-card-body">

                        <div className="tt-order-box">
                          <div className="tt-order-price">
                            {isMultiTable ? fmt(combinedTotal) : fmt(order.totalPrice)}
                            {isMultiTable && (
                              <span style={{ fontSize: 11, color: '#6b7280', fontWeight: 400, marginLeft: 6 }}>
                                ({allActiveOrders.length} bàn)
                              </span>
                            )}
                          </div>
                          <div className="tt-flex-gap">
                            <Badge status={order.orderStatus} />
                            {orderPayMethod && <Badge status={orderPayMethod} />}
                          </div>
                        </div>

                        {/* Trạng thái các bàn khác */}
                        {isMultiTable && siblingOrders.length > 0 && (
                          <div className="tt-sibling-status">
                            {siblingOrders.map(o => (
                              <div key={o.orderId} className="tt-sibling-row">
                                <span>Bàn {o.orderTables?.[0]?.table?.tableName ?? '?'}</span>
                                <Badge status={o.orderStatus} />
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Guest: chỉ xem, không được thanh toán */}
                        {isGuest ? (
                          <p className="tt-warning" style={{ marginTop: 8 }}>
                            Đơn hàng đang được quản lý bởi <strong>{order.user?.displayName || order.user?.userName}</strong>. Chỉ người tạo đơn mới có quyền thanh toán.
                          </p>
                        ) : !canPayMultiTable ? (
                          <p className="tt-warning" style={{ marginTop: 8 }}>
                            Đặt bàn này gồm nhiều bàn. Chỉ <strong>{reservation?.user?.displayName || reservation?.user?.userName}</strong> (người đã đặt) mới có quyền thanh toán, và sẽ thanh toán toàn bộ đơn cho tất cả các bàn cùng lúc.
                          </p>
                        ) : (
                        <>

                        {/* PENDING → hiển thị chọn phương thức luôn, không cần "Bắt đầu nấu" */}
                        {order.orderStatus === 'PENDING' && (
                          <>
                            {isMultiTableReservation ? (
                              <>
                                <p className="tt-warning" style={{ marginBottom: 10, fontSize: 12 }}>
                                  Đặt bàn nhiều bàn: chờ tất cả các bàn vào trạng thái "đang chuẩn bị" rồi thanh toán toàn bộ đơn cùng lúc.
                                </p>
                                <div className="tt-actions">
                                  <button className="tt-btn danger" onClick={() => handleChangeOrderStatus('CANCELLED')} disabled={orderLoading}>
                                    ✕ Hủy đơn
                                  </button>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="tt-pay-selector" style={{ marginBottom: 12 }}>
                                  <span style={{ fontSize: 11, fontWeight: 700, color: '#666' }}>Phương thức:</span>
                                  <button className={`tt-pay-chip${payMethod === 'CASH' ? ' active' : ''}`} onClick={() => setPayMethod('CASH')}>
                                    Tiền mặt
                                  </button>
                                  <button className={`tt-pay-chip${payMethod === 'MOMO' ? ' active momo' : ''}`} onClick={() => setPayMethod('MOMO')}>
                                    MoMo
                                  </button>
                                </div>
                                <div className="tt-actions">
                                  {payMethod === 'CASH' ? (
                                    <button className="tt-btn primary" onClick={() => handlePay('CASH')} disabled={orderLoading}>
                                      {orderLoading ? <span className="tt-spin" /> : '🔔'} Gọi nhân viên thu tiền
                                    </button>
                                  ) : (
                                    <button className="tt-btn momo" onClick={() => handlePay('MOMO')} disabled={momoLoading || orderLoading}>
                                      {momoLoading ? <span className="tt-spin" /> : null} Thanh toán MoMo
                                    </button>
                                  )}
                                  <button className="tt-btn danger" onClick={() => handleChangeOrderStatus('CANCELLED')} disabled={orderLoading}>
                                    ✕ Hủy đơn
                                  </button>
                                </div>
                              </>
                            )}
                          </>
                        )}

                        {order.orderStatus === 'PREPARE' && (
                          <>
                            {cashRequested ? (
                              /* Đã gọi nhân viên thu tiền mặt — chờ xác nhận */
                              <div className="tt-cash-waiting">
                                <div className="tt-cash-waiting-icon">🔔</div>
                                <p className="tt-cash-waiting-title">Nhân viên sẽ tới tính tiền</p>
                                <p className="tt-cash-waiting-sub">
                                  Vui lòng chờ nhân viên tới bàn <strong>{tableName}</strong> để thu tiền mặt.
                                </p>
                                <button className="tt-btn secondary" onClick={handleRefreshOrder} disabled={orderLoading} style={{ marginTop: 12 }}>
                                  {orderLoading ? <span className="tt-spin dark" /> : '↺'} Kiểm tra trạng thái
                                </button>
                              </div>
                            ) : (
                              <>
                                {/* Nhiều bàn đã sẵn sàng: thanh toán bill tổng y như khách walk-in —
                                    Tiền mặt gọi nhân viên tới thu (staff xác nhận qua trang admin,
                                    không tự xác nhận thanh toán); MoMo tạo link thanh toán cho tổng
                                    tiền của cả nhóm bàn. */}
                                {canBulkCheckout ? (
                                  <>
                                    <div className="tt-pay-selector" style={{ marginBottom: 12 }}>
                                      <span style={{ fontSize: 11, fontWeight: 700, color: '#666' }}>Phương thức:</span>
                                      <button className={`tt-pay-chip${payMethod === 'CASH' ? ' active' : ''}`} onClick={() => setPayMethod('CASH')}>
                                        Tiền mặt
                                      </button>
                                      <button className={`tt-pay-chip${payMethod === 'MOMO' ? ' active momo' : ''}`} onClick={() => setPayMethod('MOMO')}>
                                        MoMo
                                      </button>
                                    </div>
                                    <div className="tt-actions">
                                      {payMethod === 'CASH' ? (
                                        <button className="tt-btn primary" onClick={() => handlePay('CASH')} disabled={orderLoading}>
                                          {orderLoading ? <span className="tt-spin" /> : '🔔'} Gọi nhân viên thu tiền ({allActiveOrders.length} bàn)
                                        </button>
                                      ) : (
                                        <button className="tt-btn momo" onClick={handleMultiTableMomo} disabled={momoLoading || orderLoading}>
                                          {momoLoading ? <span className="tt-spin" /> : null} Tạo link MoMo (bill tổng {allActiveOrders.length} bàn)
                                        </button>
                                      )}
                                    </div>
                                  </>
                                ) : isMultiTableReservation ? (
                                  // Đặt nhiều bàn: không cho thanh toán lẻ từng bàn — phải chờ
                                  // tất cả bàn sẵn sàng rồi thanh toán toàn bộ đơn cùng lúc.
                                  <p className="tt-warning" style={{ marginBottom: 10, fontSize: 12 }}>
                                    Một số bàn chưa ở trạng thái sẵn sàng thanh toán. Vui lòng chờ để thanh toán toàn bộ đơn cùng lúc.
                                  </p>
                                ) : (
                                  <>
                                    <div className="tt-pay-selector" style={{ marginBottom: 12 }}>
                                      <span style={{ fontSize: 11, fontWeight: 700, color: '#666' }}>Phương thức:</span>
                                      <button className={`tt-pay-chip${payMethod === 'CASH' ? ' active' : ''}`} onClick={() => setPayMethod('CASH')}>
                                        Tiền mặt
                                      </button>
                                      <button className={`tt-pay-chip${payMethod === 'MOMO' ? ' active momo' : ''}`} onClick={() => setPayMethod('MOMO')}>
                                        MoMo
                                      </button>
                                    </div>
                                    <div className="tt-actions">
                                      {payMethod === 'CASH' ? (
                                        <button className="tt-btn primary" onClick={() => handlePay('CASH')} disabled={orderLoading}>
                                          {orderLoading ? <span className="tt-spin" /> : '🔔'} Gọi nhân viên thu tiền
                                        </button>
                                      ) : (
                                        <button className="tt-btn momo" onClick={() =>
                                          USE_TEMPLATE_METHOD ? handleCheckoutV2('MOMO') : handleInitMomo()
                                        } disabled={momoLoading || orderLoading}>
                                          {momoLoading ? <span className="tt-spin" /> : null} Tạo link MoMo
                                        </button>
                                      )}
                                    </div>
                                  </>
                                )}
                              </>
                            )}
                          </>
                        )}

                        {order.orderStatus === 'AWAITING_PAYMENT' && (
                          <>
                            {momoUrl && (
                              <div className="tt-momo-box">
                                <a href={momoUrl} target="_blank" rel="noopener noreferrer" className="tt-pay-link">
                                  💜 Mở trang thanh toán MoMo
                                </a>
                              </div>
                            )}
                            <div className="tt-actions">
                              <button className="tt-btn secondary" onClick={handleRefreshOrder} disabled={orderLoading}>
                                {orderLoading ? <span className="tt-spin dark" /> : '↺'} Kiểm tra trạng thái
                              </button>
                            </div>
                            <p className="tt-warning" style={{ marginTop: 10 }}>
                              Đang chờ MoMo xác nhận. Sau khi thanh toán xong, nhấn "Kiểm tra trạng thái".
                            </p>
                          </>
                        )}

                        {order.orderStatus === 'PAID' && (
                          <p className="tt-success">
                            ✅ Đã thanh toán thành công. Reservation chuyển sang COMPLETED tự động.
                          </p>
                        )}

                        {order.orderStatus === 'CANCELLED' && (
                          <>
                            <p className="tt-error">❌ Đơn hàng đã bị hủy.</p>
                            <div className="tt-actions">
                              <button className="tt-btn secondary" onClick={handleReset}>↺ Đặt lại</button>
                            </div>
                          </>
                        )}

                        </>
                        )}

                      </div>
                    </div>
                  )}

                </div>
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
