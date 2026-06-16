import React, { useState, useEffect, useRef, useMemo } from 'react';
import './ProfilePage.css';
import api from '../services/apiService';

/* ─── Date/time helpers ─── */
function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatTime(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

/* ─── Status badge config ─── */
const STATUS_CONFIG = {
  // Reservation statuses
  COMPLETED:         { label: 'ĐÃ HOÀN THÀNH',   color: '#3a8b46', bg: '#e8f5e9' },
  CONFIRMED:         { label: 'ĐÃ XÁC NHẬN',     color: '#0077cc', bg: '#e3f0fb' },
  ARRIVED:           { label: 'ĐÃ ĐẾN',           color: '#7c3aed', bg: '#f5f3ff' },
  NO_SHOW:           { label: 'KHÔNG ĐẾN',         color: '#9ca3af', bg: '#f3f4f6' },
  PENDING:           { label: 'CHỜ XÁC NHẬN',     color: '#e07a1c', bg: '#fff3e0' },
  CANCELLED:         { label: 'ĐÃ HỦY',           color: '#9ca3af', bg: '#f3f4f6' },
  // Order statuses
  PREPARE:           { label: 'ĐANG CHUẨN BỊ',    color: '#0077cc', bg: '#e3f0fb' },
  AWAITING_PAYMENT:  { label: 'CHỜ THANH TOÁN',   color: '#e07a1c', bg: '#fff3e0' },
  PAID:              { label: 'ĐÃ THANH TOÁN',    color: '#3a8b46', bg: '#e8f5e9' },
};

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  return (
    <span
      className="prof-res-badge"
      style={{ color: cfg.color, background: cfg.bg }}
    >
      {cfg.label}
    </span>
  );
}

/* ─── Reservation icon by status ─── */
function ReservationIcon({ status }) {
  const bgColor = status === 'COMPLETED' ? '#e8f5e9'
    : status === 'CONFIRMED' ? '#e3f0fb'
    : status === 'ARRIVED'   ? '#f5f3ff'
    : status === 'NO_SHOW'   ? '#f3f4f6'
    : status === 'CANCELLED' ? '#f3f4f6'
    : '#fff3e0';
  const iconColor = status === 'COMPLETED' ? '#3a8b46'
    : status === 'CONFIRMED' ? '#0077cc'
    : status === 'ARRIVED'   ? '#7c3aed'
    : '#9ca3af';

  return (
    <div className="prof-res-icon" style={{ background: bgColor }}>
      {status === 'CONFIRMED' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="2">
          <rect x="3" y="4" width="18" height="18" rx="2"/>
          <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
          <line x1="3" y1="10" x2="21" y2="10"/>
          <path d="m9 16 2 2 4-4"/>
        </svg>
      ) : status === 'ARRIVED' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="2">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
      ) : status === 'CANCELLED' || status === 'NO_SHOW' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="2">
          <circle cx="12" cy="12" r="10"/>
          <line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="2">
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/>
          <path d="M7 2v20"/>
          <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>
        </svg>
      )}
    </div>
  );
}

