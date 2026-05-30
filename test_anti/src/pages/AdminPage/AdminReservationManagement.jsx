import React, { useState, useEffect, useMemo, useCallback } from 'react';
import './AdminReservationManagement.css';
import '../../pages/ReservationPage.css';
import api from '../../services/apiService';
import AdminTableDetailModal from '../../components/AdminTableDetailModal';

/* ── Floor layout — mirrors ReservationPage ── */
const MAIN_HALL_ROWS = [
  [null, 'N-01', null, 'N-02', null, 'N-03', null, 'N-04'],
  [null, null,   'N-05', null, 'N-06', null, 'N-07', null],
  [null, 'N-08', null,   'N-09', null, 'S-01', null],
  [null, null,   'S-02', null, 'S-03', null, 'S-04', null],
];
const VIP_LEFT_COL = ['V-01', 'V-02', 'V-03', 'V-04'];
const VIP_RIGHT_ROWS = [
  [null, null, null, 'S-05', null, null, null],
  [null, null, null, 'V-05', 'V-06', null, null],
];
const VIP_SMALL_SET = new Set(['V-05', 'V-06']);
const HALL_TABS = [
  { key: 'main', label: 'Main Hall' },
  { key: 'vip',  label: 'VIP Hall' },
];

const STATUS_CONFIG = {
  PENDING:   { label: 'Chờ xác nhận', color: '#e07a1c', bg: '#fff3e0' },
  CONFIRMED: { label: 'Đã xác nhận', color: '#0077cc', bg: '#e3f0fb' },
  ARRIVED:   { label: 'Đã tới',       color: '#7c3aed', bg: '#f3e8ff' },
  COMPLETED: { label: 'Hoàn thành',  color: '#3a8b46', bg: '#e8f5e9' },
  CANCELLED: { label: 'Đã hủy',      color: '#9ca3af', bg: '#f3f4f6' },
  NO_SHOW:   { label: 'Không đến',   color: '#dc2626', bg: '#fee2e2' },
  EXPIRED:   { label: 'Hết hạn',     color: '#b45309', bg: '#fef3c7' },
};

// Trạng thái admin có thể đặt thủ công (loại bỏ trạng thái hệ thống tự xử lý)
const MANUAL_STATUSES = [
  { value: 'PENDING',   label: 'Chờ xác nhận',  desc: 'Đang chờ nhà hàng xác nhận' },
  { value: 'CONFIRMED', label: 'Xác nhận',       desc: 'Nhà hàng đã xác nhận, khách chưa đến' },
  { value: 'ARRIVED',   label: 'Khách đã đến',   desc: 'Khách đã có mặt tại bàn' },
  { value: 'CANCELLED', label: 'Hủy đặt bàn',    desc: 'Hủy toàn bộ lịch đặt bàn này' },
];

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
  if (isSelected) {
    seatClass = 'rmap-seat-selected-state';
  } else if (visualStatus === 'reserved') {
    seatClass = 'rmap-seat-reserved';
  } else if (visualStatus === 'occupied') {
    seatClass = 'rmap-seat-occupied';
  } else if (visualStatus === 'unavailable') {
    seatClass = 'rmap-seat-unavailable';
  } else {
    // available — màu theo loại bàn
    const style = table?.tableType?.tableStyle || '';
    if (style === 'VIP') seatClass = 'rmap-seat-vip';
    else if (style === 'SPECIAL') seatClass = 'rmap-seat-special';
    else seatClass = 'rmap-seat-normal';
  }

  const label = isSelected       ? 'Đang chọn'
    : visualStatus === 'available'  ? 'Trống'
    : visualStatus === 'reserved'   ? 'Đã đặt'
    : visualStatus === 'occupied'   ? 'Đang dùng'
    : visualStatus === 'unavailable'? 'Không khả dụng'
    : 'N/A';

  return (
    <div
      className={`rmap-seat ${seatClass} rmap-seat-clickable`}
      onClick={onClick}
      title={`${table?.tableName} — ${table?.maxSlot ?? '?'} chỗ (${label})`}
    >
      <div className="rmap-seat-box">{table?.tableName}</div>
      <span className="rmap-seat-label">{label}</span>
    </div>
  );
}

