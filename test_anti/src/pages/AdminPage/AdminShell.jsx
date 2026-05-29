import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import AdminIcon from './AdminIcon';
import './AdminShell.css';

function isAdminUser(user) {
  if (!user) return false;
  // user có thể là string (username) hoặc object { username, roles }
  const username = typeof user === 'string' ? user : (user.username ?? '');
  const roles = typeof user === 'string' ? [] : (user.roles ?? []);

  // Kiểm tra theo roles (mọi dạng Spring Boot thường gặp)
  const rolesUpper = roles.map(r => String(r).toUpperCase());
  if (
    rolesUpper.includes('ADMIN') ||
    rolesUpper.includes('ROLE_ADMIN') ||
    rolesUpper.some(r => r.includes('ADMIN'))
  ) return true;

  // Fallback: nếu username chính xác là 'admin'
  if (username.toLowerCase() === 'admin') return true;

  return false;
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
          <NavLink to="/admin/reservations">Đặt bàn</NavLink>
          <NavLink to="/admin/orders">Đơn hàng</NavLink>
          <NavLink to="/admin/menu">Thực đơn</NavLink>
          <NavLink to="/admin/storage">Nhà kho</NavLink>
          <NavLink to="/admin/users">Người dùng</NavLink>
          <NavLink to="/admin/transactions">Giao dịch</NavLink>
        </nav>

        <div className="admin-shell-actions">
          <button className="admin-shell-link" onClick={() => navigate('/')}>Site khách</button>
          <button className="admin-shell-btn danger" onClick={handleLogout}>Đăng xuất</button>
        </div>
      </header>

      <div className="admin-shell-body">
        {children}
      </div>
    </div>
  );
}