/* ─── Edit Profile Modal (gộp đổi mật khẩu) ─── */
function EditProfileModal({ user, onClose, onSaved }) {
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [email, setEmail]             = useState(user?.email || '');
  const [phone, setPhone]             = useState(user?.phone || '');

  // Phần đổi mật khẩu — chỉ gửi khi user điền vào
  const [oldPassword, setOldPassword]   = useState('');
  const [newPassword, setNewPassword]   = useState('');
  const [confirmPw, setConfirmPw]       = useState('');
  const [showOld, setShowOld]           = useState(false);
  const [showNew, setShowNew]           = useState(false);
  const [showConfirm, setShowConfirm]   = useState(false);

  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState('');

  const PW_ERROR_MAP = {
    'Current password is incorrect': 'Mật khẩu hiện tại không đúng.',
    'New password must be different': 'Mật khẩu mới phải khác mật khẩu hiện tại.',
    'at least 8': 'Mật khẩu mới phải có ít nhất 8 ký tự.',
  };
  const sanitizePwError = (msg = '') => {
    for (const [key, val] of Object.entries(PW_ERROR_MAP)) {
      if (msg.includes(key)) return val;
    }
    return msg.length > 120 ? 'Đổi mật khẩu thất bại.' : msg;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');

    // Validate mật khẩu nếu user có điền
    const wantsChangePw = oldPassword || newPassword || confirmPw;
    if (wantsChangePw) {
      if (!oldPassword) { setError('Vui lòng nhập mật khẩu hiện tại.'); return; }
      if (newPassword.length < 8) { setError('Mật khẩu mới phải có ít nhất 8 ký tự.'); return; }
      if (newPassword !== confirmPw) { setError('Xác nhận mật khẩu không khớp.'); return; }
    }

    setSaving(true);
    try {
      // Cập nhật thông tin hồ sơ
      const updated = await api.users.update({ displayName, email, phone });
      onSaved(updated);

      // Đổi mật khẩu nếu cần (gọi riêng sau khi profile đã lưu)
      if (wantsChangePw) {
        await api.users.changePassword(oldPassword, newPassword);
      }

      onClose();
    } catch (err) {
      // Phân biệt lỗi profile vs lỗi mật khẩu
      const msg = err.message || '';
      setError(
        msg.includes('password') || msg.includes('Password')
          ? sanitizePwError(msg)
          : msg || 'Lưu thất bại'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="prof-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="prof-modal">
        <div className="prof-modal-header">
          <h3>Chỉnh sửa hồ sơ</h3>
          <button className="prof-modal-close" onClick={onClose}>✕</button>
        </div>
        <form className="prof-modal-body" onSubmit={handleSave}>
          {/* ── Thông tin cá nhân ── */}
          <div className="prof-field">
            <label>Tên hiển thị</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nguyễn Văn A"
            />
          </div>
          <div className="prof-field">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@gmail.com"
            />
          </div>
          <div className="prof-field">
            <label>Số điện thoại</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="090 123 4567"
            />
          </div>

          {/* ── Đổi mật khẩu (tùy chọn) ── */}
          <div className="prof-section-divider">Đổi mật khẩu <span>(để trống nếu không muốn đổi)</span></div>
          <div className="prof-field">
            <label>Mật khẩu hiện tại</label>
            <div className="prof-pw-wrap">
              <input
                type={showOld ? 'text' : 'password'}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Nhập mật khẩu hiện tại"
                autoComplete="current-password"
              />
              <button type="button" className="prof-pw-toggle" onClick={() => setShowOld(v => !v)}>
                {showOld ? (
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
          <div className="prof-field">
            <label>Mật khẩu mới</label>
            <div className="prof-pw-wrap">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Ít nhất 8 ký tự"
                autoComplete="new-password"
              />
              <button type="button" className="prof-pw-toggle" onClick={() => setShowNew(v => !v)}>
                {showNew ? (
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
          <div className="prof-field">
            <label>Xác nhận mật khẩu mới</label>
            <div className="prof-pw-wrap">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                autoComplete="new-password"
              />
              <button type="button" className="prof-pw-toggle" onClick={() => setShowConfirm(v => !v)}>
                {showConfirm ? (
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

          {error && <p className="prof-modal-error">{error}</p>}
          <div className="prof-modal-actions">
            <button type="button" className="prof-btn-cancel" onClick={onClose}>Hủy</button>
            <button type="submit" className="prof-btn-save" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Reservation Detail Modal ─── */
function ReservationDetailModal({ res, orders = [], onClose }) {
  if (!res) return null;

  const table     = res.reservationTables?.[0]?.table;
  const tableName = table?.tableName ?? '—';
  const tableStyle = table?.tableType?.tableStyle ?? '';
  const isVip     = tableStyle === 'VIP';
  const isSpecial = tableStyle === 'SPECIAL';

  return (
    <div className="prof-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="prof-modal prof-detail-modal" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="prof-detail-header">
          <div className="prof-detail-accent" />
          <h3 className="prof-detail-title">THÔNG TIN ĐẶT BÀN</h3>
          <button className="prof-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="prof-detail-body">
          {/* Table info row */}
          <div className="prof-detail-table-row">
            <div>
              <span className="prof-detail-field-label">TÊN BÀN</span>
              <div className="prof-detail-table-name">
                {tableName}
                {isVip && <span className="prof-detail-badge prof-detail-badge-vip">PHÒNG VIP</span>}
                {isSpecial && <span className="prof-detail-badge prof-detail-badge-special">SPECIAL</span>}
              </div>
            </div>
          </div>

          {/* Guests + datetime row */}
          <div className="prof-detail-meta-row">
            <div>
              <span className="prof-detail-field-label">SỐ KHÁCH</span>
              <div className="prof-detail-meta-value">
                {String(res.numberOfGuests ?? 0).padStart(2, '0')} Người
              </div>
            </div>
            <div className="prof-detail-meta-right">
              <span className="prof-detail-field-label">NGÀY GIỜ ĐẶT</span>
              <div className="prof-detail-datetime">
                {formatTime(res.startTime)} – {formatDate(res.startTime)}
              </div>
            </div>
          </div>

          {/* Orders section */}
          <div className="prof-detail-orders-section">
            <div className="prof-detail-accent" />
            <h4 className="prof-detail-orders-title">DANH SÁCH MÓN ĐÃ ĐẶT</h4>
          </div>

          {orders.length === 0 ? (
            <div className="prof-detail-empty">Không có đơn đặt món nào.</div>
          ) : (
            orders.map((order) => {
              const items = order.items ?? order.orderItems ?? [];
              const orderCfg = STATUS_CONFIG[order.orderStatus] || STATUS_CONFIG.PENDING;
              return (
                <div key={order.orderId} className="prof-detail-order-block">
                  <div className="prof-detail-order-meta">
                    <span className="prof-detail-order-id">
                      #{order.orderId?.slice(0, 8).toUpperCase()}
                    </span>
                    <span
                      className="prof-res-badge"
                      style={{ color: orderCfg.color, background: orderCfg.bg }}
                    >
                      {orderCfg.label}
                    </span>
                    <span className="prof-detail-order-total">
                      {(order.totalPrice ?? 0).toLocaleString('vi-VN')} VND
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <div className="prof-detail-empty" style={{ paddingTop: 6 }}>Chưa có món.</div>
                  ) : (
                    <table className="prof-detail-table">
                      <thead>
                        <tr>
                          <th>STT</th>
                          <th>TÊN MÓN</th>
                          <th>SL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item, idx) => (
                          <tr key={idx}>
                            <td>{String(idx + 1).padStart(2, '0')}</td>
                            <td>
                              <div className="prof-detail-dish-name">
                                {item.product?.name ?? item.productName ?? item.name ?? '—'}
                              </div>
                            </td>
                            <td className="prof-detail-qty">{String(item.quantity ?? 1).padStart(2, '0')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="prof-detail-footer">
          <button className="prof-detail-close-btn" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  );
}

/* ─── Skeleton loaders ─── */
function ReservationSkeleton() {
  return (
    <div className="prof-res-card prof-skel-card">
      <div className="prof-skel prof-skel-icon" />
      <div className="prof-res-info">
        <div className="prof-res-top">
          <div className="prof-skel prof-skel-title" />
          <div className="prof-skel prof-skel-badge" />
        </div>
        <div className="prof-skel prof-skel-meta" />
      </div>
      <div className="prof-res-actions">
        <div className="prof-skel prof-skel-btn" />
        <div className="prof-skel prof-skel-btn" />
      </div>
    </div>
  );
}

function OrderSkeleton() {
  return (
    <div className="prof-order-card prof-skel-card">
      <div className="prof-order-header">
        <div className="prof-order-title-row">
          <div className="prof-skel prof-skel-title" style={{ width: 80 }} />
          <div className="prof-skel prof-skel-badge" />
        </div>
        <div className="prof-skel prof-skel-badge" style={{ width: 100 }} />
      </div>
      <div className="prof-order-items">
        {[90, 70, 80].map((w, i) => (
          <div key={i} className="prof-order-item-row">
            <div className="prof-skel" style={{ height: 12, borderRadius: 6, width: `${w}%`, flex: 1 }} />
            <div className="prof-skel prof-skel-badge" style={{ width: 24 }} />
            <div className="prof-skel prof-skel-badge" style={{ width: 56 }} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <div className="prof-skel" style={{ height: 11, borderRadius: 6, width: 140 }} />
        <div className="prof-skel" style={{ height: 11, borderRadius: 6, width: 80 }} />
      </div>
    </div>
  );
}

/* ─── Review Tab ─── */
function ReviewTab() {
  // review: object từ BE (có reviewId) | null = chưa có
  const [review, setReview] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ title: '', comment: '', rating: 5 });
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Load review của user khi mount
  useEffect(() => {
    api.reviews.getMy()
      .then(list => {
        // Mỗi user chỉ có 1 review về quán; lấy phần tử đầu nếu có
        if (list && list.length > 0) setReview(list[0]);
      })
      .catch(() => {}) // 401 (chưa đăng nhập) → bỏ qua
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.comment.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      if (editing) {
        // Cập nhật review đã có
        const updated = await api.reviews.patch(review.reviewId, {
          title: form.title,
          comment: form.comment,
          rating: form.rating,
        });
        setReview(updated);
        setEditing(false);
      } else {
        // Tạo review mới
        const created = await api.reviews.create({
          title: form.title,
          comment: form.comment,
          rating: form.rating,
        });
        setReview(created);
      }
    } catch (err) {
      setError(err.message || 'Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = () => {
    setForm({ title: review.title, comment: review.comment, rating: review.rating ?? 5 });
    setEditing(true);
    setError('');
  };

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await api.reviews.delete(review.reviewId);
      setReview(null);
      setForm({ title: '', comment: '', rating: 5 });
      setDeleteConfirm(false);
    } catch (err) {
      setError(err.message || 'Xóa thất bại, vui lòng thử lại.');
      setDeleteConfirm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const stars = (rating, onChange) => (
    <div className="rev-stars">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          className={`rev-star ${n <= rating ? 'filled' : ''}`}
          onClick={() => onChange && onChange(n)}
        >★</button>
      ))}
    </div>
  );

  if (loading) {
    return <div className="rev-card" style={{ color: '#6b7280', padding: 24 }}>Đang tải...</div>;
  }

  if (!review || editing) {
    return (
      <div className="rev-card">
        <div className="rev-card-header">
          <div className="prof-detail-accent" />
          <h3 className="rev-card-title">{editing ? 'Chỉnh sửa đánh giá' : 'Viết đánh giá'}</h3>
        </div>
        <form className="rev-form" onSubmit={handleSubmit}>
          <div className="prof-field">
            <label>Xếp hạng</label>
            {stars(form.rating, (n) => setForm(f => ({ ...f, rating: n })))}
          </div>
          <div className="prof-field">
            <label>Tiêu đề</label>
            <input
              type="text"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              placeholder="Nhà hàng rất tuyệt..."
              maxLength={100}
            />
          </div>
          <div className="prof-field">
            <label>Nội dung</label>
            <textarea
              className="rev-textarea"
              value={form.comment}
              onChange={e => setForm(f => ({ ...f, comment: e.target.value }))}
              placeholder="Chia sẻ trải nghiệm của bạn về nhà hàng..."
              rows={4}
              maxLength={500}
            />
            <span className="rev-char-count">{form.comment.length}/500</span>
          </div>
          {error && <p style={{ color: '#dc2626', fontSize: 13, margin: '4px 0' }}>{error}</p>}
          <div className="prof-modal-actions" style={{ marginTop: 0 }}>
            {editing && (
              <button type="button" className="prof-btn-cancel" onClick={() => { setEditing(false); setError(''); }}>Hủy</button>
            )}
            <button
              type="submit"
              className="prof-btn-save"
              disabled={submitting || !form.title.trim() || !form.comment.trim()}
            >
              {submitting ? 'Đang gửi...' : editing ? 'Lưu thay đổi' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <>
      <div className="rev-card">
        <div className="rev-card-header">
          <div className="prof-detail-accent" />
          <h3 className="rev-card-title">Đánh giá của tôi</h3>
          <div className="rev-actions">
            <button className="rev-btn-edit" onClick={handleEdit} disabled={submitting}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4Z"/>
              </svg>
              Sửa
            </button>
            <button className="rev-btn-delete" onClick={() => setDeleteConfirm(true)} disabled={submitting}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
                <path d="M10 11v6"/><path d="M14 11v6"/>
                <path d="M9 6V4h6v2"/>
              </svg>
              Xóa
            </button>
          </div>
        </div>
        <div className="rev-display">
          {stars(review.rating ?? 5)}
          <h4 className="rev-display-title">{review.title}</h4>
          <p className="rev-display-comment">{review.comment}</p>
        </div>
        {error && <p style={{ color: '#dc2626', fontSize: 13, padding: '0 16px 12px' }}>{error}</p>}
      </div>

      {deleteConfirm && (
        <div className="prof-modal-overlay" onClick={() => setDeleteConfirm(false)}>
          <div className="prof-modal prof-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="prof-modal-header">
              <h3>Xóa đánh giá</h3>
            </div>
            <div className="prof-modal-body">
              <p style={{ color: '#6b7280', fontSize: 14, lineHeight: 1.6 }}>
                Bạn có chắc muốn xóa đánh giá này không?<br />Hành động này không thể hoàn tác.
              </p>
              <div className="prof-modal-actions">
                <button className="prof-btn-cancel" onClick={() => setDeleteConfirm(false)} disabled={submitting}>Không</button>
                <button className="prof-btn-save" style={{ background: '#dc2626' }} onClick={handleDelete} disabled={submitting}>
                  {submitting ? 'Đang xóa...' : 'Xóa'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ─── Main ProfilePage ─── */
export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState('info'); // 'info' | 'history' | 'orders' | 'reviews'
  const [user, setUser] = useState(null);
  const [resContent, setResContent]         = useState([]);
  const [resTotalPages, setResTotalPages]   = useState(1);
  const [currentPage, setCurrentPage]       = useState(0);
  const [sortDir, setSortDir]               = useState('desc');
  const [resDateFrom, setResDateFrom]       = useState('');
  const [resDateTo, setResDateTo]           = useState('');
  const [resStatus, setResStatus]           = useState('');
  const [loadingUser, setLoadingUser]       = useState(true);
  const [loadingRes, setLoadingRes]         = useState(false);
  const [ordersContent, setOrdersContent]   = useState([]);
  const [orderTotalPages, setOrderTotalPages] = useState(1);
  const [orderPage, setOrderPage]           = useState(0);
  const [orderDateFrom, setOrderDateFrom]   = useState('');
  const [orderDateTo, setOrderDateTo]       = useState('');
  const [orderSortDir, setOrderSortDir]     = useState('desc');
  const [orderStatus, setOrderStatus]       = useState('');
  const [loadingOrders, setLoadingOrders]   = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [cancelConfirm, setCancelConfirm] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarFileRef = useRef(null);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const url = await api.uploads.uploadImage(file);
      await api.users.update({ avatarUrl: url });
      setUser(prev => ({ ...prev, avatarUrl: url }));
    } catch (err) {
      alert('Upload ảnh đại diện thất bại: ' + err.message);
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };
  const [detailRes, setDetailRes] = useState(null);
  const [detailOrders, setDetailOrders] = useState([]);

  /* ── Fetch user info ── */
  useEffect(() => {
    setLoadingUser(true);
    api.users.getMyInfo()
      .then((data) => setUser(data))
      .catch(() => setUser(null))
      .finally(() => setLoadingUser(false));
  }, []);

  /* ── Fetch reservations từ BE (re-fetch khi bất kỳ param thay đổi) ── */
  useEffect(() => {
    if (activeTab !== 'history') return;
    setLoadingRes(true);
    api.reservations.getMyReservations(currentPage, 5, sortDir, resDateFrom, resDateTo, resStatus)
      .then((data) => {
        setResContent(data?.content ?? []);
        setResTotalPages(data?.totalPages ?? 1);
      })
      .catch(() => { setResContent([]); setResTotalPages(1); })
      .finally(() => setLoadingRes(false));
  }, [activeTab, currentPage, sortDir, resDateFrom, resDateTo, resStatus]);

  /* ── Reset trang khi đổi sort/filter ── */
  useEffect(() => { setCurrentPage(0); }, [sortDir, resDateFrom, resDateTo, resStatus]);
  useEffect(() => { setOrderPage(0); }, [orderDateFrom, orderDateTo, orderSortDir, orderStatus]);

  /* ── Fetch orders từ BE (re-fetch khi bất kỳ param thay đổi) ── */
  useEffect(() => {
    if (activeTab !== 'orders') return;
    setLoadingOrders(true);
    api.orders.getMy(orderPage, 5, orderSortDir, orderDateFrom, orderDateTo, orderStatus)
      .then((data) => {
        setOrdersContent(data?.content ?? []);
        setOrderTotalPages(data?.totalPages ?? 1);
      })
      .catch(() => { setOrdersContent([]); setOrderTotalPages(1); })
      .finally(() => setLoadingOrders(false));
  }, [activeTab, orderPage, orderSortDir, orderDateFrom, orderDateTo, orderStatus]);

  /* ── Cancel reservation ── */
  const handleCancel = async (id) => {
    try {
      await api.reservations.cancel(id);
      // Refetch trang hiện tại để đồng bộ với BE
      const data = await api.reservations.getMyReservations(currentPage, 5, sortDir, resDateFrom, resDateTo, resStatus);
      setResContent(data?.content ?? []);
      setResTotalPages(data?.totalPages ?? 1);
    } catch (err) {
      alert('Hủy bàn thất bại: ' + err.message);
    } finally {
      setCancelConfirm(null);
    }
  };

  /* ── Fetch orders for a reservation on-demand (khi mở chi tiết) ── */
  const handleOpenDetail = async (res) => {
    setDetailRes(res);
    setDetailOrders([]);
    try {
      const resOrders = await api.orders.getByReservation(res.reservationId);
      setDetailOrders(Array.isArray(resOrders) ? resOrders : []);
    } catch {
      // Nếu endpoint chưa có dữ liệu (order tạo trước khi thêm FK) → để trống
      setDetailOrders([]);
    }
  };

  /* ── BE-driven: dữ liệu đã được sort/filter/page từ server ── */
  const reservations = resContent;
  const currentOrders = ordersContent;

  if (loadingUser) {
    return (
      <div className="prof-loading">
        <div className="prof-spinner" />
        <p>Đang tải thông tin...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="prof-empty-state">
        <span>🔒</span>
        <p>Bạn cần đăng nhập để xem trang này.</p>
      </div>
    );
  }

  return (
    <div className="prof-page">
      {/* ── Tabs ── */}
      <div className="prof-tabs">
        <button
          id="tab-info"
          className={`prof-tab ${activeTab === 'info' ? 'active' : ''}`}
          onClick={() => setActiveTab('info')}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
          Thông tin cá nhân
        </button>
        <button
          id="tab-history"
          className={`prof-tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          Lịch sử đặt bàn
        </button>
        <button
          id="tab-orders"
          className={`prof-tab ${activeTab === 'orders' ? 'active' : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 0 1-8 0"/>
          </svg>
          Lịch sử gọi món
        </button>
        <button
          id="tab-reviews"
          className={`prof-tab ${activeTab === 'reviews' ? 'active' : ''}`}
          onClick={() => setActiveTab('reviews')}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
          </svg>
          Đánh giá
        </button>
      </div>

      {activeTab === 'info' && (
        <div className="prof-section">
          {/* ── Info Card ── */}
          <div className="prof-card">
            <div className="prof-card-header">
              <div className="prof-avatar-area">
                <div className="prof-avatar-wrap">
                  <div
                    className={`prof-avatar-big${uploadingAvatar ? ' prof-avatar-uploading' : ''}`}
                    title="Nhấn để đổi ảnh đại diện"
                    onClick={() => !uploadingAvatar && avatarFileRef.current?.click()}
                  >
                    {user.avatarUrl
                      ? <img src={user.avatarUrl} alt="avatar" className="prof-avatar-img" />
                      : (user.displayName || user.userName || '?').slice(0, 2).toUpperCase()
                    }
                    <div className="prof-avatar-overlay">
                      {uploadingAvatar ? '⏳' : '📷'}
                    </div>
                  </div>
                  <input
                    ref={avatarFileRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleAvatarUpload}
                  />
                </div>
                <div>
                  <h2 className="prof-display-name">{user.displayName || user.userName}</h2>
                  <span className="prof-role-badge">{user.role === 'ADMIN' ? 'Admin' : 'Khách hàng'}</span>
                </div>
              </div>
              <button id="btn-edit-profile" className="prof-btn-edit" onClick={() => setEditOpen(true)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4Z"/>
                </svg>
                Chỉnh sửa hồ sơ
              </button>
            </div>

            <div className="prof-info-grid">
              <div className="prof-info-item">
                <span className="prof-info-label">EMAIL</span>
                <div className="prof-info-value">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                    <polyline points="22,6 12,13 2,6"/>
                  </svg>
                  {user.email || <span className="prof-info-placeholder">Chưa cập nhật</span>}
                </div>
              </div>

              <div className="prof-info-item">
                <span className="prof-info-label">SỐ ĐIỆN THOẠI</span>
                <div className="prof-info-value">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.18 2 2 0 0 1 3.6 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.6a16 16 0 0 0 5.76 5.76l1.59-1.59a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                  {user.phone || <span className="prof-info-placeholder">Chưa cập nhật</span>}
                </div>
              </div>

              <div className="prof-info-item">
                <span className="prof-info-label">TÊN ĐĂNG NHẬP</span>
                <div className="prof-info-value">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="3"/>
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
                    <path d="M4.93 4.93a10 10 0 0 0 0 14.14"/>
                  </svg>
                  {user.userName}
                </div>
              </div>

              <div className="prof-info-item">
                <span className="prof-info-label">MẬT KHẨU</span>
                <div className="prof-info-value">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  <span className="prof-password-dots">••••••••••</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Recent Reservations (preview) ── */}
          <RecentReservationsPreview
            onViewAll={() => setActiveTab('history')}
            onDetail={handleOpenDetail}
            onCancel={setCancelConfirm}
          />
        </div>
      )}

      {activeTab === 'history' && (
        <div className="prof-section">
          {/* Thanh lọc + sort gộp 1 hàng */}
          <div className="prof-filter-bar">
            <div className="prof-filter-dates">
              <span className="prof-filter-label">Từ:</span>
              <input
                type="date"
                className="prof-filter-input"
                value={resDateFrom}
                max={resDateTo || undefined}
                onChange={e => setResDateFrom(e.target.value)}
              />
              <span className="prof-filter-label">Đến:</span>
              <input
                type="date"
                className="prof-filter-input"
                value={resDateTo}
                min={resDateFrom || undefined}
                onChange={e => setResDateTo(e.target.value)}
              />
              {(resDateFrom || resDateTo) && (
                <button className="prof-filter-clear" onClick={() => { setResDateFrom(''); setResDateTo(''); }}>
                  ✕
                </button>
              )}
            </div>
            <button
              className="prof-sort-btn"
              onClick={() => setSortDir(d => d === 'desc' ? 'asc' : 'desc')}
              title={sortDir === 'desc' ? 'Đang hiện mới nhất trước' : 'Đang hiện cũ nhất trước'}
            >
              {sortDir === 'desc' ? '↓ Mới nhất' : '↑ Cũ nhất'}
            </button>
          </div>

          {loadingRes ? (
            <div className="prof-res-list">
              {Array.from({ length: 4 }).map((_, i) => <ReservationSkeleton key={i} />)}
            </div>
          ) : reservations.length === 0 ? (
            <div className="prof-empty-state">
              <span>🍽</span>
              <p>{(resDateFrom || resDateTo) ? 'Không có đặt bàn nào trong khoảng thời gian này.' : 'Bạn chưa có lịch sử đặt bàn nào.'}</p>
            </div>
          ) : (
            <>
            <div className="prof-res-list">
              {reservations.map((res) => {
                const tableName = (res.reservationTables ?? []).map(rt => rt.table?.tableName).filter(Boolean).join(', ') || '—';
                const status = res.reservationStatus;
                const canCancel = status === 'PENDING' || status === 'CONFIRMED';
                return (
                <div key={res.reservationId} className="prof-res-card">
                  <ReservationIcon status={status} />
                  <div className="prof-res-info">
                    <div className="prof-res-top">
                      <span className="prof-res-table">Bàn {tableName}</span>
                      <StatusBadge status={status} />
                    </div>
                    <span className="prof-res-meta">
                      {res.numberOfGuests} người • {formatDate(res.startTime)} {formatTime(res.startTime)}
                    </span>
                  </div>
                  <div className="prof-res-actions">
                    {canCancel && (
                      <button
                        className="prof-res-btn prof-res-btn-cancel"
                        onClick={() => setCancelConfirm(res.reservationId)}
                      >
                        Hủy bàn
                      </button>
                    )}
                    <button
                      className="prof-res-btn prof-res-btn-detail"
                      onClick={() => handleOpenDetail(res)}
                    >
                      Chi tiết
                    </button>
                  </div>
                </div>
                );
              })}
            </div>

            {/* Phân trang */}
            {resTotalPages > 1 && (
              <div className="prof-pagination">
                <button
                  className="prof-page-btn"
                  disabled={currentPage === 0}
                  onClick={() => setCurrentPage(p => p - 1)}
                >
                  ‹ Trước
                </button>
                <span className="prof-page-info">
                  Trang {currentPage + 1} / {resTotalPages}
                </span>
                <button
                  className="prof-page-btn"
                  disabled={currentPage >= resTotalPages - 1}
                  onClick={() => setCurrentPage(p => p + 1)}
                >
                  Sau ›
                </button>
              </div>
            )}
            </>
          )}
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="prof-section">
          {/* Thanh lọc + sort gộp 1 hàng */}
          <div className="prof-filter-bar">
            <div className="prof-filter-dates">
              <span className="prof-filter-label">Từ:</span>
              <input
                type="date"
                className="prof-filter-input"
                value={orderDateFrom}
                max={orderDateTo || undefined}
                onChange={e => setOrderDateFrom(e.target.value)}
              />
              <span className="prof-filter-label">Đến:</span>
              <input
                type="date"
                className="prof-filter-input"
                value={orderDateTo}
                min={orderDateFrom || undefined}
                onChange={e => setOrderDateTo(e.target.value)}
              />
              {(orderDateFrom || orderDateTo) && (
                <button className="prof-filter-clear" onClick={() => { setOrderDateFrom(''); setOrderDateTo(''); }}>
                  ✕
                </button>
              )}
            </div>
            <button
              className="prof-sort-btn"
              onClick={() => setOrderSortDir(d => d === 'desc' ? 'asc' : 'desc')}
              title={orderSortDir === 'desc' ? 'Đang hiện mới nhất trước' : 'Đang hiện cũ nhất trước'}
            >
              {orderSortDir === 'desc' ? '↓ Mới nhất' : '↑ Cũ nhất'}
            </button>
          </div>

          {loadingOrders ? (
            <div className="prof-order-list">
              {Array.from({ length: 3 }).map((_, i) => <OrderSkeleton key={i} />)}
            </div>
          ) : currentOrders.length === 0 ? (
            <div className="prof-empty-state">
              <span>🛒</span>
              <p>{(orderDateFrom || orderDateTo) ? 'Không có đơn hàng nào trong khoảng thời gian này.' : 'Bạn chưa có lịch sử gọi món nào.'}</p>
            </div>
          ) : (
            <>
            <div className="prof-order-list">
              {currentOrders.map((order) => {
                const items = order.items ?? [];
                const tableName = order.orderTables?.[0]?.table?.tableName ?? '—';
                const statusCfg = STATUS_CONFIG[order.orderStatus] || STATUS_CONFIG.PENDING;
                return (
                  <div key={order.orderId} className="prof-order-card">
                    <div className="prof-order-header">
                      <div className="prof-order-title-row">
                        <div className="prof-order-table">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3a8b46" strokeWidth="2">
                            <rect x="3" y="3" width="18" height="18" rx="2"/>
                            <path d="M3 9h18M9 21V9"/>
                          </svg>
                          Bàn {tableName}
                        </div>
                        <span className="prof-order-id">#{order.orderId?.slice(0, 8).toUpperCase()}</span>
                      </div>
                      <span
                        className="prof-res-badge"
                        style={{ color: statusCfg.color, background: statusCfg.bg }}
                      >
                        {statusCfg.label}
                      </span>
                    </div>

                    <div className="prof-order-items">
                      {items.length === 0 ? (
                        <span className="prof-order-extra">Không có món nào.</span>
                      ) : (
                        items.map((item, idx) => (
                          <div key={idx} className="prof-order-item-row">
                            <span className="prof-order-item-name">
                              {item.product?.name ?? '—'}
                            </span>
                            <span className="prof-order-item-qty">x{item.quantity ?? 1}</span>
                            <span className="prof-order-item-price">
                              {((item.priceInPurchase ?? 0) * (item.quantity ?? 1)).toLocaleString('vi-VN')}đ
                            </span>
                          </div>
                        ))
                      )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <span className="prof-order-extra">
                        {formatDate(order.createdAt)} {formatTime(order.createdAt)}
                        {order.paymentMethod && ` • ${order.paymentMethod === 'MOMO' ? 'MoMo' : 'Tiền mặt'}`}
                      </span>
                      <div className="prof-order-total">
                        Tổng: <strong>{(order.totalPrice ?? 0).toLocaleString('vi-VN')}đ</strong>
                      </div>
                    </div>

                    {order.reservationId && (
                      <div className="prof-order-res-link">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="4" width="18" height="18" rx="2"/>
                          <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
                          <line x1="3" y1="10" x2="21" y2="10"/>
                        </svg>
                        <span className="prof-order-res-text">Đơn từ lịch đặt bàn</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Phân trang */}
            {orderTotalPages > 1 && (
              <div className="prof-pagination">
                <button
                  className="prof-page-btn"
                  disabled={orderPage === 0}
                  onClick={() => setOrderPage(p => p - 1)}
                >
                  ‹ Trước
                </button>
                <span className="prof-page-info">
                  Trang {orderPage + 1} / {orderTotalPages}
                </span>
                <button
                  className="prof-page-btn"
                  disabled={orderPage >= orderTotalPages - 1}
                  onClick={() => setOrderPage(p => p + 1)}
                >
                  Sau ›
                </button>
              </div>
            )}
            </>
          )}
        </div>
      )}

      {activeTab === 'reviews' && (
        <div className="prof-section">
          <ReviewTab />
        </div>
      )}

      {/* ── Edit Modal ── */}
      {editOpen && (
        <EditProfileModal
          user={user}
          onClose={() => setEditOpen(false)}
          onSaved={(updated) => setUser(updated)}
        />
      )}

      {/* ── Reservation Detail ── */}
      {detailRes && (
        <ReservationDetailModal
          res={detailRes}
          orders={detailOrders}
          onClose={() => { setDetailRes(null); setDetailOrders([]); }}
        />
      )}

      {/* ── Cancel Confirm ── */}
      {cancelConfirm && (
        <div className="prof-modal-overlay" onClick={() => setCancelConfirm(null)}>
          <div className="prof-modal prof-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="prof-modal-header">
              <h3>Xác nhận hủy bàn</h3>
            </div>
            <div className="prof-modal-body">
              <p style={{ color: '#6b7280', fontSize: 14, lineHeight: 1.6 }}>
                Bạn có chắc muốn hủy đặt bàn này không?<br />
                Hành động này không thể hoàn tác.
              </p>
              <div className="prof-modal-actions">
                <button className="prof-btn-cancel" onClick={() => setCancelConfirm(null)}>Không</button>
                <button
                  className="prof-btn-save"
                  style={{ background: '#dc2626' }}
                  onClick={() => handleCancel(cancelConfirm)}
                >
                  Xác nhận hủy
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Mini preview of latest 3 reservations ─── */
function RecentReservationsPreview({ onViewAll, onDetail, onCancel }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.reservations.getMyReservations()
      .then((data) => {
        const list = Array.isArray(data) ? data : (Array.isArray(data?.content) ? data.content : []);
        setItems(list.slice(0, 3));
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="prof-recent">
      <h3 className="prof-recent-title">Lịch sử đặt bàn gần đây</h3>

      {loading ? (
        <div className="prof-loading-inline">
          <div className="prof-spinner-sm" /><span>Đang tải...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="prof-empty-state" style={{ padding: '24px 0' }}>
          <span>🗓</span>
          <p>Chưa có lịch sử đặt bàn.</p>
        </div>
      ) : (
        <div className="prof-res-list">
          {items.map((res) => {
            const tableName = (res.reservationTables ?? []).map(rt => rt.table?.tableName).filter(Boolean).join(', ') || '—';
            const status = res.reservationStatus;
            const canCancel = status === 'PENDING' || status === 'CONFIRMED';
            return (
            <div key={res.reservationId} className="prof-res-card">
              <ReservationIcon status={status} />
              <div className="prof-res-info">
                <div className="prof-res-top">
                  <span className="prof-res-table">Bàn {tableName}</span>
                  <StatusBadge status={status} />
                </div>
                <span className="prof-res-meta">
                  {res.numberOfGuests} người • {formatDate(res.startTime)} {formatTime(res.startTime)}
                </span>
              </div>
              <div className="prof-res-actions">
                {canCancel && (
                  <button
                    className="prof-res-btn prof-res-btn-cancel"
                    onClick={() => onCancel && onCancel(res.reservationId)}
                  >
                    Hủy bàn
                  </button>
                )}
                <button
                  className="prof-res-btn prof-res-btn-detail"
                  onClick={() => onDetail && onDetail(res)}
                >
                  Chi tiết
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {items.length > 0 && (
        <button className="prof-view-all" onClick={onViewAll}>
          Xem tất cả lịch sử →
        </button>
      )}
    </div>
  );
}
