import React, { useState, useRef, useEffect } from 'react';
import './TableBookingModal.css';
import api from '../services/apiService';

/* ─── Helpers ─── */
function localDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function todayStr() {
  return localDateStr(new Date());
}

function maxDateStr() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return localDateStr(d);
}

function formatDateVN(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('vi-VN', {
    weekday: 'long', month: 'long', day: '2-digit', year: 'numeric',
  });
}

function formatDateShort(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

function formatTime12(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'CH' : 'SA';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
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
  const start = parseTime(timeStr);
  const dur = parseDuration(durStr);
  const end = start + dur;
  const h = Math.floor(end);
  const m = Math.round((end - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/* ─── Constants ─── */
// [FIX] Limit timeline to restaurant operating hours only (08:00–22:00)
const HOUR_START = 8;
const HOUR_END   = 22;
const HOURS = Array.from({ length: HOUR_END - HOUR_START + 1 }, (_, i) => HOUR_START + i);
const PX_PER_HOUR = 64;

const DURATION_OPTIONS = [
  { label: '01:00 h', value: '01:00' },
  { label: '01:30 h', value: '01:30' },
  { label: '02:00 h', value: '02:00' },
  { label: '02:30 h', value: '02:30' },
  { label: '03:00 h', value: '03:00' },
];

// [FIX 1.2] Only generate slots within operating hours
const TIME_SLOTS = Array.from({ length: (HOUR_END - HOUR_START) * 2 }, (_, i) => {
  const h = Math.floor(i / 2) + HOUR_START;
  const m = i % 2 === 0 ? '00' : '30';
  return `${String(h).padStart(2, '0')}:${m}`;
});

function parseLocalDateTimeToHHmm(dt) {
  if (!dt) return null;
  const t = typeof dt === 'string' ? dt : '';
  const match = t.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : null;
}

function hourToPx(hour) {
  return (hour - HOUR_START) * PX_PER_HOUR;
}

function getNowPx() {
  const now = new Date();
  const h = now.getHours() + now.getMinutes() / 60;
  if (h < HOUR_START || h >= HOUR_END) return null;
  return hourToPx(h);
}

// [FIX 1.3] Fetch user profile to autofill name & phone
async function fetchUserProfile() {
  try {
    const info = await api.users.getMyInfo();
    return {
      name:  info.displayName || '',
      phone: info.phone || '',
    };
  } catch {
    return { name: '', phone: '' };
  }
}

// prop: tables (array), initialDate/initialTime pre-fill from filter bar
export default function TableBookingModal({ tables = [], currentUser, onClose, onConfirm, initialDate, initialTime }) {
  const tableList    = tables.length > 0 ? tables : [];
  const primaryTable = tableList[0] ?? null;

  const [date, setDate] = useState(initialDate ?? todayStr());
  const [time, setTime] = useState(initialTime ?? '');
  const [duration, setDuration] = useState('02:00');
  const [guests, setGuests] = useState(primaryTable?.seats ?? 2);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState('booking'); // 'booking' | 'success'
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);

  const timelineRef = useRef(null);
  const [nowPx, setNowPx] = useState(getNowPx);
  const [bookings, setBookings] = useState([]);

  // [FIX 1.3] Autofill name & phone from user profile on mount
  useEffect(() => {
    setProfileLoading(true);
    fetchUserProfile().then(({ name: n, phone: p }) => {
      if (n) setName(n);
      if (p) setPhone(p);
      setProfileLoading(false);
    });
  }, []);

  // Set default time when date changes; skip on first render if initialTime was provided
  const skipTimeReset = useRef(!!initialTime);
  useEffect(() => {
    if (skipTimeReset.current) { skipTimeReset.current = false; return; }
    const now = new Date();
    const nowDecimal = now.getHours() + now.getMinutes() / 60;
    let firstSlot;
    if (date === todayStr()) firstSlot = TIME_SLOTS.find(t => parseTime(t) > nowDecimal);
    setTime(firstSlot ?? '11:00');
  }, [date]);

  // Update "now" line every minute
  useEffect(() => {
    const id = setInterval(() => setNowPx(getNowPx()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Fetch existing reservations for all selected tables
  useEffect(() => {
    if (!primaryTable) return;
    Promise.all(
      tableList.map(t =>
        api.reservations.getByTableAndDate(t.name, date).catch(() => [])
      )
    ).then(results => {
      const all = results.flat();
      const activeStatuses = new Set(['PENDING', 'CONFIRMED', 'ARRIVED']);
      setBookings(
        all
          .filter(r => activeStatuses.has(r.reservationStatus))
          .map(r => ({
            start: parseLocalDateTimeToHHmm(r.startTime),
            end:   parseLocalDateTimeToHHmm(r.endTime),
            label: 'Đã đặt trước',
          }))
          .filter(b => b.start && b.end)
      );
    });
  }, [primaryTable, date]);

  // Auto-scroll timeline to selected slot
  useEffect(() => {
    if (!timelineRef.current || !time) return;
    const startPx = hourToPx(parseTime(time));
    timelineRef.current.scrollTop = Math.max(0, startPx - 60);
  }, [time]);

  if (!primaryTable) return null;

  function navigateDay(delta) {
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() + delta);
    const next = localDateStr(d);
    if (next >= todayStr() && next <= maxDateStr()) setDate(next);
  }

  // [FIX 1.2] Only show future time slots; if today, filter out past slots
  const availableTimeSlots = TIME_SLOTS.filter(t => {
    if (date !== todayStr()) return true;
    const now = new Date();
    const nowDecimal = now.getHours() + now.getMinutes() / 60;
    return parseTime(t) > nowDecimal;
  });

  const safeTime = availableTimeSlots.includes(time)
    ? time
    : (availableTimeSlots[0] ?? time);

  const myStart   = parseTime(safeTime);
  const myEnd     = myStart + parseDuration(duration);
  const myStartPx = hourToPx(myStart);
  const myHeightPx = (myEnd - myStart) * PX_PER_HOUR;
  const endTime   = addHours(safeTime, duration);

  const hasConflict = bookings.some(b => {
    const bStart = parseTime(b.start);
    const bEnd   = parseTime(b.end);
    return myStart < bEnd && myEnd > bStart;
  });

  // [FIX 1.5] Total seats across all selected tables
  const totalSeats = tableList.reduce((s, t) => s + (t.seats ?? 0), 0);
  const maxGuests  = totalSeats || (primaryTable?.seats ?? 10);

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!name || !phone) return;
    if (!currentUser) {
      setSubmitError('Vui lòng đăng nhập để đặt bàn.');
      return;
    }

    const startDT = `${date}T${safeTime}:00`;
    const endDT   = `${date}T${endTime}:00`;

    // [FIX 1.5] Build reservationTables for all selected tables
    const payload = {
      reservedDate: startDT,
      startTime:    startDT,
      endTime:      endDT,
      numberOfGuests: guests,
      note: `Name: ${name} | Phone: ${phone}`,
      reservationTables: tableList.map(t => ({ table: { tableId: t.tableId } })),
    };

    setSubmitting(true);
    setSubmitError(null);
    try {
      await api.reservations.create(payload);
      onConfirm?.();
      setStep('success');
    } catch (err) {
      setSubmitError(err.message || 'Đặt bàn thất bại. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setStep('booking');
    setSubmitError(null);
    onClose?.();
  };

  return (
    <div className="tbm-overlay" onClick={(e) => e.target === e.currentTarget && handleClose()}>
      <div className="tbm-modal">

        {/* ════ HEADER ════ */}
        {step !== 'success' && (
          <div className="header-container">
            <div className="tbm-header">
              <div className="tbm-header-info">
                {/* [FIX 1.5] Show all selected table names */}
                <span className="tbm-header-table-name">
                  {tableList.length === 1
                    ? `Bàn ${primaryTable.id}`
                    : `${tableList.length} bàn: ${tableList.map(t => t.name).join(', ')}`}
                </span>
                <span className="tbm-header-date">{formatDateVN(date)}</span>
              </div>

              <div className="tbm-header-center">
                <button
                  className="tbm-nav-btn"
                  onClick={() => navigateDay(-1)}
                  disabled={date <= todayStr()}
                >‹</button>
                <div style={{ position: 'relative', display: 'inline-block' }}>
                  <input
                    type="date"
                    className="tbm-nav-date-input"
                    value={date}
                    min={todayStr()}
                    max={maxDateStr()}
                    onChange={(e) => setDate(e.target.value)}
                  />
                  {/* [FIX 1.4] Explicit 7-day limit tooltip */}
                  <div className="tbm-date-simple-hint">Chỉ đặt được trong vòng 7 ngày tới</div>
                </div>
                <button
                  className="tbm-nav-btn"
                  onClick={() => navigateDay(1)}
                  disabled={date >= maxDateStr()}
                >›</button>
              </div>
            </div>
            <div className="btn-close-container">
              <button className="tbm-close-btn" onClick={handleClose}>✕</button>
            </div>
          </div>
        )}


        {step === 'success' ? (
          /* ════ SUCCESS STATE — [FIX 1.6] enriched with instructions ════ */
          <div className="tbm-success">
            <div className="tbm-success-icon">✓</div>
            <h3>Đặt bàn thành công!</h3>
            <p>
              {tableList.length === 1
                ? <>Bàn <strong>{primaryTable.id}</strong></>
                : <><strong>{tableList.length} bàn</strong> ({tableList.map(t => t.name).join(', ')})</>}
              {' '}đã được giữ cho <strong>{guests}</strong> người<br />
              lúc <strong>{formatTime12(safeTime)}</strong> ngày <strong>{formatDateShort(date)}</strong>
            </p>

            {/* [FIX 1.6] Next-step instructions */}
            <div className="tbm-success-steps">
              <div className="tbm-success-step">
                <span className="tbm-step-num">1</span>
                <span>Đến nhà hàng đúng giờ — bàn được giữ <strong>30 phút</strong></span>
              </div>
              <div className="tbm-success-step">
                <span className="tbm-step-num">2</span>
                <span>Quét mã <strong>QR trên bàn</strong> để gọi món và thanh toán</span>
              </div>
              <div className="tbm-success-step">
                <span className="tbm-step-num">3</span>
                <span>Xem lại lịch sử đặt bàn trong <strong>Hồ sơ</strong> của bạn</span>
              </div>
            </div>

            <div className="tbm-success-actions">
              <a className="tbm-btn-profile" href="/profile">📋 Xem lịch đặt bàn</a>
              <button className="tbm-btn-secondary" onClick={handleClose}>Đóng</button>
            </div>
          </div>
        ) : (
          <div className="tbm-body">

            {/* ════ LEFT: Vertical Timeline ════ */}
            <div className="tbm-left">
              <div className="tbm-timeline-scroll" ref={timelineRef}>
                <div className="tbm-timeline-inner" style={{ height: (HOURS.length) * PX_PER_HOUR }}>

                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className="tbm-hour-row"
                      style={{ top: hourToPx(h), height: PX_PER_HOUR }}
                    >
                      <span className="tbm-hour-label">{String(h).padStart(2, '0')}:00</span>
                      <div className="tbm-hour-line" />
                    </div>
                  ))}

                  {bookings.map((b, i) => {
                    const s = parseTime(b.start);
                    const e = parseTime(b.end);
                    if (s < HOUR_START || e > HOUR_END + 1) return null;
                    return (
                      <div
                        key={i}
                        className="tbm-slot tbm-slot-booked"
                        style={{
                          top: hourToPx(s) + 1,
                          height: (e - s) * PX_PER_HOUR - 2,
                        }}
                      >
                        <span className="tbm-slot-title">{b.label}</span>
                        <span className="tbm-slot-time">{b.start} – {b.end}</span>
                      </div>
                    );
                  })}

                  {safeTime && (
                    <div
                      className="tbm-slot tbm-slot-mine"
                      style={{ top: myStartPx + 1, height: myHeightPx - 2 }}
                    >
                      <span className="tbm-slot-title">Dự tính của bạn</span>
                      <span className="tbm-slot-time">{safeTime} – {endTime}</span>
                    </div>
                  )}

                  {nowPx !== null && (
                    <div className="tbm-now-line" style={{ top: nowPx }}>
                      <span className="tbm-now-dot" />
                      <div className="tbm-now-bar" />
                      <span className="tbm-now-label">Hiện tại</span>
                    </div>
                  )}

                </div>
              </div>
            </div>

            {/* ════ RIGHT: Booking Summary ════ */}
            <form className="tbm-right" onSubmit={handleConfirm}>
              <h3 className="tbm-summary-title">Thông tin đặt bàn</h3>

              {/* Selected table(s) */}
              <div className="tbm-summary-table-box">
                <div className="tbm-summary-icon">🍽</div>
                <div>
                  <span className="tbm-summary-label-top">BÀN ĐÃ CHỌN</span>
                  <div className="tbm-summary-table-id">
                    {tableList.length === 1
                      ? <>{primaryTable.id}<span className="tbm-summary-table-type">({primaryTable.type})</span></>
                      : <>{tableList.length} bàn<span className="tbm-summary-table-type">({tableList.map(t => t.name).join(', ')})</span></>
                    }
                  </div>
                </div>
              </div>

              {/* Start Time */}
              <div className="tbm-summary-field">
                <div className="tbm-summary-field-body">
                  <span className="tbm-summary-field-label">GIỜ BẮT ĐẦU</span>
                  <div className="tbm-summary-field-row">
                    {availableTimeSlots.length === 0 ? (
                      <p className="tbm-submit-error">Không còn khung giờ hợp lệ hôm nay. Vui lòng chọn ngày khác.</p>
                    ) : (
                      <select
                        className="tbm-input-select"
                        value={safeTime}
                        onChange={(e) => setTime(e.target.value)}
                      >
                        {availableTimeSlots.map((t) => (
                          <option key={t} value={t}>{formatTime12(t)}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </div>

              {/* Duration */}
              <div className="tbm-summary-field">
                <div className="tbm-summary-field-body">
                  <span className="tbm-summary-field-label">THỜI LƯỢNG</span>
                  <select
                    className="tbm-input-select"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                  >
                    {DURATION_OPTIONS.map((d) => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Guests */}
              <div className="tbm-summary-field">
                <div className="tbm-summary-field-body">
                  <span className="tbm-summary-field-label">SỐ LƯỢNG KHÁCH</span>
                  <div className="tbm-guest-control-slider">
                    <input 
                      type="range" 
                      className="tbm-guest-range" 
                      min="1" 
                      max={maxGuests} 
                      value={guests} 
                      onChange={(e) => setGuests(Number(e.target.value))}
                    />
                    <div className="tbm-guest-range-labels">
                      <span>1</span>
                      <span className="tbm-guest-value-highlight">{guests} người</span>
                      <span>{maxGuests}</span>
                    </div>
                  </div>
                  {/* [FIX 1.5] Show total capacity for multi-table */}
                  {tableList.length > 1 && (
                    <span className="tbm-guest-hint">Tổng sức chứa: {maxGuests} người</span>
                  )}
                </div>
              </div>

              {/* Customer Info — [FIX 1.3] autofill from profile */}
              <div className="tbm-summary-field">
                <div className="tbm-summary-field-body">
                  <span className="tbm-summary-field-label">
                    THÔNG TIN LIÊN HỆ
                    {profileLoading && <span className="tbm-profile-loading"> · Đang tải...</span>}
                  </span>
                  <div className="tbm-field-wrap">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                    </svg>
                    <input
                      type="text"
                      className="tbm-input"
                      placeholder="Họ và tên"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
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
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Fee row */}
              <div className="tbm-fee-row">
                <span>Phí đặt bàn</span>
                <span className="tbm-fee-free">Miễn phí</span>
              </div>

              {/* Table discount / surcharge */}
              {(() => {
                if (tableList.length === 0) return null;
                const pct = primaryTable?.additionalFee != null
                  ? Math.round((primaryTable.additionalFee - 1) * 100)
                  : 0;
                if (pct === 0) return null;
                return (
                  <div className="tbm-fee-row">
                    <span>{pct < 0 ? 'Chiết khấu bàn' : 'Phụ phí bàn'}</span>
                    <span className="tbm-fee-discount">
                      {pct < 0 ? '' : '+'}{pct}%
                    </span>
                  </div>
                );
              })()}

              {/* No slots today */}
              {availableTimeSlots.length === 0 && date === todayStr() && (
                <p className="tbm-submit-error">
                  Đã hết giờ hoạt động hôm nay (10:00–23:00). Vui lòng chọn ngày khác.
                </p>
              )}

              {/* Conflict warning */}
              {hasConflict && availableTimeSlots.length > 0 && (
                <p className="tbm-submit-error">
                  Khung giờ trùng với lịch đặt bàn khác, vui lòng chọn lại.
                </p>
              )}

              {/* Error message */}
              {submitError && (
                <p className="tbm-submit-error">{submitError}</p>
              )}

              {/* Confirm */}
              <button
                type="submit"
                className="tbm-confirm-btn"
                disabled={submitting || hasConflict || availableTimeSlots.length === 0}
              >
                {submitting ? 'Đang xử lý...' : 'Xác nhận đặt bàn'}
              </button>

              <p className="tbm-note">
                Bằng cách xác nhận, bạn đồng ý với điều khoản dịch vụ.
                Bàn được giữ trong <strong>30 phút</strong> kể từ giờ đã hẹn.
              </p>
            </form>

          </div>
        )}
      </div>
    </div>
  );
}
