import React, { useState, useRef, useEffect, useMemo } from 'react';
import './TableBookingModal.css';
import api from '../services/apiService';

/* ─── Timeline constants ─── */
const HOUR_START = 10;
const HOUR_END = 22;
const HOURS = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i);
const PX_PER_HOUR = 64;

/* ─── Booking form constants ─── */
const TIME_SLOTS = [
  '10:00','10:30','11:00','11:30','12:00','12:30',
  '13:00','13:30','14:00','14:30','15:00','15:30',
  '16:00','16:30','17:00','17:30','18:00','18:30',
  '19:00','19:30','20:00','20:30','21:00','21:30',
];

const DURATION_OPTIONS = [
  { label: '01:00 h', value: '01:00' },
  { label: '01:30 h', value: '01:30' },
  { label: '02:00 h', value: '02:00' },
  { label: '02:30 h', value: '02:30' },
  { label: '03:00 h', value: '03:00' },
];

/* ─── Status configs ─── */
const TERMINAL_STATUSES = new Set(['COMPLETED', 'CANCELLED', 'NO_SHOW', 'EXPIRED']);
const ACTIVE_STATUSES   = new Set(['PENDING', 'CONFIRMED', 'ARRIVED']);

const STATUS_CONFIG = {
  PENDING:   { label: 'Chờ xác nhận', color: '#e07a1c', bg: '#fff3e0' },
  CONFIRMED: { label: 'Đã xác nhận',  color: '#0077cc', bg: '#e3f0fb' },
  ARRIVED:   { label: 'Đã tới',        color: '#7c3aed', bg: '#f3e8ff' },
  COMPLETED: { label: 'Hoàn thành',   color: '#3a8b46', bg: '#e8f5e9' },
  CANCELLED: { label: 'Đã hủy',       color: '#9ca3af', bg: '#f3f4f6' },
  NO_SHOW:   { label: 'Không đến',    color: '#dc2626', bg: '#fee2e2' },
  EXPIRED:   { label: 'Hết hạn',      color: '#b45309', bg: '#fef3c7' },
};

/* ─── Helpers ─── */
function localDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function todayStr() {
  return localDateStr(new Date());
}

function formatDateVN(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
}

function hourToPx(h) { return (h - HOUR_START) * PX_PER_HOUR; }

function getNowPx() {
  const now = new Date();
  const h = now.getHours() + now.getMinutes() / 60;
  if (h < HOUR_START || h >= HOUR_END) return null;
  return hourToPx(h);
}

function dateOf(dateStr) {
  if (!dateStr) return '';
  return localDateStr(new Date(dateStr));
}

function hourOf(dateStr) {
  if (!dateStr) return 0;
  const d = new Date(dateStr);
  return d.getHours() + d.getMinutes() / 60;
}

