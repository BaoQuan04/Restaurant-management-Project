import React, { useState, useEffect } from 'react';
import './ReservationPage.css';
import TableBookingModal from '../components/TableBookingModal';
import FloorPlanBg from '../components/FloorPlanBg';
import api from '../services/apiService';

/* ── time helpers ── */
const HOUR_START = 8;
const HOUR_END   = 22;
const TIME_SLOTS = Array.from({ length: (HOUR_END - HOUR_START) * 2 }, (_, i) => {
  const h = Math.floor(i / 2) + HOUR_START;
  const m = i % 2 === 0 ? '00' : '30';
  return `${String(h).padStart(2, '0')}:${m}`;
});

function parseTime(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return h + m / 60;
}

function parseLocalDateTimeToHHmm(dt) {
  const match = (typeof dt === 'string' ? dt : '').match(/T(\d{2}:\d{2})/);
  return match ? match[1] : null;
}

function localDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function todayStr()   { return localDateStr(new Date()); }
function maxDateStr() { const d = new Date(); d.setDate(d.getDate() + 7); return localDateStr(d); }

function formatTime12(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'CH' : 'SA'}`;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatTime(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function getDefaultFilterTime() {
  const now = new Date();
  const nowDecimal = now.getHours() + now.getMinutes() / 60;
  return TIME_SLOTS.find(t => parseTime(t) > nowDecimal) ?? TIME_SLOTS[0];
}

/* ── floor layout ── */
const VIP_LEFT_COL  = ['V-01', 'V-02', 'V-03', 'V-04'];
const VIP_SMALL_SET = new Set(['V-05', 'V-06']);
const ALL_ROWS = [
  ['N-01', null,  'N-02', null,  'N-03', null,  'N-04'],
  [null,   'N-05', null,  'N-06', null,  'N-07', null  ],
  ['N-08', null,  'N-09', null,  'S-01', null,  'S-02'],
  [null,   'S-03', null,  'S-04', null,  'S-05', null  ],
  [null,   null,  'V-05', 'V-06', null,  null,  null  ],
];

const LEGEND = [
  { label: 'Còn trống',  color: '#2E7D32' },
  { label: 'Special',    color: '#43A047' },
  { label: 'VIP',        color: '#FFC107' },
  { label: 'Đang dùng',  color: '#ef4444' },
  { label: 'Đã đặt',    color: '#64748b' },
  { label: 'Đã chọn',   color: '#F59E0B' },
];

const PANEL_STATUS_CFG = {
  PENDING:   { label: 'Chờ xác nhận', color: '#e07a1c', bg: '#fff3e0' },
  CONFIRMED: { label: 'Đã xác nhận',  color: '#0077cc', bg: '#e3f0fb' },
  ARRIVED:   { label: 'Đã đến',       color: '#7c3aed', bg: '#f3e8ff' },
  COMPLETED: { label: 'Hoàn thành',   color: '#3a8b46', bg: '#e8f5e9' },
  CANCELLED: { label: 'Đã hủy',       color: '#9ca3af', bg: '#f3f4f6' },
  NO_SHOW:   { label: 'Không đến',    color: '#dc2626', bg: '#fee2e2' },
};

/* ── map backend DTO → UI object ── */
function mapTable(t) {
  const statusMap = { AVAILABLE: 'available', OCCUPIED: 'occupied', RESERVED: 'reserved' };
  return {
    tableId:       t.tableId,
    id:            t.tableName,
    name:          t.tableName,
    seats:         t.maxSlot ?? 2,
    status:        statusMap[t.tableStatus] ?? 'unavailable',
    style:         t.tableType?.tableStyle ?? 'STANDARD',
    type:          t.tableType?.tableStyle === 'VIP'     ? 'VIP Room'
                 : t.tableType?.tableStyle === 'SPECIAL' ? 'Special Room'
                 :                                         'Normal Room',
    additionalFee: t.tableType?.additionalFee ?? 0,
  };
}

/* ── TableSeat ── */
function TableSeat({ table, isMultiSelected, isDimmed, onClick }) {
  let typeClass;
  if      (table.status === 'occupied')     typeClass = 'rmap-seat-occupied';
  else if (table.status === 'reserved')     typeClass = 'rmap-seat-reserved';
  else if (table.status === 'unavailable')  typeClass = 'rmap-seat-occupied';
  else if (table.style  === 'VIP')          typeClass = 'rmap-seat-vip';
  else if (table.style  === 'SPECIAL')      typeClass = 'rmap-seat-special';
  else                                      typeClass = 'rmap-seat-normal';

  const statusLabel =
    table.status === 'occupied'    ? 'Đang dùng'    :
    table.status === 'reserved'    ? 'Đã đặt'       :
    table.status === 'unavailable' ? 'Không có sẵn' :
    isMultiSelected                ? 'Đã chọn'      : 'Còn trống';

  return (
    <div
      className={[
        'rmap-seat', typeClass,
        isMultiSelected ? 'rmap-seat-selected' : '',
        isDimmed        ? 'rmap-seat-dimmed'   : '',
        onClick         ? 'rmap-seat-clickable': '',
      ].filter(Boolean).join(' ')}
      onClick={onClick}
      title={`${table.name} — ${table.type} (${table.seats} chỗ) · ${statusLabel}`}
    >
      <div className="rmap-seat-box">{table.name}</div>
      <span className="rmap-seat-label">{statusLabel}</span>
    </div>
  );
}

/* ── User reservation card (sidebar) ── */
function UserReservationCard({ reservation, onCancelled }) {
  const [cancelling, setCancelling] = useState(false);
  const status = reservation.reservationStatus;
  const cfg = PANEL_STATUS_CFG[status] || PANEL_STATUS_CFG.PENDING;
  const tables = (reservation.reservationTables || [])
    .map(rt => rt.table?.tableName).filter(Boolean).join(', ');

  const handleCancel = async () => {
    if (!window.confirm('Bạn có chắc muốn hủy đặt bàn này không?')) return;
    setCancelling(true);
    try {
      await api.reservations.cancel(reservation.reservationId);
      onCancelled(reservation.reservationId);
    } catch (err) {
      alert(err.message || 'Hủy đặt bàn thất bại.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="res-rsv-card">
      <div className="res-rsv-card-top">
        <span className="res-rsv-table">{tables || 'Chưa rõ bàn'}</span>
        <span className="res-rsv-badge" style={{ color: cfg.color, background: cfg.bg }}>
          {cfg.label}
        </span>
      </div>
      <div className="res-rsv-info">
        <span>📅 {formatDate(reservation.startTime)}</span>
        <span>⏰ {formatTime(reservation.startTime)} – {formatTime(reservation.endTime)}</span>
        <span>👥 {reservation.numberOfGuests} người</span>
      </div>
      {reservation.note && (
        <p className="res-rsv-note">
          {reservation.note.replace(/^Name:\s*/i, '').split('|')[0].trim()}
        </p>
      )}
      {(status === 'PENDING' || status === 'CONFIRMED') && (
        <button className="res-rsv-cancel-btn" onClick={handleCancel} disabled={cancelling}>
          {cancelling ? 'Đang hủy...' : 'Hủy đặt bàn'}
        </button>
      )}
      {status === 'ARRIVED' && (
        <p className="res-rsv-arrived-note">Khách đã đến — không thể hủy</p>
      )}
    </div>
  );
}

/* ── User reservation panel ── */
function UserReservationPanel({ currentUser, reservations, loading, onCancelled }) {
  if (!currentUser) {
    return (
      <div className="res-user-panel">
        <h2 className="res-panel-title">Lịch đặt bàn của bạn</h2>
        <div className="res-panel-empty">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5">
            <rect x="3" y="4" width="18" height="18" rx="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          <p>Đăng nhập để xem lịch đặt bàn của bạn.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="res-user-panel">
      <div className="res-panel-head">
        <h2 className="res-panel-title">Lịch đặt bàn của bạn</h2>

      </div>

      {loading ? (
        <div className="res-panel-loading">
          <div className="res-panel-spinner" />
        </div>
      ) : reservations.length === 0 ? (
        <div className="res-panel-empty">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5">
            <rect x="3" y="4" width="18" height="18" rx="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          <p>Chưa có đặt bàn nào sắp tới.</p>
          <p className="res-panel-hint">Chọn bàn trên sơ đồ để đặt chỗ!</p>
        </div>
      ) : (
        <div className="res-rsv-list">
          {reservations.map(r => (
            <UserReservationCard
              key={r.reservationId}
              reservation={r}
              onCancelled={onCancelled}
            />
          ))}
        </div>
      )}

      <a className="res-panel-profile-link" href="/profile">
        Xem tất cả →
      </a>
    </div>
  );
}

/* ── Page ── */
export default function ReservationPage({ currentUser }) {
  const [tableMap, setTableMap]             = useState({});
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState(null);
  const [selectedTables, setSelectedTables] = useState([]);
  const [modalOpen, setModalOpen]           = useState(false);

  /* filter — applied (dùng để fetch + tính availability trên sơ đồ) */
  const [filterDate, setFilterDate]               = useState(todayStr);
  const [filterTime, setFilterTime]               = useState(getDefaultFilterTime);
  const [filterStyle, setFilterStyle]             = useState(null);
  const [tableReservations, setTableReservations] = useState({});
  const [reservationLoading, setReservationLoading] = useState(false);

  /* filter — pending (giá trị đang chọn trong input, chưa áp dụng) */
  const [pendingDate,  setPendingDate]  = useState(todayStr);
  const [pendingTime,  setPendingTime]  = useState(getDefaultFilterTime);
  const [pendingStyle, setPendingStyle] = useState(null);

  /* type-constraint toast */
  const [typeError, setTypeError] = useState(false);

  /* user's own reservation panel */
  const [userReservations, setUserReservations] = useState([]);
  const [panelLoading, setPanelLoading]         = useState(false);

  /* sidebar tab */
  const [sidebarTab, setSidebarTab] = useState('search');

  /* ── load real-time table status ── */
  const loadTables = () => {
    setLoading(true);
    api.tables.getAll()
      .then(data => {
        const m = {};
        (Array.isArray(data) ? data : []).forEach(t => { const ui = mapTable(t); m[ui.name] = ui; });
        setTableMap(m);
        setError(null);
      })
      .catch(err => setError(err.message || 'Không thể tải danh sách bàn'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadTables(); }, []);

  /* ── load user's reservations ── */
  const loadUserReservations = () => {
    if (!currentUser) return;
    setPanelLoading(true);
    api.reservations.getMyReservations(0, 200, 'desc')
      .then(data => {
        // BE trả về Page<ReservationDto> — cần extract .content
        const list = Array.isArray(data) ? data : (Array.isArray(data?.content) ? data.content : []);
        const now = new Date();
        const sorted = [...list].sort((a, b) => {
          const aDate = new Date(a.startTime || a.reservedDate);
          const bDate = new Date(b.startTime || b.reservedDate);
          const aFuture = aDate >= now;
          const bFuture = bDate >= now;
          if (aFuture && !bFuture) return -1;
          if (!aFuture && bFuture) return 1;
          if (aFuture && bFuture) return aDate - bDate;
          return bDate - aDate;
        });
        setUserReservations(sorted.slice(0, 5));
      })
      .catch(() => {})
      .finally(() => setPanelLoading(false));
  };

  useEffect(() => { loadUserReservations(); }, [currentUser]);

  /* ── fetch reservations for all tables when filterDate or tableMap changes ── */
  const tableNamesKey = Object.keys(tableMap).sort().join(',');
  useEffect(() => {
    if (!tableNamesKey) return;
    const names = tableNamesKey.split(',');
    setReservationLoading(true);
    setTableReservations({});
    Promise.all(
      names.map(name =>
        api.reservations.getByTableAndDate(name, filterDate).catch(() => [])
      )
    ).then(results => {
      const map = {};
      names.forEach((name, i) => { map[name] = Array.isArray(results[i]) ? results[i] : []; });
      setTableReservations(map);
    }).finally(() => setReservationLoading(false));
  }, [filterDate, tableNamesKey]);

  /* ── compute effective table availability ── */
  const getEffectiveStatus = (name) => {
    const table = tableMap[name];
    if (!table) return 'unavailable';
    if (filterDate === todayStr() && table.status === 'occupied') return 'occupied';
    const rsvs     = tableReservations[name] ?? [];
    const selStart = parseTime(filterTime);
    const selEnd   = selStart + 2;
    const isBooked = rsvs
      .filter(r => ['PENDING', 'CONFIRMED', 'ARRIVED'].includes(r.reservationStatus))
      .some(r => {
        const s = parseLocalDateTimeToHHmm(r.startTime);
        const e = parseLocalDateTimeToHHmm(r.endTime);
        if (!s || !e) return false;
        return selStart < parseTime(e) && selEnd > parseTime(s);
      });
    return isBooked ? 'reserved' : 'available';
  };

  const getTable = (name) => {
    const base = tableMap[name] ?? {
      tableId: name, id: name, name, seats: '?', status: 'unavailable',
      style: 'STANDARD', type: 'Normal Room', additionalFee: 0,
    };
    if (loading || reservationLoading) return base;
    return { ...base, status: getEffectiveStatus(name) };
  };

  /* ── selection: enforce same-type constraint ── */
  const selectedStyle = selectedTables.length > 0 ? selectedTables[0].style : null;

  const handleSelect = (t) => {
    if (!currentUser) return;
    const effective = getTable(t.name);
    if (effective.status !== 'available') return;
    if (selectedStyle && t.style !== selectedStyle) {
      setTypeError(true);
      setTimeout(() => setTypeError(false), 2800);
      return;
    }
    setTypeError(false);
    setSelectedTables(prev => {
      const exists = prev.some(s => s.tableId === t.tableId);
      return exists ? prev.filter(s => s.tableId !== t.tableId) : [...prev, t];
    });
  };

  const handleClearSelection = () => { setSelectedTables([]); setTypeError(false); };

  /* Áp dụng bộ lọc từ pending → applied, trigger fetch mới */
  const handleSearch = () => {
    setFilterDate(pendingDate);
    setFilterTime(pendingTime);
    setFilterStyle(pendingStyle);
    setSelectedTables([]);
    setTypeError(false);
  };

  /* Đặt lại tất cả về mặc định: hôm nay, giờ tiếp theo, loại bàn = tất cả */
  const handleReset = () => {
    const d = todayStr();
    const t = getDefaultFilterTime();
    setPendingDate(d);  setPendingTime(t);  setPendingStyle(null);
    setFilterDate(d);   setFilterTime(t);   setFilterStyle(null);
    setSelectedTables([]);
    setTypeError(false);
  };
  const handleOpenModal  = () => { if (selectedTables.length > 0) setModalOpen(true); };
  const handleModalClose = () => setModalOpen(false);
  const handleModalConfirm = () => {
    loadTables();
    loadUserReservations();
    setSelectedTables([]);
  };

  const handleCancelReservation = (reservationId) => {
    setUserReservations(prev => prev.map(r =>
      r.reservationId === reservationId ? { ...r, reservationStatus: 'CANCELLED' } : r
    ));
    loadTables(); // refresh table status after cancel
  };

  /* ── seat render helpers ── */
  const renderSeat = (name, key) => {
    const t = getTable(name);
    // Ẩn bàn không khớp loại đang lọc (kể cả bàn đang dùng)
    if (filterStyle && t.style !== filterStyle) return <div key={key} className="rmap-empty" />;
    const isSelected  = selectedTables.some(s => s.tableId === t.tableId);
    const isClickable = !!currentUser && t.status === 'available';
    const isDimmed    = isClickable && !!selectedStyle && t.style !== selectedStyle;
    return (
      <TableSeat
        key={key} table={t}
        isMultiSelected={isSelected} isDimmed={isDimmed}
        onClick={isClickable ? () => handleSelect(t) : undefined}
      />
    );
  };

  const renderBorderedSeat = (name, key) => {
    const t = getTable(name);
    // Ẩn bàn không khớp loại đang lọc
    if (filterStyle && t.style !== filterStyle) return <div key={key} className="rmap-empty" />;
    const isSelected  = selectedTables.some(s => s.tableId === t.tableId);
    const isClickable = !!currentUser && t.status === 'available';
    const isDimmed    = isClickable && !!selectedStyle && t.style !== selectedStyle;
    return (
      <div
        key={key}
        className={[
          'rmap-bordered-cell',
          isSelected  ? 'rmap-bordered-cell-selected' : '',
          isClickable ? 'rmap-cell-clickable'         : '',
          isDimmed    ? 'rmap-bordered-cell-dimmed'   : '',
        ].filter(Boolean).join(' ')}
        onClick={isClickable ? () => handleSelect(t) : undefined}
        style={{ cursor: isClickable ? 'pointer' : 'default' }}
      >
        <TableSeat table={t} isMultiSelected={isSelected} isDimmed={isDimmed} />
      </div>
    );
  };

  return (
    <div className="res-page">
      <div className="res-header">
        <div className="res-header-inner">
          <h1 className="res-title">Đặt Bàn</h1>
          <p className="res-subtitle">Chọn ngày và giờ muốn đặt, sau đó click vào bàn trống để đặt chỗ</p>
        </div>
      </div>

      {/* 2-column layout: floor map + user reservation panel */}
      <div className="res-body">
        {/* Left: floor map */}
        <div className="res-floor">
          <div className="floor-map">
            <FloorPlanBg />
            {loading ? (
              <div className="floor-loading" style={{ position: 'relative', zIndex: 1 }}>
                <div className="floor-spinner" />
                <p>Đang tải sơ đồ bàn...</p>
              </div>
            ) : error ? (
              <div className="floor-loading" style={{ position: 'relative', zIndex: 1 }}>
                <p className="floor-error">{error}</p>
                <p style={{ fontSize: 12, color: '#9ca3af' }}>Vui lòng đăng nhập để xem sơ đồ bàn.</p>
              </div>
            ) : (
              <div className="combined-wrapper" style={{ position: 'relative', zIndex: 1 }}>
                {/* VIP column — left */}
                <div className="rmap-left">
                  {VIP_LEFT_COL.map(name => {
                    const t = getTable(name);
                    // Ẩn bàn VIP cột trái nếu không khớp loại lọc
                    if (filterStyle && t.style !== filterStyle)
                      return <div key={name} className="rmap-left-cell-placeholder" />;
                    const isSelected  = selectedTables.some(s => s.tableId === t.tableId);
                    const isClickable = !!currentUser && t.status === 'available';
                    const isDimmed    = isClickable && !!selectedStyle && t.style !== selectedStyle;
                    return (
                      <div
                        key={name}
                        className={[
                          'rmap-left-cell',
                          isSelected  ? 'rmap-left-cell-selected'   : '',
                          isClickable ? 'rmap-cell-clickable'       : '',
                          isDimmed    ? 'rmap-bordered-cell-dimmed' : '',
                        ].filter(Boolean).join(' ')}
                        onClick={isClickable ? () => handleSelect(t) : undefined}
                        style={{ cursor: isClickable ? 'pointer' : 'default' }}
                      >
                        <TableSeat table={t} isMultiSelected={isSelected} isDimmed={isDimmed} />
                      </div>
                    );
                  })}
                </div>

                {/* Main area */}
                <div className="combined-main">
                  {ALL_ROWS.map((row, ri) => (
                    <div key={ri} className="mhall-row">
                      {row.map((name, ci) => {
                        if (!name) return <div key={ci} className="rmap-empty" />;
                        return VIP_SMALL_SET.has(name)
                          ? renderBorderedSeat(name, ci)
                          : renderSeat(name, ci);
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
          {!currentUser && (
            <div style={{
              margin: '12px 0 0',
              padding: '10px 16px',
              borderRadius: '10px',
              background: '#fffbeb',
              border: '1px solid #fbbf24',
              color: '#92400e',
              fontSize: '14px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              🔒 Đăng nhập để chọn và đặt bàn
            </div>
          )}
          <div className="floor-legend">
            {LEGEND.map(l => (
              <div key={l.label} className="legend-item">
                <span className="legend-dot" style={{ background: l.color }} />
                <span>{l.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: unified tabbed panel */}
        <aside className="res-sidebar">
          <div className="res-side-panel">
            {/* Tab header */}
            <div className="res-side-tabs">
              <button
                className={`res-side-tab${sidebarTab === 'search' ? ' res-side-tab-active' : ''}`}
                onClick={() => setSidebarTab('search')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                Tìm kiếm
              </button>
              <button
                className={`res-side-tab${sidebarTab === 'history' ? ' res-side-tab-active' : ''}`}
                onClick={() => setSidebarTab('history')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="3" y="4" width="18" height="18" rx="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                Lịch đặt bàn
              </button>
            </div>

            {/* Tab: Tìm kiếm — dùng pendingDate/Time/Style cho input, chỉ apply khi bấm Tìm kiếm */}
            {sidebarTab === 'search' && (
              <div className="res-side-content">
                <p className="res-side-content-label">Ngày</p>
                <input
                  type="date"
                  className="res-filter-input-v2"
                  value={pendingDate}
                  min={todayStr()}
                  max={maxDateStr()}
                  onChange={e => setPendingDate(e.target.value)}
                />
                <p className="res-side-content-label" style={{ marginTop: 10 }}>Giờ bắt đầu</p>
                <select
                  className="res-filter-input-v2"
                  value={pendingTime}
                  onChange={e => setPendingTime(e.target.value)}
                >
                  {TIME_SLOTS.map(t => (
                    <option key={t} value={t}>{formatTime12(t)}</option>
                  ))}
                </select>
                <p className="res-side-content-label" style={{ marginTop: 10 }}>Loại bàn</p>
                <div className="res-style-filter">
                  {[
                    { value: null,       label: 'Tất cả',  color: '#6b7280', bg: '#f3f4f6' },
                    { value: 'STANDARD', label: 'Thường',  color: '#fff',    bg: '#2E7D32' },
                    { value: 'SPECIAL',  label: 'Special', color: '#fff',    bg: '#43A047' },
                    { value: 'VIP',      label: 'VIP',     color: '#222',    bg: '#FFC107' },
                  ].map(opt => (
                    <button
                      key={String(opt.value)}
                      className={`res-style-btn${pendingStyle === opt.value ? ' res-style-btn-active' : ''}`}
                      style={pendingStyle === opt.value ? { background: opt.bg, color: opt.color, borderColor: opt.bg } : {}}
                      onClick={() => setPendingStyle(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="res-filter-card-hint">Tối đa 7 ngày tới • Mỗi lượt đặt 2 tiếng</p>
                {/* Nút hành động */}
                <div className="res-filter-actions">
                  <button className="res-filter-btn-reset" onClick={handleReset}>↺ Reset</button>
                  <button className="res-filter-btn-search" onClick={handleSearch}>
                    {reservationLoading ? <span className="res-filter-spinner" /> : null}
                    Tìm kiếm
                  </button>
                </div>
              </div>
            )}

            {/* Tab: Lịch đặt bàn */}
            {sidebarTab === 'history' && (
              <div className="res-side-history">
                {!currentUser ? (
                  <div className="res-panel-empty">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5">
                      <rect x="3" y="4" width="18" height="18" rx="2"/>
                      <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
                      <line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                    <p>Đăng nhập để xem lịch đặt bàn.</p>
                  </div>
                ) : panelLoading ? (
                  <div className="res-panel-loading"><div className="res-panel-spinner" /></div>
                ) : userReservations.length === 0 ? (
                  <div className="res-panel-empty">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5">
                      <rect x="3" y="4" width="18" height="18" rx="2"/>
                      <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
                      <line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                    <p>Chưa có đặt bàn nào sắp tới.</p>
                    <p className="res-panel-hint">Chọn bàn trên sơ đồ để đặt chỗ!</p>
                  </div>
                ) : (
                  <div className="res-rsv-list">
                    {userReservations.map(r => (
                      <UserReservationCard
                        key={r.reservationId}
                        reservation={r}
                        onCancelled={handleCancelReservation}
                      />
                    ))}
                  </div>
                )}
                <a className="res-panel-profile-link" href="/profile">Xem tất cả →</a>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Type-constraint toast */}
      {typeError && (
        <div className="rmap-type-toast">
          ⚠ Chỉ được chọn bàn cùng loại ({
            selectedStyle === 'VIP' ? 'VIP (V)' :
            selectedStyle === 'SPECIAL' ? 'Special (S)' : 'Thường (N)'
          })
        </div>
      )}

      {/* Floating selection bar */}
      {selectedTables.length > 0 && (
        <div className="rmap-select-bar">
          <span className="rmap-select-bar-text">
            Đã chọn <strong>{selectedTables.length}</strong> bàn
            &nbsp;({selectedTables.map(t => t.name).join(', ')})
          </span>
          <button className="rmap-select-bar-clear" onClick={handleClearSelection}>
            ✕ Bỏ chọn
          </button>
          <button className="rmap-select-bar-confirm" onClick={handleOpenModal}>
            Đặt bàn →
          </button>
        </div>
      )}

      {modalOpen && (
        <TableBookingModal
          tables={selectedTables}
          currentUser={currentUser}
          onClose={handleModalClose}
          onConfirm={handleModalConfirm}
          initialDate={filterDate}
          initialTime={filterTime}
        />
      )}
    </div>
  );
}
