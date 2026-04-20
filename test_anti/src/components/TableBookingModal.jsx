import React, { useState, useRef, useEffect } from 'react';
import './TableBookingModal.css';

/* ─── Helpers ─── */
function todayStr() {
  return new Date().toISOString().split('T')[0];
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
  return d.toLocaleDateString('en-US', {
    month: '2-digit', day: '2-digit', year: 'numeric',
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

/* ─── Mock existing bookings ─── */
const MOCK_BOOKINGS = [
  { start: '11:30', end: '13:00', label: 'Đã đặt trước' },
];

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

export default function TableBookingModal({ table, onClose, onConfirm }) {
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState('19:00');
  const [duration, setDuration] = useState('02:00');
  const [guests, setGuests] = useState(table?.seats ?? 2);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState('booking'); // 'booking' | 'success'

  const timelineRef = useRef(null);
  const [nowPx, setNowPx] = useState(getNowPx);

  // Update "now" line every minute
  useEffect(() => {
    const id = setInterval(() => setNowPx(getNowPx()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Auto-scroll so "my slot" is visible
  useEffect(() => {
    if (!timelineRef.current) return;
    const startPx = hourToPx(parseTime(time));
    timelineRef.current.scrollTop = Math.max(0, startPx - 60);
  }, [time]);

  if (!table) return null;

  const myStart = parseTime(time);
  const myEnd = myStart + parseDuration(duration);
  const myStartPx = hourToPx(myStart);
  const myHeightPx = (myEnd - myStart) * PX_PER_HOUR;
  const endTime = addHours(time, duration);

  const handleConfirm = (e) => {
    e.preventDefault();
    if (!name || !phone) return;
    // TODO: call backend API to create reservation
    onConfirm?.({ table, date, time, duration, guests, name, phone });
    setStep('success');
  };

  const handleClose = () => {
    setStep('booking');
    setName('');
    setPhone('');
    onClose?.();
  };

  return (
    <div className="tbm-overlay" onClick={(e) => e.target === e.currentTarget && handleClose()}>
      <div className="tbm-modal">

        {/* ════ HEADER ════ */}
        <div className="header-container">
          <div className="tbm-header">
            <div className="tbm-header-info">
              <span className="tbm-header-table-name">Table {table.id}</span>
              <span className="tbm-header-date">{formatDateVN(date)}</span>
            </div>

            <div className="tbm-header-center">
              <button className="tbm-nav-btn" onClick={() => {
                // TODO: navigate to previous day
              }}>‹</button>
              <span className="tbm-nav-label">Today</span>
              <button className="tbm-nav-btn" onClick={() => {
                // TODO: navigate to next day
              }}>›</button>
            </div>


          </div>
          <div className="btn-close-container">
            <button className="tbm-close-btn" onClick={handleClose}>✕</button>
          </div>
        </div>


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
              <button className="tbm-btn-primary" onClick={() => { setStep('booking'); setName(''); setPhone(''); }}>
                Đặt thêm
              </button>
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
                  {MOCK_BOOKINGS.map((b, i) => {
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
                      <span className="tbm-now-label">Now</span>
                    </div>
                  )}

                </div>
              </div>
            </div>

            {/* ════ RIGHT: Booking Summary ════ */}
            <form className="tbm-right" onSubmit={handleConfirm}>
              <h3 className="tbm-summary-title">Booking Summary</h3>

              {/* Selected table */}
              <div className="tbm-summary-table-box">
                <div className="tbm-summary-icon">🍽</div>
                <div>
                  <span className="tbm-summary-label-top">SELECTED TABLE</span>
                  <div className="tbm-summary-table-id">
                    {table.id}
                    <span className="tbm-summary-table-type">({table.type})</span>
                  </div>
                </div>
              </div>

              {/* Start Time */}
              <div className="tbm-summary-field">

                <div className="tbm-summary-field-body">
                  <span className="tbm-summary-field-label">START TIME</span>
                  <div className='tbm-summary-field-row'>
                    <div className="tbm-field-row">
                      <input
                        type="date"
                        className="tbm-input-date"
                        value={date}
                        min={todayStr()}
                        onChange={(e) => setDate(e.target.value)}
                      />
                      <select
                        className="tbm-input-select"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                      >
                        {TIME_SLOTS.map((t) => (
                          <option key={t} value={t}>{formatTime12(t)}</option>
                        ))}
                      </select>
                    </div>

                  </div>
                </div>
              </div>

              {/* Duration */}
              <div className="tbm-summary-field">

                <div className="tbm-summary-field-body">
                  <span className="tbm-summary-field-label">DURATION</span>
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
                  <span className="tbm-summary-field-label">NUMBER OF GUESTS</span>
                  <div className="tbm-guest-control">
                    <button type="button" className="tbm-guest-btn"
                      onClick={() => setGuests((g) => Math.max(1, g - 1))}>−</button>
                    <span className="tbm-guest-value">{guests} {guests === 1 ? 'Person' : 'People'}</span>
                    <button type="button" className="tbm-guest-btn"
                      onClick={() => setGuests((g) => Math.min(table.seats, g + 1))}>+</button>
                  </div>
                </div>
              </div>

              {/* Customer Info */}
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
                      placeholder="Full Name"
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
                      placeholder="Phone Number"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Fee */}
              <div className="tbm-fee-row">
                <span>Booking Fee</span>
                <span className="tbm-fee-free">Free</span>
              </div>

              {/* Confirm */}
              <button type="submit" className="tbm-confirm-btn">
                Confirm Reservation
              </button>

              <p className="tbm-note">
                By confirming, you agree to our terms of service. We will hold
                your table for 30 minutes past your scheduled time.
              </p>
            </form>

          </div>
        )}
      </div>
    </div>
  );
}
