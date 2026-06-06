import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import LoginPanel from './LoginPanel';
import './Navbar.css';

const navLinks = [
  { label: 'Trang chủ', path: '/' },
  { label: 'Thực đơn', path: '/menu' },
  { label: 'Đặt bàn', path: '/reservation' },
  { label: 'Hồ sơ', path: '/profile', authOnly: true },
];

function NavIcon({ name }) {
  const paths = {
    admin: (
      <>
        <path d="M12 3 4 7v6c0 4 3.3 7.3 8 8 4.7-.7 8-4 8-8V7Z" />
        <path d="M9 12h6" />
        <path d="M12 9v6" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1.6-4 4.2-6 8-6s6.4 2 8 6" />
      </>
    ),
    home: (
      <>
        <path d="M3 11 12 4l9 7" />
        <path d="M6 10v10h12V10" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17 15 12 10 7" />
        <path d="M15 12H3" />
        <path d="M21 4v16" />
      </>
    ),
  };

  return (
    <svg className="nb-dd-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function normalizeUser(currentUser) {
  if (!currentUser) return { username: '', roles: [], avatarUrl: '' };
  if (typeof currentUser === 'string') return { username: currentUser, roles: [], avatarUrl: '' };
  return {
    username: currentUser.username || currentUser.userName || currentUser.name || currentUser.sub || 'User',
    roles: Array.isArray(currentUser.roles) ? currentUser.roles : [],
    avatarUrl: currentUser.avatarUrl || '',
  };
}

function Avatar({ avatarUrl, initials, className }) {
  if (avatarUrl) {
    return <img src={avatarUrl} alt={initials} className={className + '-img'} />;
  }
  return <>{initials}</>;
}

export default function Navbar({ currentUser, onLoginSuccess, onLogout, links, tabs, hideAuth = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const { username, roles, avatarUrl } = normalizeUser(currentUser);
  const initials = username.slice(0, 2).toUpperCase();
  const isAdmin = roles.map(role => String(role).toUpperCase()).includes('ADMIN');

  const isActive = (link) => {
    if (link.path === '/') return location.pathname === '/';
    if (link.path === '/menu') return location.pathname.startsWith('/menu');
    if (link.path === '/reservation') return location.pathname.startsWith('/reservation');
    if (link.path === '/profile') return location.pathname.startsWith('/profile');
    if (link.path?.startsWith('/admin')) return location.pathname.startsWith('/admin');
    return false;
  };

  useEffect(() => {
    const handleOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleLoginSuccess = (loginUsername) => {
    onLoginSuccess?.(loginUsername);
    setDropdownOpen(false);
  };

  const handleLogout = () => {
    onLogout?.();
    setDropdownOpen(false);
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <div className="navbar-logo" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
          <span className="logo-icon">🍃</span>
          <span className="logo-text">La Verde</span>
        </div>

        {tabs ? (
          <div className="navbar-tabs">
            {tabs.map(tab => (
              <button key={tab.label} className={`navbar-tab${tab.active ? ' active' : ''}`} onClick={tab.onClick}>
                {tab.label}
                {tab.badge > 0 && <span className="navbar-tab-badge">{tab.badge}</span>}
              </button>
            ))}
          </div>
        ) : (
          <ul className="navbar-links">
            {(links ?? navLinks).filter(link => !link.authOnly || currentUser).map(link => (
              <li key={link.label}>
                <button className={`nav-link ${isActive(link) ? 'active' : ''}`} onClick={() => link.path && navigate(link.path)}>
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        )}

        {!hideAuth && <div className="navbar-right">
          <div className="nb-auth-wrap" ref={dropdownRef}>
            {currentUser ? (
              <button className="nb-user-btn" onClick={() => setDropdownOpen(prev => !prev)} aria-expanded={dropdownOpen}>
                <div className="nb-avatar"><Avatar avatarUrl={avatarUrl} initials={initials} className="nb-avatar" /></div>
                <span className="nb-username">{username}</span>
                <svg className={`nb-chevron ${dropdownOpen ? 'open' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
            ) : (
              <button className="nb-login-btn" onClick={() => setDropdownOpen(prev => !prev)} aria-expanded={dropdownOpen}>
                Đăng ký / Đăng nhập
              </button>
            )}

            {dropdownOpen && (
              <div className="nb-dropdown">
                {currentUser ? (
                  <div className="nb-dropdown-menu">
                    <div className="nb-dropdown-user">
                      <div className="nb-dd-avatar"><Avatar avatarUrl={avatarUrl} initials={initials} className="nb-dd-avatar" /></div>
                      <div>
                        <p className="nb-dd-name">{username}</p>
                        <p className="nb-dd-label">{isAdmin ? 'Admin' : 'Đã đăng nhập'}</p>
                      </div>
                    </div>
                    <hr className="nb-dd-divider" />

                    {isAdmin && (
                      <>
                        <button className="nb-dd-item nb-dd-admin-title" onClick={() => { navigate('/admin'); setDropdownOpen(false); }}>
                          <NavIcon name="admin" />
                          Site admin
                        </button>
                        <hr className="nb-dd-divider" />
                      </>
                    )}

                    <button className="nb-dd-item" onClick={() => { navigate('/profile'); setDropdownOpen(false); }}>
                      <NavIcon name="user" />
                      Trang cá nhân
                    </button>
                    <button className="nb-dd-item" onClick={() => { navigate('/'); setDropdownOpen(false); }}>
                      <NavIcon name="home" />
                      Trang chủ
                    </button>
                    <button className="nb-dd-item nb-dd-signout" onClick={handleLogout}>
                      <NavIcon name="logout" />
                      Đăng xuất
                    </button>
                  </div>
                ) : (
                  <LoginPanel currentUser={null} onLoginSuccess={handleLoginSuccess} onLogout={handleLogout} />
                )}
              </div>
            )}
          </div>
        </div>}
      </div>
    </nav>
  );
}
