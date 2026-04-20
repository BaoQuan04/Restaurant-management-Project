import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import LoginPanel from './LoginPanel';
import './Navbar.css';

const navLinks = [
  { label: 'Home',        path: '/' },
  { label: 'Menu',        path: '/menu' },
  { label: 'Reservation', path: '/reservation' },
  { label: 'Contact',     path: null },
  { label: 'About',       path: null },
];

export default function Navbar({ currentUser, onLoginSuccess, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const isHome        = location.pathname === '/';
  const isMenu        = location.pathname.startsWith('/menu');
  const isReservation = location.pathname.startsWith('/reservation');

  const isActive = (link) => {
    if (link.path === '/')            return isHome;
    if (link.path === '/menu')        return isMenu;
    if (link.path === '/reservation') return isReservation;
    return false;
  };

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleLoginSuccess = (username) => {
    onLoginSuccess?.(username);
    setDropdownOpen(false);
  };

  const handleLogout = () => {
    onLogout?.();
    setDropdownOpen(false);
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        {/* Logo */}
        <div className="navbar-logo" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
          <span className="logo-icon">🌿</span>
          <span className="logo-text">Viet Green</span>
        </div>

        {/* Nav Links */}
        <ul className="navbar-links">
          {navLinks.map(link => (
            <li key={link.label}>
              <button
                className={`nav-link ${isActive(link) ? 'active' : ''}`}
                onClick={() => link.path && navigate(link.path)}
              >
                {link.label}
              </button>
            </li>
          ))}
        </ul>

        {/* Right – Auth */}
        <div className="navbar-right">
          <div className="nb-auth-wrap" ref={dropdownRef}>

            {currentUser ? (
              /* ── Đã đăng nhập: hiển thị avatar + tên + dropdown ── */
              <button
                className="nb-user-btn"
                onClick={() => setDropdownOpen(p => !p)}
                aria-expanded={dropdownOpen}
              >
                <div className="nb-avatar">
                  {currentUser.slice(0, 2).toUpperCase()}
                </div>
                <span className="nb-username">{currentUser}</span>
                <svg
                  className={`nb-chevron ${dropdownOpen ? 'open' : ''}`}
                  width="14" height="14" viewBox="0 0 24 24"
                  fill="none" stroke="currentColor" strokeWidth="2.5"
                  strokeLinecap="round" strokeLinejoin="round"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
            ) : (
              /* ── Chưa đăng nhập: nút Register / Login ── */
              <button
                className="nb-login-btn"
                onClick={() => setDropdownOpen(p => !p)}
                aria-expanded={dropdownOpen}
              >
                Register / Login
              </button>
            )}

            {/* ── Dropdown ── */}
            {dropdownOpen && (
              <div className="nb-dropdown">
                {currentUser ? (
                  /* Đã đăng nhập: menu đơn giản */
                  <div className="nb-dropdown-menu">
                    <div className="nb-dropdown-user">
                      <div className="nb-dd-avatar">
                        {currentUser.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="nb-dd-name">{currentUser}</p>
                        <p className="nb-dd-label">Đã đăng nhập</p>
                      </div>
                    </div>
                    <hr className="nb-dd-divider" />
                    <button className="nb-dd-item" onClick={() => { navigate('/'); setDropdownOpen(false); }}>
                      🏠 Trang chủ
                    </button>
                    <button className="nb-dd-item nb-dd-signout" onClick={handleLogout}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
                      </svg>
                      Đăng xuất
                    </button>
                  </div>
                ) : (
                  /* Chưa đăng nhập: LoginPanel */
                  <LoginPanel
                    currentUser={null}
                    onLoginSuccess={handleLoginSuccess}
                    onLogout={handleLogout}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
