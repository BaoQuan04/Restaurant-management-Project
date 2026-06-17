import React, { useState, useEffect, useMemo, useCallback } from 'react';
import './AdminReservationManagement.css';
import '../../pages/ReservationPage.css';
import api from '../../services/apiService';
import { SkeletonReservationCards } from './AdminSkeleton';
import AdminTableDetailModal from '../../components/AdminTableDetailModal';
import FloorPlanBg from '../../components/FloorPlanBg';

/* ── Floor layout — mirrors ReservationPage exactly ── */
const VIP_LEFT_COL = ['V-01', 'V-02', 'V-03', 'V-04'];
const VIP_SMALL_SET = new Set(['V-05', 'V-06']);
const ALL_ROWS = [
  ['N-01', null,  'N-02', null,  'N-03', null,  'N-04'],
  [null,   'N-05', null,  'N-06', null,  'N-07', null  ],
  ['N-08', null,  'N-09', null,  'S-01', null,  'S-02'],
  [null,   'S-03', null,  'S-04', null,  'S-05', null  ],
  [null,   null,  'V-05', 'V-06', null,  null,  null  ],
];

const STATUS_CONFIG = {
  PENDING: { label: 'Chờ Xác Nhận', color: '#e07a1c', bg: '#fff3e0' },
  CONFIRMED: { label: 'Đã Xác Nhận', color: '#0077cc', bg: '#e3f0fb' },
  ARRIVED: { label: 'Đã Tới', color: '#7c3aed', bg: '#f3e8ff' },
  COMPLETED: { label: 'Hoàn Thành', color: '#3a8b46', bg: '#e8f5e9' },
  CANCELLED: { label: 'Đã Hủy', color: '#9ca3af', bg: '#f3f4f6' },
  NO_SHOW: { label: 'Không Đến', color: '#dc2626', bg: '#fee2e2' },
  EXPIRED: { label: 'Hết Hạn', color: '#b45309', bg: '#fef3c7' },
};

function formatDateTime(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
}

function formatDateOnly(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatTimeOnly(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function formatDuration(startStr, endStr) {
  const s = formatTimeOnly(startStr);
  const e = formatTimeOnly(endStr);
  if (!e || e === s) return `${s} - Chưa cập nhật`;
  return `${s} - ${e}`;
}

// Luôn làm tròn tới đơn vị đồng — backend tính phụ phí/chiết khấu theo % có thể ra số lẻ.
function fmtMoney(amount) {
  return `${Math.round(amount || 0).toLocaleString('vi-VN')} đ`;
}

function getElapsedTime(startStr) {
  if (!startStr) return '';
  const diffMs = Date.now() - new Date(startStr).getTime();
  if (diffMs < 0) return 'Chưa bắt đầu';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins} phút`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}g ${m}ph` : `${h} giờ`;
}


const TERMINAL_STATUSES = new Set(['COMPLETED', 'CANCELLED', 'NO_SHOW', 'EXPIRED']);

function isAdminUser(user) {
  return Array.isArray(user?.roles) && user.roles.map(role => String(role).toUpperCase()).includes('ADMIN');
}

function getReservationTables(reservation) {
  return reservation?.reservationTables?.map(item => item.table).filter(Boolean) || [];
}

function getReservationTableNames(reservation) {
  return getReservationTables(reservation).map(table => table.tableName || 'Chưa rõ');
}

function isActiveReservation(reservation) {
  return !['COMPLETED', 'CANCELLED', 'NO_SHOW', 'EXPIRED'].includes(reservation?.reservationStatus);
}

function getTableKind(table) {
  const typeName = table?.tableType?.name || table?.tableType?.typeName || table?.tableType?.tableTypeName || '';
  const raw = `${typeName} ${table?.tableName || ''}`.toLowerCase();
  return raw.includes('vip') || raw.includes('room') || raw.includes('phòng') ? 'vip' : 'normal';
}

function getReservationTableStyle(res) {
  const first = getReservationTables(res)[0];
  const name = (first?.tableName || '').toUpperCase();
  if (name.startsWith('V')) return 'VIP';
  if (name.startsWith('S')) return 'SPECIAL';
  return 'STANDARD';
}

const TABLE_STYLE_BG = {
  STANDARD: '#2E7D32',
  SPECIAL:  '#43A047',
  VIP:      '#FFC107',
};

const TABLE_STYLE_TEXT = {
  STANDARD: '#ffffff',
  SPECIAL:  '#ffffff',
  VIP:      '#222222',
};

const TABLE_STYLE_BORDER = {
  STANDARD: '#1b5e20',
  SPECIAL:  '#2e7d32',
  VIP:      '#f9a800',
};



const TABLE_GROUP_ORDER = { N: 0, V: 1, S: 2 };

function parseTableName(tableName = '') {
  const normalized = String(tableName).trim().toUpperCase();
  const match = normalized.match(/^([A-Z]+)[-\s]?(\d+)$/);

  if (!match) {
    return {
      groupOrder: Number.MAX_SAFE_INTEGER,
      group: normalized,
      number: Number.MAX_SAFE_INTEGER,
      name: normalized,
    };
  }

  const [, group, rawNumber] = match;
  return {
    groupOrder: TABLE_GROUP_ORDER[group] ?? Number.MAX_SAFE_INTEGER,
    group,
    number: Number(rawNumber),
    name: normalized,
  };
}

function compareTablesByName(a, b) {
  const left = parseTableName(a?.tableName);
  const right = parseTableName(b?.tableName);

  return left.groupOrder - right.groupOrder
    || left.number - right.number
    || left.group.localeCompare(right.group)
    || left.name.localeCompare(right.name, 'vi', { numeric: true });
}

function ReservationMiniIcon({ name }) {
  const paths = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    arrow: <path d="M12 5v14m0 0 5-5m-5 5-5-5" />,
    table: (
      <>
        <path d="M4 9h16" />
        <path d="M6 9v10" />
        <path d="M18 9v10" />
        <path d="M8 5h8v4H8z" />
      </>
    ),
    calendar: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M8 3v4M16 3v4M4 10h16" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v5l3 2" />
      </>
    ),
    users: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20c1-4 3-6 6-6s5 2 6 6" />
        <path d="M16 11a3 3 0 1 0-1-5.8" />
        <path d="M18 20c-.3-2-1-3.5-2.2-4.5" />
      </>
    ),
    phone: (
      <>
        <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.7 19.7 0 0 1-8.6-3.1 19.3 19.3 0 0 1-6-6A19.7 19.7 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.7.6 2.5a2 2 0 0 1-.5 2.1L8 9.5a16 16 0 0 0 6.5 6.5l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.6.5 2.5.6a2 2 0 0 1 1.7 2Z" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1.6-4 4.2-6 8-6s6.4 2 8 6" />
      </>
    ),
  };

  return (
    <svg className="admin-res-mini-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  return (
    <span className="admin-res-badge" style={{ color: cfg.color, background: cfg.bg }}>
      {cfg.label}
    </span>
  );
}