function StatusChangeModal({ reservation, onClose, onStatusChanged }) {
  const currentStatus = reservation.reservationStatus;
  // Chỉ cho phép thay đổi sang các trạng thái admin thủ công,
  // loại bỏ trạng thái hiện tại, COMPLETED/NO_SHOW/EXPIRED (hệ thống tự xử lý)
  const availableTargets = MANUAL_STATUSES.filter(s => s.value !== currentStatus);
  const [selectedStatus, setSelectedStatus] = useState(availableTargets[0]?.value || currentStatus);
  const [isChanging, setIsChanging] = useState(false);
  const [error, setError] = useState('');

  const handleChange = async () => {
    setIsChanging(true);
    setError('');
    try {
      const response = await api.reservations.changeStatus(reservation.reservationId, selectedStatus);
      if (response) {
        onStatusChanged(response);
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Cập nhật trạng thái thất bại.');
    } finally {
      setIsChanging(false);
    }
  };

  const selectedMeta = MANUAL_STATUSES.find(s => s.value === selectedStatus);
  const isCancelAction = selectedStatus === 'CANCELLED';

  return (
    <div className="admin-res-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-res-modal">
        <div className="admin-res-modal-header">
          <h3>Cập nhật trạng thái đặt bàn</h3>
          <button className="admin-res-modal-close" onClick={onClose}>×</button>
        </div>

        <div className="admin-res-modal-body">
          {/* Thông tin nhanh */}
          <div className="admin-res-sc-info">
            <div>
              <span className="admin-res-sc-label">Khách hàng</span>
              <strong>{reservation.user?.displayName || 'Chưa có tên'}</strong>
            </div>
            <div>
              <span className="admin-res-sc-label">Thời gian</span>
              <strong>{formatDateTime(reservation.startTime)}</strong>
            </div>
            <div>
              <span className="admin-res-sc-label">Trạng thái hiện tại</span>
              <StatusBadge status={currentStatus} />
            </div>
          </div>

          {/* Lưu ý trạng thái hệ thống */}
          <div className="admin-res-sc-note">
            <span>ℹ️</span>
            <span>Các trạng thái <strong>Hoàn thành</strong>, <strong>Không đến</strong> và <strong>Hết hạn</strong> do hệ thống tự động xử lý.</span>
          </div>

          {/* Chọn trạng thái */}
          <div className="admin-res-sc-options">
            {availableTargets.map(({ value, label, desc }) => (
              <label
                key={value}
                className={`admin-res-sc-option${selectedStatus === value ? ' selected' : ''}${value === 'CANCELLED' ? ' danger' : ''}`}
              >
                <input
                  type="radio"
                  name="newStatus"
                  value={value}
                  checked={selectedStatus === value}
                  onChange={() => setSelectedStatus(value)}
                />
                <div>
                  <strong>{label}</strong>
                  <span>{desc}</span>
                </div>
              </label>
            ))}
          </div>

          {error && <div className="admin-res-error">{error}</div>}
        </div>

        <div className="admin-res-modal-footer">
          <button className="admin-res-btn admin-res-btn-secondary" onClick={onClose}>Hủy</button>
          <button
            className={`admin-res-btn ${isCancelAction ? 'admin-res-btn-danger' : 'admin-res-btn-primary'}`}
            onClick={handleChange}
            disabled={isChanging || availableTargets.length === 0}
          >
            {isChanging ? 'Đang cập nhật...' : isCancelAction ? '✕ Hủy đặt bàn' : 'Cập nhật trạng thái'}
          </button>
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


export default function AdminReservationManagement({ currentUser }) {
  const [reservations, setReservations] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeHall, setActiveHall] = useState('main');
  const [selectedReservationId, setSelectedReservationId] = useState('');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [detailModal, setDetailModal] = useState({ open: false, reservation: null });
  const [statusModal, setStatusModal] = useState({ open: false, reservation: null });
  const [tableDetailModal, setTableDetailModal] = useState({ open: false, table: null, reservation: null });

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
      setSelectedReservationId(prev => prev || nextReservations.find(isActiveReservation)?.reservationId || nextReservations[0]?.reservationId || '');
    } catch (err) {
      setError(err.message || 'Lỗi khi tải dữ liệu đặt bàn.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReservations();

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
      window.removeEventListener('focus', fetchReservations);
      document.removeEventListener('visibilitychange', handleRefresh);
      try {
        es?.close();
      } catch {
        es = null;
      }
    };
  }, [fetchReservations]);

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

  const tableByName = useMemo(() => {
    const m = {};
    tables.forEach(t => { m[t.tableName] = t; });
    return m;
  }, [tables]);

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
    if (selectedTableId) {
      if (selectedTableId === table.tableId) return 'selected';
    } else {
      if (selectedReservationTableIds.has(table.tableId)) return 'selected';
    }
    const reserved = getReservationForTable(table);
    if (reserved) return 'reserved';
    const rawStatus = String(table.tableStatus || '').toLowerCase();
    if (rawStatus.includes('occupied')) return 'occupied';
    if (rawStatus.includes('reserved')) return 'unavailable';
    return 'available';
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
      <div className="admin-res-header">
          <div className="admin-res-title-section">
          <h1>Quản lý đặt bàn</h1>
          <p className="admin-res-subtitle">Theo dõi, chỉnh sửa và xử lý yêu cầu đặt bàn của khách hàng.</p>
          <p className="admin-res-auto-refresh">Dữ liệu tự động cập nhật khi có thay đổi.</p>
        </div>
      </div>

      {error && <div className="admin-res-alert admin-res-alert-error">{error}</div>}

      <div className="admin-res-stats admin-res-stats-compact">
        <div className="admin-res-stat"><span>Tổng đặt bàn</span><strong>{reservationStats.total}</strong></div>
        <div className="admin-res-stat"><span>Sắp tới</span><strong>{activeReservations.length}</strong></div>
        <div className="admin-res-stat"><span>Đang phục vụ</span><strong>{reservationStats.confirmed}</strong></div>
        <div className="admin-res-stat muted"><span>Tổng bàn</span><strong>{tables.length}</strong></div>
      </div>

      {loading ? (
        <div className="admin-res-loading">
          <div className="admin-res-spinner"></div>
          <p>Đang tải dữ liệu...</p>
        </div>
      ) : (
        <section className="admin-res-map-layout">
          <div className="admin-res-map-panel">
            <div className="admin-res-hall-tabs">
              {HALL_TABS.map(({ key, label }) => (
                <button key={key} className={activeHall === key ? 'active' : ''} onClick={() => setActiveHall(key)}>
                  {label}
                </button>
              ))}
            </div>

            <div className="admin-res-floor">
              <div className="admin-res-wall top" />
              <div className="admin-res-wall bottom" />

              {activeHall === 'main' ? (
                /* ── Main Hall — MAIN_HALL_ROWS matrix ── */
                <div className="mhall-wrapper">
                  {MAIN_HALL_ROWS.map((row, ri) => (
                    <div key={ri} className={ri === 2 ? 'mhall-row mhall-row-short' : 'mhall-row'}>
                      {row.map((name, ci) => {
                        if (!name) return <div key={ci} className="rmap-empty" />;
                        const table = tableByName[name];
                        if (!table) return <div key={ci} className="rmap-empty" />;
                        const visualStatus = getTableVisualStatus(table);
                        const tableReservation = getReservationForTable(table);
                        const isSelected = selectedTableId === table.tableId || selectedReservationTableIds.has(table.tableId);
                        return (
                          <AdminFloorSeat
                            key={ci}
                            table={table}
                            visualStatus={visualStatus}
                            isSelected={isSelected}
                            onClick={() => {
                              setSelectedTableId(table.tableId);
                              if (tableReservation) setSelectedReservationId(tableReservation.reservationId);
                              setTableDetailModal({ open: true, table, reservation: tableReservation ?? null });
                            }}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              ) : (
                /* ── VIP Hall — rmap layout ── */
                <div className="rmap-wrapper">
                  <div className="rmap-left">
                    <p className="rmap-section-label">VIP Room</p>
                    {VIP_LEFT_COL.map(name => {
                      const table = tableByName[name];
                      if (!table) return null;
                      const visualStatus = getTableVisualStatus(table);
                      const tableReservation = getReservationForTable(table);
                      const isSelected = selectedTableId === table.tableId || selectedReservationTableIds.has(table.tableId);
                      return (
                        <div
                          key={name}
                          className={`rmap-left-cell${isSelected ? ' rmap-left-cell-selected' : ''}`}
                          onClick={() => {
                            setSelectedTableId(table.tableId);
                            if (tableReservation) setSelectedReservationId(tableReservation.reservationId);
                            setTableDetailModal({ open: true, table, reservation: tableReservation ?? null });
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <AdminFloorSeat table={table} visualStatus={visualStatus} isSelected={isSelected} />
                        </div>
                      );
                    })}
                  </div>
                  <div className="rmap-right">
                    {VIP_RIGHT_ROWS.map((row, ri) => (
                      <div key={ri} className="rmap-row">
                        {row.map((name, ci) => {
                          if (!name) return <div key={ci} className="rmap-empty" />;
                          const table = tableByName[name];
                          if (!table) return <div key={ci} className="rmap-empty" />;
                          const visualStatus = getTableVisualStatus(table);
                          const tableReservation = getReservationForTable(table);
                          const isSelected = selectedTableId === table.tableId || selectedReservationTableIds.has(table.tableId);
                          const handleClick = () => {
                            setSelectedTableId(table.tableId);
                            if (tableReservation) setSelectedReservationId(tableReservation.reservationId);
                            setTableDetailModal({ open: true, table, reservation: tableReservation ?? null });
                          };
                          return VIP_SMALL_SET.has(name) ? (
                            <div
                              key={ci}
                              className={`rmap-bordered-cell${isSelected ? ' rmap-bordered-cell-selected' : ''}`}
                              onClick={handleClick}
                              style={{ cursor: 'pointer' }}
                            >
                              <AdminFloorSeat table={table} visualStatus={visualStatus} isSelected={isSelected} />
                            </div>
                          ) : (
                            <AdminFloorSeat
                              key={ci}
                              table={table}
                              visualStatus={visualStatus}
                              isSelected={isSelected}
                              onClick={handleClick}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="admin-res-legend">
                <span><i className="available" /> Trống</span>
                <span><i className="reserved" /> Đã đặt</span>
                <span><i className="occupied" /> Đang dùng</span>
                <span><i className="unavailable" /> Không khả dụng</span>
                <span><i className="selected" /> Đang chọn</span>
              </div>
            </div>
          </div>

          <aside className="admin-res-side-panel">
            <h2>Đặt bàn sắp tới</h2>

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
                <p className="admin-res-empty">Không có reservation nào sắp tới.</p>
              ) : (
                (searchTerm ? searchedReservations : activeReservations).slice(0, 6).map(res => {
                  const tableNames = getReservationTableNames(res).join(', ') || 'Chưa gán bàn';
                  const isActive = selectedReservation?.reservationId === res.reservationId;
                  return (
                    <button
                      key={res.reservationId}
                      className={`admin-res-booking-card2${isActive ? ' active' : ''}`}
                      onClick={() => {
                        setSelectedReservationId(res.reservationId);
                        setSelectedTableId(getReservationTables(res)[0]?.tableId || '');
                      }}
                    >
                      <div className="admin-res-bcard-top">
                        <span className="admin-res-bcard-id">#{String(res.reservationId).slice(0, 8)}</span>
                        <StatusBadge status={res.reservationStatus} />
                      </div>
                      <div className="admin-res-bcard-mid">
                        <span className="admin-res-bcard-name">{res.user?.displayName || 'Khách'}</span>
                        <span className="admin-res-bcard-table">🪑 {tableNames}</span>
                      </div>
                      <div className="admin-res-bcard-bot">
                        <span>📅 {formatDateOnly(res.startTime)}</span>
                        <span>🕐 {formatTimeOnly(res.startTime)} – {formatTimeOnly(res.endTime)}</span>
                        <span>👥 {res.numberOfGuests} người</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {selectedReservation && (activeReservations.length > 0 || searchTerm) && (
              <div className="admin-res-detail-card">
                <div className="admin-res-detail-top">
                  <span className="admin-res-table-icon"><ReservationMiniIcon name="table" /></span>
                  <div>
                    <p>Bàn</p>
                    <strong>{getReservationTableNames(selectedReservation).join(', ') || 'Chưa gán bàn'}</strong>
                  </div>
                </div>
                <div className="admin-res-detail-field">
                  <ReservationMiniIcon name="calendar" />
                  <div><span>Ngày và giờ</span><strong>{formatDateTime(selectedReservation.startTime)}</strong></div>
                </div>
                <div className="admin-res-detail-field">
                  <ReservationMiniIcon name="clock" />
                  <div><span>Thời lượng</span><strong>{formatDuration(selectedReservation.startTime, selectedReservation.endTime)}</strong></div>
                </div>
                <div className="admin-res-detail-field">
                  <ReservationMiniIcon name="users" />
                  <div><span>Số khách</span><strong>{selectedReservation.numberOfGuests} người</strong></div>
                </div>
                <div className="admin-res-detail-field">
                  <ReservationMiniIcon name="user" />
                  <div><span>Khách hàng</span><strong>{selectedReservation.user?.displayName || 'Chưa có tên'}</strong></div>
                </div>
                <div className="admin-res-detail-field">
                  <ReservationMiniIcon name="phone" />
                  <div><span>Số điện thoại</span><strong>{selectedReservation.user?.phone || 'Chưa có SĐT'}</strong></div>
                </div>
                <StatusBadge status={selectedReservation.reservationStatus} />
                <div className="admin-res-detail-actions">
                  <button className="admin-res-btn admin-res-btn-secondary" onClick={() => setDetailModal({ open: true, reservation: selectedReservation })}>Xem chi tiết</button>
                  {!TERMINAL_STATUSES.has(selectedReservation.reservationStatus) && (
                    <button className="admin-res-btn admin-res-btn-primary" onClick={() => setStatusModal({ open: true, reservation: selectedReservation })}>Đổi trạng thái</button>
                  )}
                </div>
              </div>
            )}
          </aside>
        </section>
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
    </div>
  );
}
