import React, { useState, useEffect, useRef } from 'react';
import api from '../services/apiService';
import './LoginPanel.css';

/**
 * LoginPanel – khung đăng nhập / đăng ký hiển thị trên hero section
 *
 * Props:
 *   onLoginSuccess(username) – gọi khi đăng nhập thành công
 *   currentUser               – username hiện tại (null nếu chưa đăng nhập)
 *   onLogout()               – gọi khi người dùng nhấn logout
 */
function sanitizeError(msg) {
  if (!msg) return 'Có lỗi xảy ra, vui lòng thử lại.';
  if (msg.length > 120) return 'Có lỗi xảy ra, vui lòng thử lại.'; // chặn raw SQL/stack trace
  const m = msg.toLowerCase();
  if (m.includes('user existed'))           return 'Tên đăng nhập đã tồn tại.';
  if (m.includes('email already in use'))   return 'Email này đã được đăng ký.';
  if (m.includes('phone number already'))   return 'Số điện thoại đã được đăng ký.';
  if (m.includes('unauthenticated') || m.includes('invalid credentials')) return 'Sai tên đăng nhập hoặc mật khẩu.';
  if (m.includes('duplicate key') || m.includes('unique constraint'))     return 'Thông tin đã được sử dụng bởi tài khoản khác.';
  if (m.includes('could not execute'))      return 'Có lỗi xảy ra, vui lòng thử lại.';
  return msg;
}