function AdminFloorSeat({ table, visualStatus, isSelected, onClick }) {
  let seatClass;
  if (visualStatus === 'cash') seatClass = 'rmap-seat-cash';
  else if (visualStatus === 'reserved') seatClass = 'rmap-seat-reserved';
  else if (visualStatus === 'occupied' || visualStatus === 'unavailable') seatClass = 'rmap-seat-occupied';
  else {
    const style = table?.tableType?.tableStyle || '';
    if (style === 'VIP') seatClass = 'rmap-seat-vip';
    else if (style === 'SPECIAL') seatClass = 'rmap-seat-special';
    else seatClass = 'rmap-seat-normal';
  }
  const label = visualStatus === 'cash'     ? 'Thu Tiền'
    : visualStatus === 'available' ? 'Trống'
    : visualStatus === 'reserved'  ? 'Đã Đặt'
    : visualStatus === 'occupied'  ? 'Đang Dùng'
    : 'N/A';
  return (
    <div
      className={`rmap-seat ${seatClass} rmap-seat-clickable`}
      onClick={onClick}
      title={`${table?.tableName} — ${table?.maxSlot ?? '?'} chỗ`}
    >
      <div className="rmap-seat-box">{table?.tableName}</div>
      <span className="rmap-seat-label">{label}</span>
    </div>
  );
}

