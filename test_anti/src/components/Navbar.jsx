import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import LoginPanel from './LoginPanel';
import api from '../services/apiService';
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

function fmtTime(d) {
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function UserNotificationBell({ username }) {
  const [notifs, setNotifs]   = useState([]);
  const [open, setOpen]       = useState(false);
  const seenRef               = useRef(null); // null = belum init
  const wrapRef               = useRef(null);

  const storageKey = `nb_cancelled_seen_${username}`;

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
      seenRef.current = new Set(stored);
    } catch {
      seenRef.current = new Set();
    }
  }, [storageKey]);

  const persistSeen = useCallback(() => {
    try { localStorage.setItem(storageKey, JSON.stringify([...seenRef.current])); }
    catch {}
  }, [storageKey]);

  const poll = useCallback(async () => {
    if (!username || seenRef.current === null) return;
    try {
      const res = await api.reservations.getMyReservations(0, 50);
      const list = res?.content ?? (Array.isArray(res) ? res : []);
      const fresh = [];
      for (const r of list) {
        if (r.reservationStatus !== 'CANCELLED') continue;
        if (seenRef.current.has(r.reservationId)) continue;
        const note = r.note || '';
        const match = note.match(/\[Admin hủy:\s*([^\]]+)\]/);
        if (!match) continue;
        seenRef.current.add(r.reservationId);
        const tables = (r.reservationTables || [])
          .map(rt => rt.table?.tableName).filter(Boolean).join(', ') || '—';
        fresh.push({
          id: r.reservationId,
          tables,
          reason: match[1].trim(),
          ts: new Date(),
          read: false,
        });
      }
      persistSeen();
      if (fresh.length) setNotifs(prev => [...fresh, ...prev].slice(0, 20));
    } catch {}
  }, [username, persistSeen]);

  useEffect(() => {
    if (!username) return;
    poll();
    const t = setInterval(poll, 30_000);
    return () => clearInterval(t);
  }, [username, poll]);

  useEffect(() => {
    const handler = e => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const unread = notifs.filter(n => !n.read).length;

  const handleToggle = () => {
    setOpen(v => {
      if (!v) setNotifs(prev => prev.map(n => ({ ...n, read: true })));
      return !v;
    });
  };

  const handleDismiss = (id, e) => {
    e.stopPropagation();
    setNotifs(prev => prev.filter(n => n.id !== id));
  };

  if (!username) return null;

  return (
    <div className="user-bell-wrap" ref={wrapRef}>
      <button className="user-bell-btn" onClick={handleToggle} title="Thông báo">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span className="user-bell-badge">{unread > 9 ? '9+' : unread}</span>
        )}
      </button>

      {open && (
        <div className="user-bell-dropdown">
          <div className="user-bell-header">
            <span>Thông báo</span>
            {notifs.length > 0 && (
              <button className="user-bell-clear" onClick={() => setNotifs([])}>Xoá tất cả</button>
            )}
          </div>
          {notifs.length === 0 ? (
            <div className="user-bell-empty">Không có thông báo mới</div>
          ) : (
            <ul className="user-bell-list">
              {notifs.map(n => (
                <li key={n.id} className={`user-bell-item${n.read ? '' : ' unread'}`}>
                  <span className="user-bell-dot" />
                  <div className="user-bell-content">
                    <strong>Đặt bàn bị hủy</strong>
                    <span>Bàn <b>{n.tables}</b></span>
                    <span className="user-bell-reason">Lý do: {n.reason}</span>
                  </div>
                  <div className="user-bell-right">
                    <time className="user-bell-time">{fmtTime(n.ts)}</time>
                    <button className="user-bell-dismiss" onClick={e => handleDismiss(n.id, e)} title="Xóa">✕</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Avatar({ avatarUrl, initials, className }) {
  if (avatarUrl) {
    return <img src={avatarUrl} alt={initials} className={className + '-img'} />;
  }
  return <>{initials}</>;
}

export default function Navbar({ currentUser, onLoginSuccess, onLogout, links, tabs, hideAuth = false, disableDropdown = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef(null);
  const mobileMenuRef = useRef(null);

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
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target)) {
        setMobileMenuOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') { setDropdownOpen(false); setMobileMenuOpen(false); }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLoginSuccess = (loginUsername) => {
    onLoginSuccess?.(loginUsername);
    setDropdownOpen(false);
  };

  const handleLogout = () => {
    onLogout?.();
    setDropdownOpen(false);
    navigate('/');
  };

  const resolvedLinks = (links ?? navLinks).filter(link => !link.authOnly || currentUser);

  return (
    <nav className="navbar" ref={mobileMenuRef}>
      <div className="navbar-inner">
        <button
          className={`nb-hamburger${mobileMenuOpen ? ' open' : ''}`}
          onClick={() => setMobileMenuOpen(v => !v)}
          aria-label="Menu"
          aria-expanded={mobileMenuOpen}
        >
          <span /><span /><span />
        </button>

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
            {resolvedLinks.map(link => (
              <li key={link.label}>
                <button className={`nav-link ${isActive(link) ? 'active' : ''}`} onClick={() => link.path && navigate(link.path)}>
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        )}

        {!hideAuth && <div className="navbar-right">
          {currentUser && <UserNotificationBell username={username} />}
          <div className="nb-auth-wrap" ref={dropdownRef}>
            {currentUser ? (
              <button
                className="nb-user-btn"
                onClick={() => setDropdownOpen(prev => !prev)}
                aria-expanded={dropdownOpen}
              >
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
                        <p className="nb-dd-label">{disableDropdown ? 'Tài khoản bàn' : isAdmin ? 'Admin' : 'Đã đăng nhập'}</p>
                      </div>
                    </div>
                    <hr className="nb-dd-divider" />

                    {!disableDropdown && isAdmin && (
                      <>
                        <button className="nb-dd-item nb-dd-admin-title" onClick={() => { navigate('/admin'); setDropdownOpen(false); }}>
                          <NavIcon name="admin" />
                          Site admin
                        </button>
                        <hr className="nb-dd-divider" />
                      </>
                    )}

                    {!disableDropdown && (
                      <button className="nb-dd-item" onClick={() => { navigate('/profile'); setDropdownOpen(false); }}>
                        <NavIcon name="user" />
                        Trang cá nhân
                      </button>
                    )}
                    {!disableDropdown && (
                      <button className="nb-dd-item" onClick={() => { navigate('/'); setDropdownOpen(false); }}>
                        <NavIcon name="home" />
                        Trang chủ
                      </button>
                    )}
                    <button
                      className="nb-dd-item nb-dd-signout"
                      onClick={() => { setDropdownOpen(false); disableDropdown ? onLogout?.() : handleLogout(); }}
                    >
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

      {mobileMenuOpen && (
        <div className="nb-mobile-menu">
          <ul className="nb-mobile-links">
            {tabs ? tabs.map(tab => (
              <li key={tab.label}>
                <button
                  className={`nb-mobile-link${tab.active ? ' active' : ''}`}
                  onClick={() => { tab.onClick?.(); setMobileMenuOpen(false); }}
                >
                  {tab.label}
                  {tab.badge > 0 && <span className="nb-mobile-badge">{tab.badge}</span>}
                </button>
              </li>
            )) : resolvedLinks.map(link => (
              <li key={link.label}>
                <button
                  className={`nb-mobile-link${isActive(link) ? ' active' : ''}`}
                  onClick={() => { link.path && navigate(link.path); setMobileMenuOpen(false); }}
                >
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </nav>
  );
}