function hhmm(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function parseTime(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return h + m / 60;
}

function parseDuration(durStr) {
  const [h, m] = durStr.split(':').map(Number);
  return h + m / 60;
}

function addHours(timeStr, durStr) {
  const end = parseTime(timeStr) + parseDuration(durStr);
  const h = Math.floor(end);
  const m = Math.round((end - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatTime12(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

function getReservationTables(res) {
  return res?.reservationTables?.map(rt => rt.table).filter(Boolean) || [];
}

/* ─── Component ─── */
export default function AdminTableDetailModal({
  table, allReservations, onClose,
  onChangeStatus, onReservationCreated,
}) {
  const [date, setDate] = useState(todayStr());
  const [nowPx, setNowPx] = useState(getNowPx);
  const [rightTab, setRightTab] = useState('reservation');
  const timelineRef = useRef(null);

  /* booking form state */
  const [bookTime, setBookTime]         = useState('19:00');
  const [bookDuration, setBookDuration] = useState('02:00');
  const [bookGuests, setBookGuests]     = useState(table?.maxSlot ?? 2);
  const [bookName, setBookName]         = useState('');
  const [bookPhone, setBookPhone]       = useState('');
  const [bookNote, setBookNote]         = useState('');
  const [bookLoading, setBookLoading]   = useState(false);
  const [bookError, setBookError]       = useState('');
  const [bookSuccess, setBookSuccess]   = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowPx(getNowPx()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!timelineRef.current || !nowPx) return;
    timelineRef.current.scrollTop = Math.max(0, nowPx - 100);
  }, [nowPx]);

  /* sync timeline preview slot when booking tab is active */
  const previewStartH = rightTab === 'booking' ? parseTime(bookTime) : null;
  const previewEndH   = previewStartH !== null ? previewStartH + parseDuration(bookDuration) : null;

  const tableReservations = useMemo(() => {
    if (!table) return [];
    return allReservations.filter(res =>
      getReservationTables(res).some(t => t.tableId === table.tableId || t.tableName === table.tableName)
    );
  }, [allReservations, table]);

  const dayReservations = useMemo(() => {
    return tableReservations
      .filter(res => dateOf(res.startTime || res.reservedDate) === date)
      .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  }, [tableReservations, date]);

  /* Chỉ các reservation đang active — dùng để kiểm tra conflict */
  const activeDayReservations = useMemo(() => {
    return dayReservations.filter(res => ACTIVE_STATUSES.has(res.reservationStatus));
  }, [dayReservations]);

  /* Kiểm tra preview slot có đè lên reservation active nào không */
  const hasConflict = useMemo(() => {
    if (previewStartH === null || previewEndH === null) return false;
    return activeDayReservations.some(res => {
      const s = hourOf(res.startTime);
      const e = hourOf(res.endTime);
      return previewStartH < e && previewEndH > s;
    });
  }, [activeDayReservations, previewStartH, previewEndH]);

  const navigateDate = (delta) => {
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() + delta);
    setDate(localDateStr(d));
  };

  const handleBook = async (e) => {
    e.preventDefault();
    if (!bookName.trim() || !bookPhone.trim()) return;
    setBookLoading(true);
    setBookError('');
    try {
      const endTime = addHours(bookTime, bookDuration);
      const payload = {
        reservedDate: `${date}T${bookTime}:00`,
        startTime: `${date}T${bookTime}:00`,
        endTime: `${date}T${endTime}:00`,
        numberOfGuests: bookGuests,
        note: `[Walk-in] ${bookName} — ${bookPhone}${bookNote ? ' — ' + bookNote : ''}`,
        reservationTables: [{ table: { tableId: table.tableId } }],
      };
      await api.reservations.create(payload);
      setBookSuccess(true);
      onReservationCreated?.();
    } catch (err) {
      setBookError(err.message || 'Đặt bàn thất bại.');
    } finally {
      setBookLoading(false);
    }
  };

  const resetBookForm = () => {
    setBookSuccess(false);
    setBookName('');
    setBookPhone('');
    setBookNote('');
    setBookTime('19:00');
    setBookDuration('02:00');
    setBookGuests(table?.maxSlot ?? 2);
    setBookError('');
  };

  if (!table) return null;

  const isToday = date === todayStr();
  const tableTypeName = table.tableType?.name || table.tableType?.typeName || table.tableType?.tableTypeName || 'Normal Room';
  const endTimePreview = addHours(bookTime, bookDuration);

  return (
    <div className="tbm-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="tbm-modal">

        {/* HEADER */}
        <div className="header-container">
          <div className="tbm-header">
            <div className="tbm-header-info">
              <span className="tbm-header-table-name">Table {table.tableName}</span>
              <span className="tbm-header-date">{formatDateVN(date)}</span>
            </div>
            <div className="tbm-header-center">
              <button className="tbm-nav-btn" onClick={() => navigateDate(-1)}>‹</button>
              <span className="tbm-nav-label" style={{ cursor: 'pointer' }} onClick={() => setDate(todayStr())}>
                Today
              </span>
              <button className="tbm-nav-btn" onClick={() => navigateDate(1)}>›</button>
            </div>
          </div>
          <div className="btn-close-container">
            <button className="tbm-close-btn" onClick={onClose}>✕</button>
          </div>
        </div>

        {/* BODY */}
        <div className="tbm-body">

          {/* LEFT: Timeline */}
          <div className="tbm-left">
            <div className="tbm-timeline-scroll" ref={timelineRef}>
              <div className="tbm-timeline-inner" style={{ height: HOURS.length * PX_PER_HOUR }}>

                {HOURS.map(h => (
                  <div key={h} className="tbm-hour-row" style={{ top: hourToPx(h), height: PX_PER_HOUR }}>
                    <span className="tbm-hour-label">{String(h).padStart(2, '0')}:00</span>
                    <div className="tbm-hour-line" />
                  </div>
                ))}

                {/* Existing reservations — chỉ hiện active */}
                {activeDayReservations.map((res, i) => {
                  const startH = hourOf(res.startTime);
                  const endH   = hourOf(res.endTime);
                  if (!res.endTime || endH <= startH) return null;
                  const top    = hourToPx(Math.max(startH, HOUR_START));
                  const height = (Math.min(endH, HOUR_END) - Math.max(startH, HOUR_START)) * PX_PER_HOUR;
                  if (height <= 0) return null;
                  return (
                    <div key={res.reservationId || i} className="tbm-slot tbm-slot-booked" style={{ top: top + 1, height: height - 2 }}>
                      <span className="tbm-slot-title">{res.user?.displayName || 'Khách'}</span>
                      <span className="tbm-slot-time">{hhmm(res.startTime)} – {hhmm(res.endTime)}</span>
                    </div>
                  );
                })}

                {/* Preview slot for admin booking form */}
                {rightTab === 'booking' && !bookSuccess && previewStartH !== null && previewEndH !== null && (() => {
                  const top    = hourToPx(Math.max(previewStartH, HOUR_START));
                  const height = (Math.min(previewEndH, HOUR_END) - Math.max(previewStartH, HOUR_START)) * PX_PER_HOUR;
                  if (height <= 0) return null;
                  return (
                    <div className="tbm-slot tbm-slot-mine" style={{ top: top + 1, height: height - 2 }}>
                      <span className="tbm-slot-title">{bookName || 'Dự tính đặt'}</span>
                      <span className="tbm-slot-time">{bookTime} – {endTimePreview}</span>
                    </div>
                  );
                })()}

                {isToday && nowPx !== null && (
                  <div className="tbm-now-line" style={{ top: nowPx }}>
                    <span className="tbm-now-dot" />
                    <div className="tbm-now-bar" />
                    <span className="tbm-now-label">Now</span>
                  </div>
                )}

              </div>
            </div>
          </div>

          {/* RIGHT */}
          <div className="tbm-right">
            <h3 className="tbm-summary-title">Booking Summary</h3>

            {/* Table info card */}
            <div className="tbm-summary-table-box">
              <div className="tbm-summary-icon">🍽</div>
              <div>
                <span className="tbm-summary-label-top">SELECTED TABLE</span>
                <div className="tbm-summary-table-id">
                  {table.tableName}
                  <span className="tbm-summary-table-type">({tableTypeName})</span>
                </div>
              </div>
            </div>

            {/* Tab switcher */}
            <div style={{ display: 'flex', background: '#f3f4f6', borderRadius: 8, padding: 3, gap: 2 }}>
              {[
                { key: 'reservation', label: 'Reservation' },
                { key: 'booking',     label: 'Đặt bàn' },
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setRightTab(tab.key)}
                  style={{
                    flex: 1, padding: '6px 0', fontSize: 12, fontWeight: 600,
                    border: 'none', borderRadius: 6, cursor: 'pointer',
                    transition: 'background 0.15s, color 0.15s, box-shadow 0.15s',
                    background: rightTab === tab.key ? '#ffffff' : 'transparent',
                    color:      rightTab === tab.key ? '#111827' : '#6b7280',
                    boxShadow:  rightTab === tab.key ? '0 1px 4px rgba(0,0,0,0.10)' : 'none',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* ── Tab: Reservation ── */}
            {rightTab === 'reservation' && (
              <div>
                <span className="tbm-summary-label-top" style={{ display: 'block', marginBottom: 10 }}>
                  RESERVATIONS — {activeDayReservations.length > 0 ? `${activeDayReservations.length} đặt bàn` : 'Trống'}
                </span>
                {activeDayReservations.length === 0 ? (
                  <p style={{ fontSize: 12, color: '#9ca3af', textAlign: 'center', padding: '24px 0', background: '#f9fafb', borderRadius: 8, margin: 0 }}>
                    Không có đặt bàn vào ngày này
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {activeDayReservations.map(res => {
                      const cfg = STATUS_CONFIG[res.reservationStatus] || STATUS_CONFIG.PENDING;
                      return (
                        <div key={res.reservationId} style={{ border: '1.5px solid #e5e7eb', borderRadius: 10, padding: '10px 12px', background: '#fafafa' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 5 }}>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13, color: '#111827' }}>{res.user?.displayName || 'Khách'}</div>
                              <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>
                                {hhmm(res.startTime)} – {hhmm(res.endTime)} · {res.numberOfGuests} người
                              </div>
                              {res.user?.phone && (
                                <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 1 }}>📞 {res.user.phone}</div>
                              )}
                            </div>
                            <span style={{
                              color: cfg.color, background: cfg.bg,
                              padding: '3px 8px', borderRadius: 5,
                              fontSize: 10, fontWeight: 700, letterSpacing: '0.3px',
                              whiteSpace: 'nowrap', flexShrink: 0, marginLeft: 8,
                            }}>
                              {cfg.label}
                            </span>
                          </div>
                          {!TERMINAL_STATUSES.has(res.reservationStatus) && (
                            <button
                              onClick={() => onChangeStatus?.(res)}
                              style={{
                                fontSize: 11, padding: '5px 12px', borderRadius: 6,
                                border: '1.5px solid #d1d5db', background: 'white',
                                cursor: 'pointer', color: '#374151', fontWeight: 600,
                                width: '100%', transition: 'background 0.15s',
                              }}
                              onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                              onMouseLeave={e => e.currentTarget.style.background = 'white'}
                            >
                              Đổi trạng thái
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── Tab: Đặt bàn ── */}
            {rightTab === 'booking' && (
              bookSuccess ? (
                /* Success state */
                <div className="tbm-success">
                  <div className="tbm-success-icon">✓</div>
                  <h3>Đặt bàn thành công!</h3>
                  <p>
                    Bàn <strong>{table.tableName}</strong> đã được giữ cho <strong>{bookGuests}</strong> người<br />
                    lúc <strong>{bookTime}</strong> ngày <strong>{date}</strong>
                  </p>
                  <p className="tbm-success-note">{bookName} · {bookPhone}</p>
                  <div className="tbm-success-actions">
                    <button className="tbm-btn-primary" onClick={resetBookForm}>Đóng</button>
                  </div>
                </div>
              ) : (
                /* Booking form */
                <form onSubmit={handleBook} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

                  {/* START TIME */}
                  <div className="tbm-summary-field">
                    <div className="tbm-summary-field-body">
                      <span className="tbm-summary-field-label">START TIME</span>
                      <div className="tbm-field-row">
                        <input
                          type="date"
                          className="tbm-input-date"
                          value={date}
                          min={todayStr()}
                          onChange={e => setDate(e.target.value)}
                        />
                        <select
                          className="tbm-input-select"
                          value={bookTime}
                          onChange={e => setBookTime(e.target.value)}
                        >
                          {TIME_SLOTS.map(t => (
                            <option key={t} value={t}>{formatTime12(t)}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* DURATION */}
                  <div className="tbm-summary-field">
                    <div className="tbm-summary-field-body">
                      <span className="tbm-summary-field-label">DURATION</span>
                      <select
                        className="tbm-input-select"
                        value={bookDuration}
                        onChange={e => setBookDuration(e.target.value)}
                      >
                        {DURATION_OPTIONS.map(d => (
                          <option key={d.value} value={d.value}>{d.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* NUMBER OF GUESTS */}
                  <div className="tbm-summary-field">
                    <div className="tbm-summary-field-body">
                      <span className="tbm-summary-field-label">NUMBER OF GUESTS</span>
                      <div className="tbm-guest-control">
                        <button type="button" className="tbm-guest-btn"
                          onClick={() => setBookGuests(g => Math.max(1, g - 1))}>−</button>
                        <span className="tbm-guest-value">{bookGuests} {bookGuests === 1 ? 'Person' : 'People'}</span>
                        <button type="button" className="tbm-guest-btn"
                          onClick={() => setBookGuests(g => Math.min(table.maxSlot || 20, g + 1))}>+</button>
                      </div>
                    </div>
                  </div>

                  {/* CUSTOMER INFO */}
                  <div className="tbm-summary-field">
                    <div className="tbm-summary-field-body">
                      <span className="tbm-summary-field-label">CUSTOMER INFO</span>
                      <div className="tbm-field-wrap">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                        </svg>
                        <input
                          type="text"
                          className="tbm-input"
                          placeholder="Họ tên khách"
                          value={bookName}
                          onChange={e => setBookName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="tbm-field-wrap">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.18 2 2 0 0 1 3.6 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.6a16 16 0 0 0 5.76 5.76l1.59-1.59a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                        <input
                          type="tel"
                          className="tbm-input"
                          placeholder="Số điện thoại"
                          value={bookPhone}
                          onChange={e => setBookPhone(e.target.value)}
                          required
                        />
                      </div>
                      <input
                        type="text"
                        className="tbm-input"
                        style={{ paddingLeft: 10 }}
                        placeholder="Ghi chú (tuỳ chọn)"
                        value={bookNote}
                        onChange={e => setBookNote(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="tbm-fee-row">
                    <span>Booking Fee</span>
                    <span className="tbm-fee-free">Free</span>
                  </div>

                  {hasConflict && (
                    <p className="tbm-submit-error" style={{ background: '#fff7ed', color: '#c2410c', borderColor: '#fed7aa' }}>
                      ⚠ Khung giờ này trùng với đặt bàn đang active. Vẫn có thể xác nhận nhưng BE sẽ từ chối nếu bị conflict.
                    </p>
                  )}

                  {bookError && (
                    <p className="tbm-submit-error">{bookError}</p>
                  )}

                  <button type="submit" className="tbm-confirm-btn" disabled={bookLoading}>
                    {bookLoading ? 'Đang xử lý...' : 'Xác nhận đặt bàn'}
                  </button>

                  <p className="tbm-note">
                    By confirming, you agree to our terms of service. We will hold
                    your table for 30 minutes past your scheduled time.
                  </p>

                </form>
              )
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
