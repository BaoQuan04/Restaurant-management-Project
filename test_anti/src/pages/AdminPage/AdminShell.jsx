import React, { useState, useEffect, useCallback, useRef } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import AdminIcon from './AdminIcon';
import api from '../../services/apiService';
import './AdminShell.css';

const POLL_MS = 10_000;

function fmtTime(date) {
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function NotificationBell({ onNavigate }) {
  const [notifs, setNotifs]      = useState([]);
  const [open,   setOpen]        = useState(false);
  const seenRef        = useRef(new Set());
  const firstSeenRef   = useRef(new Set()); // orderIds đã được gửi thông báo "Đơn hàng mới"
  const wrapRef        = useRef(null);

  const unread = notifs.filter(n => !n.read).length;

  const poll = useCallback(async () => {
    try {
      const [pendingRes, prepareRes, reservationRes] = await Promise.all([
        api.orders.getAll(0, 50, 'PENDING', ''),
        api.orders.getAll(0, 30, 'PREPARE', ''),
        api.reservations.getAll(0, 30, 'createdAt,desc'),
      ]);

      const pending = pendingRes?.content ?? [];
      const prepare = prepareRes?.content ?? [];
      const newReservations = reservationRes?.content ?? (Array.isArray(reservationRes) ? reservationRes : []);
      const fresh   = [];

      for (const order of pending) {
        // Key kết hợp orderId + totalPrice: thay đổi khi khách gọi thêm món
        const priceKey = `order_${order.orderId}_${order.totalPrice ?? 0}`;
        if (!seenRef.current.has(priceKey)) {
          seenRef.current.add(priceKey);
          const table = order.orderTables?.[0]?.table?.tableName ?? '—';
          const isNew = !firstSeenRef.current.has(order.orderId);
          if (isNew) {
            firstSeenRef.current.add(order.orderId);
            fresh.push({ id: priceKey, type: 'NEW_ORDER', orderId: order.orderId, table, user: order.user?.userName ?? '—', read: false, ts: new Date() });
          } else {
            fresh.push({ id: priceKey, type: 'ORDER_UPDATED', orderId: order.orderId, table, user: order.user?.userName ?? '—', read: false, ts: new Date() });
          }
        }
      }

      for (const order of prepare) {
        if (order.paymentMethod !== 'CASH') continue;
        const key = `cash_${order.orderId}`;
        if (!seenRef.current.has(key)) {
          seenRef.current.add(key);
          const table = order.orderTables?.[0]?.table?.tableName ?? '—';
          fresh.push({ id: key, type: 'CASH_REQUEST', orderId: order.orderId, table, user: order.user?.userName ?? '—', read: false, ts: new Date() });
        }
      }

      for (const res of newReservations) {
        if (res.reservationStatus !== 'PENDING') continue;
        const key = `res_${res.reservationId}`;
        if (!seenRef.current.has(key)) {
          seenRef.current.add(key);
          const tables = (res.reservationTables || [])
            .map(rt => rt.table?.tableName).filter(Boolean).join(', ') || '—';
          fresh.push({
            id: key,
            type: 'NEW_RESERVATION',
            reservationId: res.reservationId,
            table: tables,
            user: res.user?.displayName || res.user?.userName || '—',
            guests: res.numberOfGuests || 0,
            read: false,
            ts: new Date(),
          });
        }
      }

      if (fresh.length) {
        setNotifs(prev => [...fresh.reverse(), ...prev].slice(0, 50));
      }
    } catch { /* ignore poll errors */ }
  }, []);

  useEffect(() => {
    poll();
    const t = setInterval(poll, POLL_MS);
    return () => clearInterval(t);
  }, [poll]);

  // Close on outside click
  useEffect(() => {
    const handler = e => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleToggle = () => {
    setOpen(v => {
      if (!v) setNotifs(prev => prev.map(n => ({ ...n, read: true })));
      return !v;
    });
  };

  const handleNotifClick = (notif) => {
    setOpen(false);
    if (notif.type === 'NEW_RESERVATION') {
      onNavigate?.('/admin/reservations');
    } else {
      onNavigate?.('/admin/reservations');
    }
  };

  const handleClearAll = (e) => {
    e.stopPropagation();
    setNotifs([]);
    seenRef.current.clear();
    firstSeenRef.current.clear();
  };

  const dotClass = (type) => {
    if (type === 'CASH_REQUEST')    return 'cash';
    if (type === 'ORDER_UPDATED')   return 'update';
    if (type === 'NEW_RESERVATION') return 'reservation';
    return 'order';
  };

  return (
    <div className="adm-bell-wrap" ref={wrapRef}>
      <button className="adm-bell-btn" onClick={handleToggle} title="Thông báo">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && <span className="adm-bell-badge">{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && (
        <div className="adm-bell-dropdown">
          <div className="adm-bell-header">
            <span>Thông báo</span>
            {notifs.length > 0 && (
              <button className="adm-bell-clear" onClick={handleClearAll}>Xoá tất cả</button>
            )}
          </div>

          {notifs.length === 0 ? (
            <div className="adm-bell-empty">Không có thông báo mới</div>
          ) : (
            <ul className="adm-bell-list">
              {notifs.map(n => (
                <li
                  key={n.id}
                  className={`adm-bell-item${n.read ? '' : ' unread'}`}
                  onClick={() => handleNotifClick(n)}
                >
                  <span className={`adm-bell-dot ${dotClass(n.type)}`} />
                  <div className="adm-bell-content">
                    {n.type === 'NEW_ORDER' && (
                      <>
                        <strong>Khách gọi món</strong>
                        <span>Bàn <b>{n.table}</b> · {n.user}</span>
                      </>
                    )}
                    {n.type === 'ORDER_UPDATED' && (
                      <>
                        <strong>Gọi thêm món</strong>
                        <span>Bàn <b>{n.table}</b> · {n.user}</span>
                      </>
                    )}
                    {n.type === 'CASH_REQUEST' && (
                      <>
                        <strong>Yêu cầu thu tiền mặt</strong>
                        <span>Bàn <b>{n.table}</b> · {n.user}</span>
                      </>
                    )}
                    {n.type === 'NEW_RESERVATION' && (
                      <>
                        <strong>Đặt bàn mới</strong>
                        <span>Bàn <b>{n.table}</b> · {n.user}{n.guests ? ` · ${n.guests} người` : ''}</span>
                      </>
                    )}
                  </div>
                  <time className="adm-bell-time">{fmtTime(n.ts)}</time>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function isAdminUser(user) {
  return Array.isArray(user?.roles) && user.roles.map(role => String(role).toUpperCase()).includes('ADMIN');
}

export default function AdminShell({ currentUser, onLogout, children }) {
  const navigate = useNavigate();

  if (!isAdminUser(currentUser)) {
    return (
      <main className="admin-shell admin-shell-denied">
        <section className="admin-denied-panel">
          <h1>Truy cập bị từ chối</h1>
          <p>Bạn cần đăng nhập bằng tài khoản admin để vào khu quản trị.</p>
          <button className="admin-shell-btn" onClick={() => navigate('/')}>Về trang chủ</button>
        </section>
      </main>
    );
  }

  const handleLogout = () => {
    onLogout?.();
    navigate('/');
  };

  return (
    <div className="admin-shell">
      <header className="admin-shell-topbar">
        <button className="admin-shell-brand" onClick={() => navigate('/admin')}>
          <span>Viet Admin</span>
          <small>Trung tâm quản trị nhà hàng</small>
        </button>

        <nav className="admin-shell-nav">
          <NavLink to="/admin/reservations">BÀN ĂN</NavLink>
          <NavLink to="/admin/transactions">ĐẶT BÀN</NavLink>
          <NavLink to="/admin/orders">ĐƠN HÀNG</NavLink>
          <NavLink to="/admin/menu">THỰC ĐƠN</NavLink>
          <NavLink to="/admin/storage">NGUYÊN LIỆU</NavLink>
          <NavLink to="/admin/users">NGƯỜI DÙNG</NavLink>
          <NavLink to="/admin/statistics">THỐNG KÊ</NavLink>
        </nav>

        <div className="admin-shell-actions">
          <NotificationBell onNavigate={navigate} />
          <button className="admin-shell-link" onClick={() => navigate('/')}>Site Khách</button>
          <button className="admin-shell-btn danger" onClick={handleLogout}>Đăng Xuất</button>
        </div>
      </header>

      <div className="admin-shell-body">
        {children}
      </div>
    </div>
  );
}
