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
  return d.toLocaleDateString('en-US', {
    month: 'long', day: '2-digit', year: 'numeric',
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
  const period = h >= 12 ? 'PM' : 'AM';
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
const HOUR_START = 10;         // 10:00
const HOUR_END = 22;         // 22:00 (exclusive)
const HOURS = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i);
const PX_PER_HOUR = 64;        // height of 1 hour in px

const DURATION_OPTIONS = [
  { label: '01:00 h', value: '01:00' },
  { label: '01:30 h', value: '01:30' },
  { label: '02:00 h', value: '02:00' },
  { label: '02:30 h', value: '02:30' },
  { label: '03:00 h', value: '03:00' },
];

const TIME_SLOTS = [
  '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
  '19:00', '19:30', '20:00', '20:30', '21:00', '21:30',
];

/* ─── Parse LocalDateTime string "2026-04-29T19:00:00" → "19:00" ─── */
function parseLocalDateTimeToHHmm(dt) {
  if (!dt) return null;
  const t = typeof dt === 'string' ? dt : '';
  const match = t.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : null;
}

/* ─── Hour → px offset ─── */
function hourToPx(hour) {
  return (hour - HOUR_START) * PX_PER_HOUR;
}

/* ─── Now line position ─── */
function getNowPx() {
  const now = new Date();
  const h = now.getHours() + now.getMinutes() / 60;
  if (h < HOUR_START || h >= HOUR_END) return null;
  return hourToPx(h);
}

export default function TableBookingModal({ table, currentUser, onClose, onConfirm }) {
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState('19:00');
  const [duration, setDuration] = useState('02:00');
  const [guests, setGuests] = useState(table?.seats ?? 2);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState('booking'); // 'booking' | 'success'
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const timelineRef = useRef(null);
  const [nowPx, setNowPx] = useState(getNowPx);
  const [bookings, setBookings] = useState([]);

  // Update "now" line every minute
  useEffect(() => {
    const id = setInterval(() => setNowPx(getNowPx()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Fetch real reservations for this table + date
  useEffect(() => {
    if (!table) return;
    api.reservations.getByTableAndDate(table.id, date)
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        const activeStatuses = new Set(['PENDING', 'CONFIRMED', 'ARRIVED']);
        setBookings(list
          .filter((r) => activeStatuses.has(r.reservationStatus))
          .map((r) => ({
            start: parseLocalDateTimeToHHmm(r.startTime),
            end: parseLocalDateTimeToHHmm(r.endTime),
            label: 'Đã đặt trước',
          }))
          .filter((b) => b.start && b.end));
      })
      .catch(() => setBookings([]));
  }, [table, date]);

  // TEST: tắt auto-reset time để giữ nguyên slot khi chọn ngày hôm nay
  // REVERT: bỏ comment đoạn dưới và xóa dòng useEffect rỗng
  // useEffect(() => {
  //   if (date !== todayStr()) return;
  //   const now = new Date();
  //   const nowDecimal = now.getHours() + now.getMinutes() / 60;
  //   if (parseTime(time) <= nowDecimal) {
  //     const first = TIME_SLOTS.find((t) => parseTime(t) > nowDecimal);
  //     if (first) setTime(first);
  //   }
  // }, [date]);

  // Auto-scroll so "my slot" is visible
  useEffect(() => {
    if (!timelineRef.current) return;
    const startPx = hourToPx(parseTime(time));
    timelineRef.current.scrollTop = Math.max(0, startPx - 60);
  }, [time]);

  if (!table) return null;

  function navigateDay(delta) {
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() + delta);
    const next = localDateStr(d);
    if (next >= todayStr() && next <= maxDateStr()) setDate(next);
  }

  // TEST: bỏ lọc giờ đã qua để chọn bất kỳ slot nào khi test
  // REVERT: xóa dòng dưới và bỏ comment đoạn gốc
  const availableTimeSlots = TIME_SLOTS;
  // REVERT (đoạn gốc):
  // const availableTimeSlots = TIME_SLOTS.filter((t) => {
  //   if (date !== todayStr()) return true;
  //   const now = new Date();
  //   const nowDecimal = now.getHours() + now.getMinutes() / 60;
  //   return parseTime(t) > nowDecimal;
  // });

  const myStart = parseTime(time);
  const myEnd = myStart + parseDuration(duration);
  const myStartPx = hourToPx(myStart);
  const myHeightPx = (myEnd - myStart) * PX_PER_HOUR;
  const endTime = addHours(time, duration);

  const hasConflict = bookings.some((b) => {
    const bStart = parseTime(b.start);
    const bEnd   = parseTime(b.end);
    return myStart < bEnd && myEnd > bStart;
  });

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!name || !phone) return;
    if (!currentUser) {
      setSubmitError('Vui lòng đăng nhập để đặt bàn.');
      return;
    }

    const startDT = `${date}T${time}:00`;
    const endDT   = `${date}T${endTime}:00`;

    const payload = {
      reservedDate: startDT,
      startTime: startDT,
      endTime: endDT,
      numberOfGuests: guests,
      note: `Name: ${name} | Phone: ${phone}`,
      reservationTables: [
        { table: { tableId: table.tableId } },
      ],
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
    setName('');
    setPhone('');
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
                <span className="tbm-header-table-name">Bàn {table.id}</span>
                <span className="tbm-header-date">{formatDateVN(date)}</span>
              </div>

              <div className="tbm-header-center">
                <button
                  className="tbm-nav-btn"
                  onClick={() => navigateDay(-1)}
                  disabled={date <= todayStr()}
                >‹</button>
                <input
                  type="date"
                  className="tbm-nav-date-input"
                  value={date}
                  min={todayStr()}
                  max={maxDateStr()}
                  onChange={(e) => setDate(e.target.value)}
                />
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
          /* ════ SUCCESS STATE ════ */
          <div className="tbm-success">
            <div className="tbm-success-icon">✓</div>
            <h3>Đặt bàn thành công!</h3>
            <p>
              Bàn <strong>{table.id}</strong> đã được giữ cho <strong>{guests}</strong> người<br />
              lúc <strong>{formatTime12(time)}</strong> ngày <strong>{formatDateShort(date)}</strong>
            </p>
            <p className="tbm-success-note">
              Chúng tôi sẽ giữ bàn trong 30 phút kể từ giờ hẹn.<br />
              Vui lòng đến đúng giờ.
            </p>
            <div className="tbm-success-actions">
              <button className="tbm-btn-secondary" onClick={handleClose}>Đóng</button>
            </div>
          </div>
        ) : (
          <div className="tbm-body">

            {/* ════ LEFT: Vertical Timeline ════ */}
            <div className="tbm-left">
              <div className="tbm-timeline-scroll" ref={timelineRef}>
                <div className="tbm-timeline-inner" style={{ height: HOURS.length * PX_PER_HOUR }}>

                  {/* Hour rows */}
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

                  {/* Existing bookings */}
                  {bookings.map((b, i) => {
                    const s = parseTime(b.start);
                    const e = parseTime(b.end);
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

                  {/* My planned slot */}
                  <div
                    className="tbm-slot tbm-slot-mine"
                    style={{
                      top: myStartPx + 1,
                      height: myHeightPx - 2,
                    }}
                  >
                    <span className="tbm-slot-title">Dự tính của bạn</span>
                    <span className="tbm-slot-time">{time} – {endTime}</span>
                  </div>

                  {/* Now indicator */}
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

              {/* Selected table */}
              <div className="tbm-summary-table-box">
                <div className="tbm-summary-icon">🍽</div>
                <div>
                  <span className="tbm-summary-label-top">BÀN ĐÃ CHỌN</span>
                  <div className="tbm-summary-table-id">
                    {table.id}
                    <span className="tbm-summary-table-type">({table.type})</span>
                  </div>
                </div>
              </div>

              {/* Start Time */}
              <div className="tbm-summary-field">
                <div className="tbm-summary-field-body">
                  <span className="tbm-summary-field-label">GIỜ BẮT ĐẦU</span>
                  <div className="tbm-summary-field-row">
                    <select
                      className="tbm-input-select"
                      value={availableTimeSlots.includes(time) ? time : (availableTimeSlots[0] ?? time)}
                      onChange={(e) => setTime(e.target.value)}
                    >
                      {availableTimeSlots.map((t) => (
                        <option key={t} value={t}>{formatTime12(t)}</option>
                      ))}
                    </select>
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
                  <div className="tbm-guest-control">
                    <button type="button" className="tbm-guest-btn"
                      onClick={() => setGuests((g) => Math.max(1, g - 1))}>−</button>
                    <span className="tbm-guest-value">{guests} người</span>
                    <button type="button" className="tbm-guest-btn"
                      onClick={() => setGuests((g) => Math.min(table.seats, g + 1))}>+</button>
                  </div>
                </div>
              </div>

              {/* Customer Info */}
              <div className="tbm-summary-field">

                <div className="tbm-summary-field-body">
                  <span className="tbm-summary-field-label">THÔNG TIN KHÁCH HÀNG</span>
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

              {/* Fee */}
              <div className="tbm-fee-row">
                <span>Phí đặt bàn</span>
                <span className="tbm-fee-free">Miễn phí</span>
              </div>

              {/* Table discount / surcharge: stored as multiplier (1.0 = base, 1.1 = +10%, 0.9 = -10%) */}
              {(() => {
                const pct = table.additionalFee != null
                  ? Math.round((table.additionalFee - 1) * 100)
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

              {/* Conflict warning */}
              {hasConflict && (
                <p className="tbm-submit-error">
                  Khung giờ trùng với lịch đặt bàn khác, vui lòng chọn lại.
                </p>
              )}

              {/* Error message */}
              {submitError && (
                <p className="tbm-submit-error">{submitError}</p>
              )}

              {/* Confirm */}
              <button type="submit" className="tbm-confirm-btn" disabled={submitting || hasConflict}>
                {submitting ? 'Đang xử lý...' : 'Xác nhận đặt bàn'}
              </button>

              <p className="tbm-note">
                Bằng cách xác nhận, bạn đồng ý với điều khoản dịch vụ của chúng tôi.
                Chúng tôi sẽ giữ bàn trong 30 phút kể từ giờ đã hẹn.
              </p>
            </form>

          </div>
        )}
      </div>
    </div>
  );
}