export default function LoginPanel({ onLoginSuccess, currentUser, onLogout }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  // [Google Login] ref gắn vào div chứa nút Google do GIS renderButton() inject vào DOM
  const googleBtnRef = useRef(null);

  // [Google Login] Khởi tạo Google Identity Services và render nút khi tab login mở
  // Chạy lại khi mode đổi sang 'login' để re-render nút sau khi DOM sẵn sàng
  useEffect(() => {
    if (currentUser || mode !== 'login') return;
    if (!window.google || !googleBtnRef.current) return;

    window.google.accounts.id.initialize({
      client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
      callback: async (googleResponse) => {
        setLoading(true);
        setError('');
        try {
          // Gửi idToken lên BE → BE verify với Google và trả về JWT nội bộ
          await api.auth.loginWithGoogle(googleResponse.credential);
          // Lấy username (sub claim) từ JWT vừa nhận để hiển thị trên Navbar
          const token = localStorage.getItem('jwt_token');
          let sub = 'Google User';
          if (token) {
            try { sub = JSON.parse(atob(token.split('.')[1])).sub || sub; } catch { /* ignore */ }
          }
          onLoginSuccess?.(sub);
        } catch (err) {
          setError(sanitizeError(err.message));
        } finally {
          setLoading(false);
        }
      },
    });

    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      width: googleBtnRef.current.offsetWidth || 280,
    });
  }, [currentUser, mode, onLoginSuccess]);

  const resetForm = () => {
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setDisplayName('');
    setEmail('');
    setPhone('');
    setError('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username || !password) { setError('Vui lòng nhập đầy đủ thông tin.'); return; }
    setLoading(true);
    setError('');
    try {
      await api.auth.login(username, password);
      onLoginSuccess?.(username);
    } catch (err) {
      setError(sanitizeError(err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!username || !password || !confirmPassword || !displayName || !email || !phone) { setError('Vui lòng nhập đầy đủ thông tin.'); return; }
    if (username.length < 5) { setError('Tên đăng nhập tối thiểu 5 ký tự.'); return; }
    if (displayName.length < 5) { setError('Tên hiển thị tối thiểu 5 ký tự.'); return; }
    if (password !== confirmPassword) { setError('Mật khẩu xác nhận không khớp.'); return; }
    if (password.length < 8) { setError('Mật khẩu tối thiểu 8 ký tự.'); return; }
    setLoading(true);
    setError('');
    try {
      await api.users.register(username, password, displayName, email, phone);
      // Tự đăng nhập sau khi đăng ký thành công
      await api.auth.login(username, password);
      onLoginSuccess?.(username);
    } catch (err) {
      setError(sanitizeError(err.message));
    } finally {
      setLoading(false);
    }
  };

  // ── Hiển thị trạng thái đã đăng nhập ──
  // currentUser có thể là string (cũ) hoặc object { username, roles } (mới)
  const currentDisplayName = typeof currentUser === 'string' ? currentUser : currentUser?.username ?? '';

  if (currentUser) {
    return (
      <div className="lp-card lp-logged-in">
        <div className="lp-avatar">{currentDisplayName.slice(0, 2).toUpperCase()}</div>
        <p className="lp-greeting">Xin chào,</p>
        <p className="lp-username">{currentDisplayName}</p>
        <button className="lp-logout-btn" onClick={onLogout}>Đăng xuất</button>
      </div>
    );
  }

  return (
    <div className="lp-card">
      {/* Tabs */}
      <div className="lp-tabs">
        <button
          className={`lp-tab ${mode === 'login' ? 'active' : ''}`}
          onClick={() => { setMode('login'); resetForm(); }}
        >Đăng nhập</button>
        <button
          className={`lp-tab ${mode === 'register' ? 'active' : ''}`}
          onClick={() => { setMode('register'); resetForm(); }}
        >Đăng ký</button>
      </div>

      <h2 className="lp-title">{mode === 'login' ? 'Chào mừng trở lại' : 'Tạo tài khoản'}</h2>

      <form onSubmit={mode === 'login' ? handleLogin : handleRegister} className="lp-form">
        {/* Username */}
        <div className="lp-field">
          <label className="lp-label">Tên đăng nhập</label>
          <div className="lp-input-wrap">
            <svg className="lp-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
            </svg>
            <input
              className="lp-input"
              type="text"
              placeholder="Nhập tên đăng nhập"
              value={username}
              onChange={e => setUsername(e.target.value)}
              autoComplete="username"
            />
          </div>
        </div>

        {/* Extra Fields (register only) */}
        {mode === 'register' && (
          <>
            <div className="lp-field">
              <label className="lp-label">Tên hiển thị</label>
              <div className="lp-input-wrap">
                <svg className="lp-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                </svg>
                <input
                  className="lp-input"
                  type="text"
                  placeholder="Nhập tên hiển thị"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                />
              </div>
            </div>

            <div className="lp-field">
              <label className="lp-label">Email</label>
              <div className="lp-input-wrap">
                <svg className="lp-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
                </svg>
                <input
                  className="lp-input"
                  type="email"
                  placeholder="Nhập email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="lp-field">
              <label className="lp-label">Số điện thoại</label>
              <div className="lp-input-wrap">
                <svg className="lp-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <input
                  className="lp-input"
                  type="tel"
                  placeholder="Nhập số điện thoại"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        {/* Password */}
        <div className="lp-field">
          <label className="lp-label">Mật khẩu</label>
          <div className="lp-input-wrap">
            <svg className="lp-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <input
              className="lp-input"
              type={showPass ? 'text' : 'password'}
              placeholder="Nhập mật khẩu"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            <button type="button" className="lp-eye" onClick={() => setShowPass(p => !p)} tabIndex={-1}>
              {showPass ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Confirm Password (register only) */}
        {mode === 'register' && (
          <div className="lp-field">
            <label className="lp-label">Xác nhận mật khẩu</label>
            <div className="lp-input-wrap">
              <svg className="lp-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <input
                className="lp-input"
                type={showConfirmPass ? 'text' : 'password'}
                placeholder="Nhập lại mật khẩu"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
              <button type="button" className="lp-eye" onClick={() => setShowConfirmPass(p => !p)} tabIndex={-1}>
                {showConfirmPass ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Error */}
        {error && <p className="lp-error">{error}</p>}

        {/* Submit */}
        <button className="lp-submit" type="submit" disabled={loading}>
          {loading
            ? <span className="lp-spinner" />
            : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'
          }
        </button>
      </form>

      {/* Google Sign-In */}
      {mode === 'login' && (
        <>
          <div className="lp-divider"><span>Hoặc</span></div>
          <div ref={googleBtnRef} className="lp-google-btn" />
        </>
      )}

      {/* Switch mode */}
      <p className="lp-switch">
        {mode === 'login' ? 'Chưa có tài khoản? ' : 'Đã có tài khoản? '}
        <button
          className="lp-switch-link"
          onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); resetForm(); }}
        >
          {mode === 'login' ? 'Đăng ký ngay' : 'Đăng nhập'}
        </button>
      </p>
    </div>
  );
}