function StatusChangeModal({ reservation, onClose, onStatusChanged }) {
  const [cancelNote, setCancelNote]         = useState('');
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [isChanging, setIsChanging]         = useState(false);
  const [error, setError]                   = useState('');

  const status = reservation.reservationStatus;

  const doChange = async (newStatus) => {
    setIsChanging(true);
    setError('');
    try {
      const response = await api.reservations.changeStatus(reservation.reservationId, newStatus);
      if (response) { onStatusChanged(response); onClose(); }
    } catch (err) {
      setError(err.message || 'Cập nhật trạng thái thất bại.');
    } finally {
      setIsChanging(false);
    }
  };

  const doCancel = async () => {
    if (!cancelNote.trim()) { setError('Vui lòng nhập lý do hủy.'); return; }
    setIsChanging(true);
    setError('');
    try {
      const response = await api.reservations.cancelWithNote(
        reservation.reservationId,
        cancelNote.trim(),
        reservation.note || ''
      );
      if (response) { onStatusChanged(response); onClose(); }
    } catch (err) {
      setError(err.message || 'Hủy đặt bàn thất bại.');
    } finally {
      setIsChanging(false);
    }
  };

  /* ── Info summary shown in both phases ── */
  const InfoSummary = () => (
    <div className="admin-sc-info">
      <div className="admin-sc-info-row">
        <span>Khách hàng</span>
        <strong>{reservation.user?.displayName || 'Chưa có tên'}</strong>
      </div>
      <div className="admin-sc-info-row">
        <span>Bàn</span>
        <strong>{getReservationTableNames(reservation).join(', ') || 'Chưa rõ'}</strong>
      </div>
      <div className="admin-sc-info-row">
        <span>Thời gian</span>
        <strong>{formatDateTime(reservation.startTime)}</strong>
      </div>
      <div className="admin-sc-info-row">
        <span>Trạng thái</span>
        <StatusBadge status={status} />
      </div>
    </div>
  );

  /* ── Cancel confirm form ── */
  if (showCancelForm) {
    return (
      <div className="admin-res-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="admin-res-modal admin-res-modal-small">
          <div className="admin-res-modal-header">
            <h3>Hủy đặt bàn</h3>
            <button className="admin-res-modal-close" onClick={onClose}>✕</button>
          </div>
          <div className="admin-res-modal-body">
            <InfoSummary />
            <div className="admin-sc-cancel-form">
              <label className="admin-sc-note-label">Lý do hủy <span className="admin-sc-required">*</span></label>
              <textarea
                className="admin-sc-note-input"
                placeholder="Nhập lý do để thông báo cho khách hàng..."
                value={cancelNote}
                onChange={(e) => { setCancelNote(e.target.value); setError(''); }}
                rows={3}
                autoFocus
              />
              <p className="admin-sc-note-hint">Lý do này sẽ được ghi lại vào đặt bàn của khách.</p>
            </div>
            {error && <div className="admin-res-error">{error}</div>}
          </div>
          <div className="admin-res-modal-footer">
            <button className="admin-res-btn admin-res-btn-secondary" onClick={() => { setShowCancelForm(false); setError(''); }}>
              ← Quay lại
            </button>
            <button className="admin-res-btn admin-res-btn-danger" onClick={doCancel} disabled={isChanging || !cancelNote.trim()}>
              {isChanging ? 'Đang hủy...' : 'Xác nhận hủy'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Main action panel ── */
  return (
    <div className="admin-res-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-res-modal admin-res-modal-small">
        <div className="admin-res-modal-header">
          <h3>Cập nhật đặt bàn</h3>
          <button className="admin-res-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="admin-res-modal-body">
          <InfoSummary />

          <div className="admin-sc-actions">
            {status === 'PENDING' && (
              <button
                className="admin-sc-action-btn admin-sc-action-confirm"
                onClick={() => doChange('CONFIRMED')}
                disabled={isChanging}
              >
                <span className="admin-sc-action-icon">✓</span>
                <div>
                  <strong>Xác nhận đặt bàn</strong>
                  <span>Chấp nhận yêu cầu đặt bàn của khách</span>
                </div>
              </button>
            )}

            {status === 'CONFIRMED' && (
              <button
                className="admin-sc-action-btn admin-sc-action-arrived"
                onClick={() => doChange('ARRIVED')}
                disabled={isChanging}
              >
                <span className="admin-sc-action-icon">👋</span>
                <div>
                  <strong>Khách đã đến</strong>
                  <span>Khách đã có mặt tại nhà hàng</span>
                </div>
              </button>
            )}

            {(status === 'PENDING' || status === 'CONFIRMED' || status === 'ARRIVED') && (
              <button
                className="admin-sc-action-btn admin-sc-action-cancel"
                onClick={() => { setShowCancelForm(true); setError(''); }}
                disabled={isChanging}
              >
                <span className="admin-sc-action-icon">✕</span>
                <div>
                  <strong>Hủy đặt bàn</strong>
                  <span>Hủy và ghi lý do thông báo cho khách</span>
                </div>
              </button>
            )}
          </div>

          {error && <div className="admin-res-error" style={{ marginTop: 12 }}>{error}</div>}
        </div>

        <div className="admin-res-modal-footer">
          <button className="admin-res-btn admin-res-btn-secondary" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  );
}

function ReservationDetailModal({ reservation, onClose, onStatusClick }) {
  return (
    <div className="admin-res-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-res-modal">
        <div className="admin-res-modal-header">
          <h3>Chi tiết đặt bàn</h3>
          <button className="admin-res-modal-close" onClick={onClose}>x</button>
        </div>

        <div className="admin-res-modal-body">
          <div className="admin-res-detail-grid">
            <div className="admin-res-info-group">
              <label>Mã đặt bàn:</label>
              <span className="admin-res-info-value font-mono">{reservation.reservationId}</span>
            </div>
            <div className="admin-res-info-group">
              <label>Khách hàng:</label>
              <span className="admin-res-info-value">{reservation.user?.displayName || 'Chưa có tên'}</span>
            </div>
            <div className="admin-res-info-group">
              <label>Email:</label>
              <span className="admin-res-info-value">{reservation.user?.email || 'Chưa có email'}</span>
            </div>
            <div className="admin-res-info-group">
              <label>Số điện thoại:</label>
              <span className="admin-res-info-value">{reservation.user?.phone || 'Chưa có SĐT'}</span>
            </div>
            <div className="admin-res-info-group">
              <label>Ngày đặt:</label>
              <span className="admin-res-info-value">{formatDateOnly(reservation.reservedDate || reservation.startTime)}</span>
            </div>
            <div className="admin-res-info-group">
              <label>Giờ nhận bàn:</label>
              <span className="admin-res-info-value">{formatTimeOnly(reservation.startTime)}</span>
            </div>
            <div className="admin-res-info-group">
              <label>Giờ trả bàn:</label>
              <span className="admin-res-info-value">{formatTimeOnly(reservation.endTime)}</span>
            </div>
            <div className="admin-res-info-group">
              <label>Số khách:</label>
              <span className="admin-res-info-value">{reservation.numberOfGuests} người</span>
            </div>
            <div className="admin-res-info-group">
              <label>Tiền cọc:</label>
              <span className="admin-res-info-value">
                {reservation.depositAmount ? `${reservation.depositAmount.toLocaleString('vi-VN')} đ` : 'Không có'}
              </span>
            </div>
            <div className="admin-res-info-group">
              <label>Trạng thái:</label>
              <StatusBadge status={reservation.reservationStatus} />
            </div>
            {reservation.note && (
              <div className="admin-res-info-group admin-res-info-group-full">
                <label>Ghi chú:</label>
                <span className="admin-res-info-value">{reservation.note}</span>
              </div>
            )}
            {reservation.reservationTables?.length > 0 && (
              <div className="admin-res-info-group admin-res-info-group-full">
                <label>Bàn:</label>
                <div className="admin-res-tables-list">
                  {reservation.reservationTables.map((rt, idx) => (
                    <span key={idx} className="admin-res-table-tag">{rt.table?.tableName || 'Chưa rõ'}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="admin-res-modal-footer">
          <button className="admin-res-btn admin-res-btn-secondary" onClick={onClose}>Đóng</button>
          {!TERMINAL_STATUSES.has(reservation.reservationStatus) && (
            <button className="admin-res-btn admin-res-btn-primary" onClick={onStatusClick}>Đổi trạng thái</button>
          )}
        </div>
      </div>
    </div>
  );
}


function OrderItemsList({ items, orderId, snapRef }) {
  const snap = snapRef.current[orderId];
  const unchanged = items.filter(item => {
    const prevQty = snap?.get(item.product?.productId);
    return !snap || (prevQty !== undefined && item.quantity <= prevQty);
  });
  const changed = items.filter(item => {
    if (!snap) return false;
    const prevQty = snap.get(item.product?.productId);
    return prevQty === undefined || item.quantity > prevQty;
  });
  const hasChanged = snap && changed.length > 0;

  const renderRow = (item, idx) => {
    const prevQty = snap?.get(item.product?.productId);
    const isNew = snap !== undefined && prevQty === undefined;
    const added = snap !== undefined && prevQty !== undefined && item.quantity > prevQty
      ? item.quantity - prevQty : 0;
    return (
      <div
        key={item.orderItemId || item.product?.productId || idx}
        className={`admin-serving-order-item-row${isNew ? ' admin-order-item-new' : added > 0 ? ' admin-order-item-increased' : ''}`}
      >
        <span className="admin-serving-order-item-name">{item.product?.name}</span>
        <span className="admin-serving-order-item-qty">×{item.quantity}</span>
        {(isNew || added > 0) && (
          <span className="admin-order-item-badge">
            {isNew ? 'MỚI' : `+${added}`}
          </span>
        )}
        <span className="admin-serving-order-item-price">
          {fmtMoney(item.priceInPurchase * item.quantity)}
        </span>
      </div>
    );
  };

  return (
    <>
      {(hasChanged ? unchanged : items).map((item, idx) => renderRow(item, idx))}
      {hasChanged && (
        <>
          <div className="admin-order-separator"><span>Gọi thêm</span></div>
          {changed.map((item, idx) => renderRow(item, idx))}
        </>
      )}
    </>
  );
}

// Hiển thị toàn bộ order active của 1 cụm bàn (1 bàn hoặc nhiều bàn cùng reservation).
// Mỗi bàn giờ có order riêng (xem fix multi-table) nên cần breakdown từng bàn + tổng cộng.
function ExpandedOrdersPanel({ loading, orders, onRequestPay, snapRef }) {
  if (loading) {
    return <div className="admin-serving-order-loading"><div className="admin-res-spinner admin-res-spinner-sm" /></div>;
  }
  if (!orders || orders.length === 0) {
    return <p className="admin-serving-no-order">Chưa có đơn hàng</p>;
  }

  const isMulti = orders.length > 1;
  const payableOrders = orders.filter(o => o.orderStatus === 'PREPARE');
  const notReadyCount = orders.length - payableOrders.length;
  const combinedTotal = orders.reduce((s, o) => s + (o.totalPrice ?? 0), 0);

  return (
    <>
      {orders.map(order => {
        const tableName = order.orderTables?.[0]?.table?.tableName ?? '?';
        const subtotal = (order.items || []).reduce((s, it) => s + it.priceInPurchase * it.quantity, 0);
        const feeAmount = (order.totalPrice ?? subtotal) - subtotal;
        const feePct = subtotal > 0 ? Math.round((feeAmount / subtotal) * 100) : 0;
        return (
          <div key={order.orderId} className="admin-serving-order-block">
            <div className="admin-serving-order-header">
              {isMulti && <span className="admin-serving-order-table-name">Bàn {tableName}</span>}
              <StatusBadge status={order.orderStatus} />
              <span className="admin-serving-order-price">{fmtMoney(order.totalPrice)}</span>
            </div>
            {/* {order.orderStatus === 'PENDING' && (
              <p className="admin-serving-pending-label">🍽 Khách đã gọi món — đang chờ phục vụ</p>
            )} */}
            {(order.items || []).length > 0 && (
              <div className="admin-serving-order-items">
                <OrderItemsList items={order.items} orderId={order.orderId} snapRef={snapRef} />
              </div>
            )}
            {feeAmount !== 0 && (
              <div className="admin-serving-order-fee-row">
                <span>{feeAmount > 0 ? `Phụ phí bàn (+${feePct}%)` : `Chiết khấu bàn (${feePct}%)`}</span>
                <span>{feeAmount > 0 ? '+' : ''}{fmtMoney(feeAmount)}</span>
              </div>
            )}
          </div>
        );
      })}

      {isMulti && (
        <div className="admin-serving-order-grand-total">
          <span>TỔNG TẤT CẢ ({orders.length} bàn)</span>
          <span>{fmtMoney(combinedTotal)}</span>
        </div>
      )}

      {notReadyCount > 0 && payableOrders.length > 0 && (
        <p className="admin-serving-warning">
          {notReadyCount} bàn chưa yêu cầu thanh toán — chỉ xác nhận {payableOrders.length} bàn đã sẵn sàng.
        </p>
      )}

      {payableOrders.length > 0 && (
        <button className="admin-cash-confirm-btn" style={{ marginTop: 8 }} onClick={onRequestPay}>
          ✓ Xác nhận thu tiền{payableOrders.length > 1 ? ` tất cả (${payableOrders.length} bàn)` : ''}
        </button>
      )}
    </>
  );
}

export default function AdminReservationManagement({ currentUser }) {
  const [reservations, setReservations] = useState([]);
  const [tables, setTables] = useState([]);
  const [prepareOrders, setPrepareOrders] = useState([]);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // ── Inline serving card expansion ──────────────────────
  const [expandedServingKey, setExpandedServingKey] = useState(null);
  // 1 cụm bàn (reservation) có thể có nhiều order active — mỗi bàn 1 order riêng.
  const [expandedOrders, setExpandedOrders] = useState([]);
  const [expandedOrderLoading, setExpandedOrderLoading] = useState(false);
  const expandedServingInfoRef = React.useRef(null);
  // orderId → Map<productId, quantity> — snapshot lúc admin mở panel lần gần nhất
  const orderSnapshotRef = React.useRef({});
  // Modal xác nhận thanh toán (thay cho gọi checkout trực tiếp từ panel)
  const [payConfirmModal, setPayConfirmModal] = useState({ open: false, orders: [] });
  const [payConfirmLoading, setPayConfirmLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedReservationId, setSelectedReservationId] = useState('');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [detailModal, setDetailModal] = useState({ open: false, reservation: null });
  const [statusModal, setStatusModal] = useState({ open: false, reservation: null });
  const [tableDetailModal, setTableDetailModal] = useState({ open: false, table: null, reservation: null });

  const fetchPrepareOrders = useCallback(async () => {
    try {
      const [prepData, pendData] = await Promise.all([
        api.orders.getAll(0, 200, 'PREPARE'),
        api.orders.getAll(0, 200, 'PENDING'),
      ]);
      const prepList = prepData?.content ?? prepData;
      const pendList = pendData?.content ?? pendData;
      setPrepareOrders(Array.isArray(prepList) ? prepList : []);
      setPendingOrders(Array.isArray(pendList) ? pendList : []);
    } catch { /* ignore */ }
  }, []);

  const fetchReservations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [reservationResponse, tableResponse] = await Promise.all([
        api.reservations.getAll(0, 1000), // Load large amount for visual map
        api.tables.getAll(),
      ]);
      const content = reservationResponse?.content ?? reservationResponse;
      const nextReservations = Array.isArray(content) ? content : [];
      setReservations(nextReservations);
      setTables(Array.isArray(tableResponse) ? tableResponse : []);
      // Không tự động chọn — người dùng phải nhấn vào card để mở
    } catch (err) {
      setError(err.message || 'Lỗi khi tải dữ liệu đặt bàn.');
    } finally {
      setLoading(false);
    }
    // Also refresh prepare orders
    fetchPrepareOrders();
  }, [fetchPrepareOrders]);

  useEffect(() => {
    fetchReservations();

    // Poll PREPARE orders every 15 s to detect new cash payment requests
    const pollInterval = setInterval(fetchPrepareOrders, 15000);

    const handleRefresh = () => {
      if (document.visibilityState === 'visible') {
        fetchReservations();
      }
    };

    window.addEventListener('focus', fetchReservations);
    document.addEventListener('visibilitychange', handleRefresh);

    // Try to open an SSE connection to receive reservation change events from backend.
    // If SSE is not available or blocked by auth, this will silently fail and fallback to focus/visibility triggers.
    let es;
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('jwt_token') : null;
      const url = token ? `/api/reservations/stream?token=${encodeURIComponent(token)}` : '/api/reservations/stream';
      es = new EventSource(url);
      es.onmessage = () => {
        fetchReservations();
      };
      es.onerror = () => {
        // close on error to avoid noisy reconnects; rely on focus/visibility fallback
        try {
          es.close();
        } catch {
          es = null;
        }
      };
    } catch {
      es = null;
    }

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('focus', fetchReservations);
      document.removeEventListener('visibilitychange', handleRefresh);
      try {
        es?.close();
      } catch {
        es = null;
      }
    };
  }, [fetchReservations, fetchPrepareOrders]);

  const reservationStats = {
    total: reservations.length,
    pending: reservations.filter(res => res.reservationStatus === 'PENDING').length,
    confirmed: reservations.filter(res => ['CONFIRMED', 'ARRIVED'].includes(res.reservationStatus)).length,
    cancelled: reservations.filter(res => ['CANCELLED', 'NO_SHOW', 'EXPIRED'].includes(res.reservationStatus)).length,
  };

  const activeReservations = useMemo(() => {
    return reservations
      .filter(isActiveReservation)
      .sort((a, b) => new Date(a.startTime || a.reservedDate) - new Date(b.startTime || b.reservedDate));
  }, [reservations]);

  /* Reservations where customer has ARRIVED — "currently at table" */
  const arrivedReservations = useMemo(() =>
    reservations.filter(r => r.reservationStatus === 'ARRIVED'), [reservations]);

  /* Table IDs covered by an ARRIVED reservation */
  const arrivedTableIds = useMemo(() => {
    const ids = new Set();
    arrivedReservations.forEach(res =>
      getReservationTables(res).forEach(t => ids.add(t.tableId)));
    return ids;
  }, [arrivedReservations]);

  /* Tables that are OCCUPIED but have no ARRIVED reservation (walk-in orders) */
  const occupiedWithoutRsv = useMemo(() =>
    tables.filter(t =>
      String(t.tableStatus || '').toUpperCase() === 'OCCUPIED' &&
      !arrivedTableIds.has(t.tableId)
    ), [tables, arrivedTableIds]);

  const tableByName = useMemo(() => {
    const m = {};
    tables.forEach(t => { m[t.tableName] = t; });
    return m;
  }, [tables]);

  // Table names có order PREPARE + CASH đang chờ thu tiền → dùng để highlight floor map
  const cashTableNames = useMemo(() => {
    const names = new Set();
    prepareOrders
      .filter(o => o.paymentMethod === 'CASH')
      .forEach(o => (o.orderTables || []).forEach(ot => {
        if (ot.table?.tableName) names.add(ot.table.tableName);
      }));
    return names;
  }, [prepareOrders]);

  // Table names có order PENDING → khách vừa gọi món, chưa yêu cầu thanh toán
  const pendingTableNames = useMemo(() => {
    const names = new Set();
    pendingOrders.forEach(o => (o.orderTables || []).forEach(ot => {
      if (ot.table?.tableName) names.add(ot.table.tableName);
    }));
    return names;
  }, [pendingOrders]);

  const selectedReservation = useMemo(() => {
    return reservations.find(res => res.reservationId === selectedReservationId) || activeReservations[0] || reservations[0] || null;
  }, [activeReservations, reservations, selectedReservationId]);

  const selectedReservationTableIds = useMemo(() => {
    return new Set(getReservationTables(selectedReservation).map(table => table.tableId));
  }, [selectedReservation]);

  const selectedTable = useMemo(() => {
    return tables.find(table => table.tableId === selectedTableId)
      || getReservationTables(selectedReservation)[0]
      || null;
  }, [selectedReservation, selectedTableId, tables]);

  const searchedReservations = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    if (!keyword) return activeReservations;
    return reservations.filter(res => {
      const tableNames = getReservationTableNames(res).join(' ').toLowerCase();
      return String(res.reservationId || '').toLowerCase().includes(keyword)
        || tableNames.includes(keyword)
        || (res.user?.displayName || '').toLowerCase().includes(keyword)
        || (res.user?.phone || '').includes(searchTerm);
    });
  }, [activeReservations, reservations, searchTerm]);


  const getReservationForTable = (table) => {
    return activeReservations.find(res => getReservationTables(res).some(item => item.tableId === table.tableId || item.tableName === table.tableName));
  };

  const getTableVisualStatus = (table) => {
    // Cash payment request — ưu tiên cao nhất để admin nhận ra ngay
    if (cashTableNames.has(table.tableName)) return 'cash';
    const reserved = getReservationForTable(table);
    if (reserved) return 'reserved';
    const rawStatus = String(table.tableStatus || '').toLowerCase();
    if (rawStatus.includes('occupied')) return 'occupied';
    if (rawStatus.includes('reserved')) return 'unavailable';
    return 'available';
  };


  // Lưu snapshot items của order — dùng để highlight "gọi thêm món"
  const saveSnapshot = (order) => {
    if (!order?.orderId) return;
    orderSnapshotRef.current[order.orderId] = new Map(
      (order.items || []).map(item => [item.product?.productId, item.quantity])
    );
  };

  // Tìm TẤT CẢ order active của 1 cụm bàn — mỗi bàn trong reservation giờ có order riêng
  // (xem fix multi-table), nên không thể chỉ lấy 1 order đầu tiên tìm được như trước.
  const findActiveOrdersForTables = async (tableNames, reservationId) => {
    const candidates = new Map(); // orderId → order (summary, chưa chắc có items)

    prepareOrders.forEach(o => {
      if (o.orderTables?.some(ot => tableNames.includes(ot.table?.tableName))) candidates.set(o.orderId, o);
    });
    pendingOrders.forEach(o => {
      if (o.orderTables?.some(ot => tableNames.includes(ot.table?.tableName))) candidates.set(o.orderId, o);
    });

    if (reservationId) {
      try {
        const orders = await api.orders.getByReservation(reservationId);
        (Array.isArray(orders) ? orders : [])
          .filter(o => ['PENDING', 'PREPARE', 'AWAITING_PAYMENT'].includes(o.orderStatus))
          .forEach(o => candidates.set(o.orderId, o));
      } catch { /* ignore */ }
    }

    if (candidates.size === 0) {
      // Walk-in / order không gắn reservationId: tra theo từng tên bàn
      const results = await Promise.all(
        tableNames.map(name => api.orders.getActiveByTable(name).catch(() => null))
      );
      results.filter(Boolean).forEach(o => candidates.set(o.orderId, o));
    }

    const fulls = await Promise.all(
      [...candidates.keys()].map(id => api.orders.getById(id).catch(() => null))
    );
    return fulls.filter(Boolean);
  };

  const handleServingCardClick = async (key, tableNames, reservationId, meta) => {
    if (expandedServingKey === key) {
      setExpandedServingKey(null);
      setExpandedOrders([]);
      expandedServingInfoRef.current = null;
      return;
    }
    setExpandedServingKey(key);
    expandedServingInfoRef.current = { key, tableNames, reservationId, meta };
    setExpandedOrderLoading(true);
    setExpandedOrders([]);
    try {
      const orders = await findActiveOrdersForTables(tableNames, reservationId);
      orders.forEach(saveSnapshot);
      setExpandedOrders(orders);
    } catch { /* ignore */ }
    finally { setExpandedOrderLoading(false); }
  };

  const closeServingDetail = () => {
    setExpandedServingKey(null);
    setExpandedOrders([]);
    expandedServingInfoRef.current = null;
  };

  // Auto-refresh các order đang mở khi polling phát hiện thêm món (totalPrice thay đổi)
  // KHÔNG cập nhật snapshot — để items mới được highlight
  useEffect(() => {
    if (expandedOrders.length === 0 || expandedOrderLoading) return;
    const stale = expandedOrders.filter(eo => {
      const match = pendingOrders.find(o => o.orderId === eo.orderId)
        || prepareOrders.find(o => o.orderId === eo.orderId);
      return match && match.totalPrice !== eo.totalPrice;
    });
    if (stale.length === 0) return;
    Promise.all(stale.map(eo => api.orders.getById(eo.orderId).catch(() => null)))
      .then(updated => {
        setExpandedOrders(prev => prev.map(o => updated.find(u => u && u.orderId === o.orderId) || o));
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingOrders, prepareOrders]);

  // Mở bảng xác nhận thanh toán — chỉ tính các order đã ở PREPARE (đã yêu cầu thu tiền)
  const openPayConfirm = () => {
    const payable = expandedOrders.filter(o => o.orderStatus === 'PREPARE');
    if (payable.length === 0) return;
    setError('');
    setPayConfirmModal({ open: true, orders: payable });
  };

  const closePayConfirm = () => {
    if (payConfirmLoading) return;
    setPayConfirmModal({ open: false, orders: [] });
  };

  const submitPayConfirm = async () => {
    const { orders } = payConfirmModal;
    if (orders.length === 0) return;
    setPayConfirmLoading(true);
    try {
      if (orders.length > 1) {
        await api.orders.bulkCheckout(orders.map(o => o.orderId));
      } else {
        await api.checkoutV2.checkout(orders[0].orderId, 'CASH');
      }
      setPayConfirmModal({ open: false, orders: [] });
      setExpandedServingKey(null);
      setExpandedOrders([]);
      expandedServingInfoRef.current = null;
      fetchReservations();
    } catch (err) {
      setError(err.message || 'Xác nhận thu tiền thất bại.');
      setPayConfirmModal({ open: false, orders: [] });
    } finally {
      setPayConfirmLoading(false);
    }
  };

  const handleStatusChanged = (updatedReservation) => {
    setReservations(prev => prev.map(res => res.reservationId === updatedReservation.reservationId ? updatedReservation : res));
  };

  if (!isAdminUser(currentUser)) {
    return (
      <div className="admin-res-unauthorized">
        <h2>Truy cập bị từ chối</h2>
        <p>Bạn không có quyền truy cập trang này.</p>
      </div>
    );
  }

  return (
    <div className="admin-res-page">
      {/* <div className="admin-res-header">
          <div className="admin-res-title-section">
          <h1>Bàn Ăn</h1>
          <p className="admin-res-subtitle">Quản lý bàn ăn, đặt bàn và xác nhận thanh toán.</p>
          <p className="admin-res-auto-refresh">Dữ liệu tự động cập nhật khi có thay đổi.</p>
        </div>
      </div> */}

      {error && <div className="admin-res-alert admin-res-alert-error">{error}</div>}

      {/* <div className="admin-res-stats admin-res-stats-compact">
        <div className="admin-res-stat"><span>Tổng đặt bàn</span><strong>{reservationStats.total}</strong></div>
        <div className="admin-res-stat"><span>Sắp tới</span><strong>{activeReservations.length}</strong></div>
        <div className="admin-res-stat"><span>Đang phục vụ</span><strong>{reservationStats.confirmed}</strong></div>
        <div className="admin-res-stat muted"><span>Tổng bàn</span><strong>{tables.length}</strong></div>
      </div> */}

      {loading ? (
        <SkeletonReservationCards count={6} />
      ) : (
        <>
        {/* ── Đang phục vụ (expandable, tích hợp xác nhận thu tiền) ── */}
        {(arrivedReservations.length > 0 || occupiedWithoutRsv.length > 0) && (
          <section className="admin-serving-section">
            <div className="admin-serving-header">
              <span className="admin-serving-live-dot" />
              <h2 className="admin-serving-title">
                Đang Phục Vụ
                <span className="admin-serving-count">
                  {arrivedReservations.length + occupiedWithoutRsv.length} bàn
                </span>
              </h2>
            </div>
            <div className="admin-serving-grid">

              {/* Reservation-based cards */}
              {arrivedReservations.map(res => {
                const resTableNames = getReservationTableNames(res);
                const tableNameStr = resTableNames.join(', ');
                const tableStyle = getReservationTableStyle(res);
                const key = res.reservationId;
                const isExpanded = expandedServingKey === key;
                const hasCashReq = prepareOrders.some(o =>
                  o.paymentMethod === 'CASH' &&
                  o.orderTables?.some(ot => resTableNames.includes(ot.table?.tableName))
                );
                const hasPendingOrder = !hasCashReq && resTableNames.some(n => pendingTableNames.has(n));
                return (
                  <div
                    key={key}
                    className={`admin-serving-card${hasCashReq ? ' admin-serving-card-cash' : hasPendingOrder ? ' admin-serving-card-ordering' : ''}${isExpanded ? ' admin-serving-card-expanded' : ''}`}
                    style={!hasCashReq && !hasPendingOrder ? { borderTopColor: TABLE_STYLE_BG[tableStyle] } : undefined}
                    onClick={() => handleServingCardClick(key, resTableNames, res.reservationId, {
                      title: tableNameStr,
                      subtitle: `${res.user?.displayName || 'Khách vãng lai'} · ${res.user?.phone || '—'} · ${formatTimeOnly(res.startTime)} · ${res.numberOfGuests} người`,
                    })}
                  >
                    <div className="admin-serving-card-top">
                      <span
                        className="admin-serving-table-badge"
                        style={{ background: TABLE_STYLE_BG[tableStyle], color: TABLE_STYLE_TEXT[tableStyle] }}
                      >
                        {tableNameStr}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {hasCashReq && (
                          <span className="admin-serving-cash-badge">💵</span>
                        )}
                        {hasPendingOrder && (
                          <span className="admin-serving-pending-badge" title="Có món mới cần phục vụ">🍽</span>
                        )}
                        <span className="admin-serving-elapsed">{getElapsedTime(res.startTime)}</span>
                      </div>
                    </div>
                    <div className="admin-serving-name">{res.user?.displayName || 'Khách vãng lai'}</div>
                    <div className="admin-serving-meta">
                      <span>{res.user?.phone || '—'}</span>
                      <span>·</span>
                      <span>{formatTimeOnly(res.startTime)}</span>
                      <span>·</span>
                      <span>{res.numberOfGuests} người</span>
                    </div>
                    <div className="admin-serving-note">
                      {res.note ? res.note.replace(/^Name:\s*/i, '').split('|')[0].trim() : ''}
                    </div>
                  </div>
                );
              })}

              {/* Walk-in cards */}
              {occupiedWithoutRsv.map(table => {
                const key = table.tableId;
                const isExpanded = expandedServingKey === key;
                const hasCashReq = prepareOrders.some(o =>
                  o.paymentMethod === 'CASH' &&
                  o.orderTables?.some(ot => ot.table?.tableName === table.tableName)
                );
                const hasPendingOrder = !hasCashReq && pendingTableNames.has(table.tableName);
                return (
                  <div
                    key={key}
                    className={`admin-serving-card admin-serving-card-walkin${hasCashReq ? ' admin-serving-card-cash' : hasPendingOrder ? ' admin-serving-card-ordering' : ''}${isExpanded ? ' admin-serving-card-expanded' : ''}`}
                    onClick={() => handleServingCardClick(key, [table.tableName], null, {
                      title: table.tableName,
                      subtitle: `Khách vãng lai · Không có đặt bàn trước · ${table.maxSlot ?? '?'} chỗ`,
                    })}
                  >
                    <div className="admin-serving-card-top">
                      <span className="admin-serving-table-badge admin-serving-walkin-badge">
                        {table.tableName}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {hasCashReq && (
                          <span className="admin-serving-cash-badge">💵</span>
                        )}
                        {hasPendingOrder && (
                          <span className="admin-serving-pending-badge" title="Có món mới cần phục vụ">🍽</span>
                        )}
                        <span className="admin-serving-elapsed">Đang dùng</span>
                      </div>
                    </div>
                    <div className="admin-serving-name">Khách Vãng Lai</div>
                    <div className="admin-serving-meta">
                      <span>Không Có Đặt Bàn Trước</span>
                      <span>·</span>
                      <span>{table.maxSlot ?? '?'} chỗ</span>
                    </div>
                  </div>
                );
              })}

            </div>
          </section>
        )}

        <section className="admin-res-map-layout">
          <div className="admin-res-map-panel">
            <div className="admin-res-floor">
              <FloorPlanBg className="admin-floor-plan-bg" />

              {/* Combined layout — mirrors ReservationPage */}
              <div className="combined-wrapper" style={{ position: 'relative', zIndex: 1 }}>
                {/* VIP column — left */}
                <div className="rmap-left">
                  <p className="rmap-section-label">VIP Room</p>
                  {VIP_LEFT_COL.map(name => {
                    const table = tableByName[name];
                    if (!table) return null;
                    const visualStatus = getTableVisualStatus(table);
                    const tableReservation = getReservationForTable(table);
                    return (
                      <div
                        key={name}
                        className="rmap-left-cell"
                        onClick={() => {
                          setSelectedTableId(table.tableId);
                          if (tableReservation) setSelectedReservationId(tableReservation.reservationId);
                          setTableDetailModal({ open: true, table, reservation: tableReservation ?? null });
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <AdminFloorSeat table={table} visualStatus={visualStatus} isSelected={false} />
                      </div>
                    );
                  })}
                </div>

                {/* Main area — all 5 rows */}
                <div className="combined-main">
                  {ALL_ROWS.map((row, ri) => (
                    <div key={ri} className="mhall-row">
                      {row.map((name, ci) => {
                        if (!name) return <div key={ci} className="rmap-empty" />;
                        const table = tableByName[name];
                        if (!table) return <div key={ci} className="rmap-empty" />;
                        const visualStatus = getTableVisualStatus(table);
                        const tableReservation = getReservationForTable(table);
                        const handleClick = () => {
                          setSelectedTableId(table.tableId);
                          if (tableReservation) setSelectedReservationId(tableReservation.reservationId);
                          setTableDetailModal({ open: true, table, reservation: tableReservation ?? null });
                        };
                        return VIP_SMALL_SET.has(name) ? (
                          <div
                            key={ci}
                            className="rmap-bordered-cell"
                            onClick={handleClick}
                            style={{ cursor: 'pointer' }}
                          >
                            <AdminFloorSeat table={table} visualStatus={visualStatus} isSelected={false} />
                          </div>
                        ) : (
                          <AdminFloorSeat
                            key={ci}
                            table={table}
                            visualStatus={visualStatus}
                            isSelected={false}
                            onClick={handleClick}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

            </div>

            <div className="admin-res-legend">
              <span><i className="available" /> Trống</span>
              <span><i className="reserved" /> Đã Đặt</span>
              <span><i className="occupied" /> Đang Dùng</span>
              <span><i className="unavailable" /> Không Khả Dụng</span>
              <span><i className="cash" /> Thu Tiền</span>
            </div>
          </div>

          <aside className="admin-res-side-panel">
            <h2>Đặt Bàn Sắp Tới</h2>

            <div className="admin-res-side-search">
              <ReservationMiniIcon name="search" />
              <input
                value={searchTerm}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Tìm bàn hoặc mã đặt bàn"
              />
              {(searchFocused || searchTerm) && searchedReservations.length > 0 && (
                <div className="admin-res-search-results">
                  {searchedReservations.slice(0, 6).map(res => (
                    <button
                      key={res.reservationId}
                      onMouseDown={() => {
                        setSelectedReservationId(res.reservationId);
                        setSelectedTableId(getReservationTables(res)[0]?.tableId || '');
                      }}
                    >
                      <strong>{String(res.reservationId).slice(0, 8)}</strong>
                      <span>{getReservationTableNames(res).join(', ') || 'Chưa gán bàn'} · {res.user?.displayName || 'Khách'}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="admin-res-card-list">
              {activeReservations.length === 0 ? (
                <p className="admin-res-empty">Không có Đơn Đặt Bàn nào sắp tới.</p>
              ) : (
                (searchTerm ? searchedReservations : activeReservations).map(res => {
                  const isOpen = selectedReservationId === res.reservationId;
                  const tableStyle = getReservationTableStyle(res);
                  const cardBg     = TABLE_STYLE_BG[tableStyle];
                  const cardText   = TABLE_STYLE_TEXT[tableStyle];
                  const cardBorder = TABLE_STYLE_BORDER[tableStyle];
                  return (
                    <div
                      key={res.reservationId}
                      className={`admin-res-booking-card ${isOpen ? 'active' : ''}`}
                      style={{ borderColor: cardBorder }}
                    >
                      {/* Header — luôn hiện, click để toggle */}
                      <button
                        className="admin-res-card-header"
                        style={{ background: cardBg, color: cardText }}
                        onClick={() => {
                          const nextId = isOpen ? '' : res.reservationId;
                          setSelectedReservationId(nextId);
                          setSelectedTableId(isOpen ? '' : (getReservationTables(res)[0]?.tableId || ''));
                        }}
                      >
                        <div className="admin-res-card-header-top">
                          <strong>{String(res.reservationId).slice(0, 8)}</strong>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <StatusBadge status={res.reservationStatus} />
                            <span className={`admin-res-chevron ${isOpen ? 'open' : ''}`}>▾</span>
                          </div>
                        </div>
                        <span className="admin-res-card-meta">
                          {res.user?.displayName || 'Khách'} · {formatDateOnly(res.startTime)}
                        </span>
                      </button>

                      {/* Body — chỉ hiện khi mở */}
                      {isOpen && (
                        <div className="admin-res-card-body">
                          <div className="admin-res-detail-top">
                            <span className="admin-res-table-icon" style={{ background: cardBg, color: cardText }}><ReservationMiniIcon name="table" /></span>
                            <div>
                              <p>Bàn</p>
                              <strong>{getReservationTableNames(res).join(', ') || 'Chưa gán bàn'}</strong>
                            </div>
                          </div>
                          <div className="admin-res-detail-field">
                            <ReservationMiniIcon name="calendar" />
                            <div><span>Ngày và giờ</span><strong>{formatDateTime(res.startTime)}</strong></div>
                          </div>
                          <div className="admin-res-detail-field">
                            <ReservationMiniIcon name="clock" />
                            <div><span>Thời lượng</span><strong>{formatDuration(res.startTime, res.endTime)}</strong></div>
                          </div>
                          <div className="admin-res-detail-field">
                            <ReservationMiniIcon name="users" />
                            <div><span>Số khách</span><strong>{res.numberOfGuests} người</strong></div>
                          </div>
                          <div className="admin-res-detail-field">
                            <ReservationMiniIcon name="user" />
                            <div><span>Khách hàng</span><strong>{res.user?.displayName || 'Chưa có tên'}</strong></div>
                          </div>
                          <div className="admin-res-detail-field">
                            <ReservationMiniIcon name="phone" />
                            <div><span>Số điện thoại</span><strong>{res.user?.phone || 'Chưa có SĐT'}</strong></div>
                          </div>
                          <div className="admin-res-detail-actions">
                            <button className="admin-res-btn admin-res-btn-secondary" onClick={() => setDetailModal({ open: true, reservation: res })}>Xem chi tiết</button>
                            {!TERMINAL_STATUSES.has(res.reservationStatus) && (
                              <button className="admin-res-btn admin-res-btn-primary" style={{ background: cardBg, color: cardText, borderColor: cardBorder }} onClick={() => setStatusModal({ open: true, reservation: res })}>Đổi trạng thái</button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </section>
        </>
      )}

      {tableDetailModal.open && tableDetailModal.table && (
        <AdminTableDetailModal
          table={tableDetailModal.table}
          allReservations={reservations}
          onClose={() => setTableDetailModal({ open: false, table: null, reservation: null })}
          onChangeStatus={(res) => {
            setTableDetailModal({ open: false, table: null, reservation: null });
            setStatusModal({ open: true, reservation: res });
          }}
          onReservationCreated={fetchReservations}
        />
      )}
      {detailModal.open && (
        <ReservationDetailModal
          reservation={detailModal.reservation}
          onClose={() => setDetailModal({ open: false, reservation: null })}
          onStatusClick={() => {
            setDetailModal({ open: false, reservation: null });
            setStatusModal({ open: true, reservation: detailModal.reservation });
          }}
        />
      )}
      {statusModal.open && (
        <StatusChangeModal
          reservation={statusModal.reservation}
          onClose={() => setStatusModal({ open: false, reservation: null })}
          onStatusChanged={(updated) => {
            handleStatusChanged(updated);
            setStatusModal({ open: false, reservation: null });
          }}
        />
      )}
      {expandedServingKey && (
        <div className="admin-res-modal-overlay" onClick={(e) => e.target === e.currentTarget && closeServingDetail()}>
          <div className="admin-res-modal admin-res-modal-small">
            <div className="admin-res-modal-header">
              <div>
                <h3>{expandedServingInfoRef.current?.meta?.title || 'Chi tiết bàn'}</h3>
                {expandedServingInfoRef.current?.meta?.subtitle && (
                  <p className="admin-serving-modal-subtitle">{expandedServingInfoRef.current.meta.subtitle}</p>
                )}
              </div>
              <button className="admin-res-modal-close" onClick={closeServingDetail}>✕</button>
            </div>
            <div className="admin-res-modal-body">
              <ExpandedOrdersPanel
                loading={expandedOrderLoading}
                orders={expandedOrders}
                onRequestPay={openPayConfirm}
                snapRef={orderSnapshotRef}
              />
            </div>
          </div>
        </div>
      )}
      {payConfirmModal.open && (
        <div className="admin-res-modal-overlay" onClick={(e) => e.target === e.currentTarget && closePayConfirm()}>
          <div className="admin-res-modal admin-res-modal-small">
            <div className="admin-res-modal-header">
              <h3>Xác nhận thanh toán</h3>
              <button className="admin-res-modal-close" onClick={closePayConfirm} disabled={payConfirmLoading}>✕</button>
            </div>
            <div className="admin-res-modal-body">
              {payConfirmModal.orders.map(order => {
                const tableName = order.orderTables?.[0]?.table?.tableName ?? '?';
                const subtotal = (order.items || []).reduce((s, it) => s + it.priceInPurchase * it.quantity, 0);
                const feeAmount = (order.totalPrice ?? subtotal) - subtotal;
                const feePct = subtotal > 0 ? Math.round((feeAmount / subtotal) * 100) : 0;
                return (
                  <div key={order.orderId} className="admin-pay-confirm-block">
                    <div className="admin-pay-confirm-table">Bàn {tableName}</div>
                    {(order.items || []).map(item => (
                      <div key={item.orderItemId || item.product?.productId} className="admin-pay-confirm-row">
                        <span>{item.product?.name} ×{item.quantity}</span>
                        <span>{fmtMoney(item.priceInPurchase * item.quantity)}</span>
                      </div>
                    ))}
                    <div className="admin-pay-confirm-row admin-pay-confirm-subtotal">
                      <span>Tạm tính</span><span>{fmtMoney(subtotal)}</span>
                    </div>
                    {feeAmount !== 0 && (
                      <div className="admin-pay-confirm-row">
                        <span>{feeAmount > 0 ? `Phụ phí bàn (+${feePct}%)` : `Chiết khấu bàn (${feePct}%)`}</span>
                        <span>{feeAmount > 0 ? '+' : ''}{fmtMoney(feeAmount)}</span>
                      </div>
                    )}
                    <div className="admin-pay-confirm-row admin-pay-confirm-total">
                      <span>Tổng bàn {tableName}</span><span>{fmtMoney(order.totalPrice)}</span>
                    </div>
                  </div>
                );
              })}

              {payConfirmModal.orders.length > 1 && (
                <div className="admin-pay-confirm-grand-total">
                  <span>TỔNG CỘNG ({payConfirmModal.orders.length} bàn)</span>
                  <span>{fmtMoney(payConfirmModal.orders.reduce((s, o) => s + (o.totalPrice ?? 0), 0))}</span>
                </div>
              )}

              {error && <div className="admin-res-error">{error}</div>}
            </div>
            <div className="admin-res-modal-footer">
              <button className="admin-res-btn admin-res-btn-secondary" onClick={closePayConfirm} disabled={payConfirmLoading}>
                Hủy
              </button>
              <button className="admin-res-btn admin-res-btn-primary" onClick={submitPayConfirm} disabled={payConfirmLoading}>
                {payConfirmLoading ? 'Đang xử lý...' : '✓ Xác nhận đã thu tiền'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
