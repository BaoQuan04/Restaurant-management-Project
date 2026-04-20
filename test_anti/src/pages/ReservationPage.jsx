import React, { useState } from 'react';
import './ReservationPage.css';

/* ─── Table data for two halls ─── */
const halls = {
  right: {
    label: 'Right Main Hall',
    rows: [
      [
        { id: 'R-01', status: 'available', type: 'Normal Room', seats: 4 },
        null,
        { id: 'R-02', status: 'available', type: 'Normal Room', seats: 4 },
        null,
        { id: 'R-03', status: 'available', type: 'Normal Room', seats: 4 },
        null,
        { id: 'R-04', status: 'available', type: 'Normal Room', seats: 4 },
      ],
      [
        null,
        { id: 'R-05', status: 'available', type: 'Normal Room', seats: 8 },
        null,
        { id: 'R-06', status: 'available', type: 'Normal Room', seats: 8 },
        null,
        { id: 'R-07', status: 'available', type: 'Normal Room', seats: 8 },
        null,
      ],
      [
        { id: 'R-08', status: 'available', type: 'Normal Room', seats: 8 },
        null,
        { id: 'R-09', status: 'unavailable', type: 'Normal Room', seats: 8 },
        null,
        { id: 'R-10', status: 'available', type: 'Normal Room', seats: 8 },
        null,
        null,
      ],
      [
        null,
        { id: 'R-11', status: 'occupied', type: 'Normal Room', seats: 4 },
        null,
        { id: 'R-12', status: 'unavailable', type: 'Normal Room', seats: 4 },
        null,
        { id: 'R-13', status: 'available', type: 'Normal Room', seats: 4 },
        null,
      ],

    ],
  },
  left: {
    label: 'Left Main Hall',
    rows: [
      [
        { id: 'L-01', status: 'available', type: 'VIP Room', seats: 6 },
        null,
        { id: 'L-02', status: 'occupied', type: 'VIP Room', seats: 6 },
        null,
        { id: 'L-03', status: 'available', type: 'VIP Room', seats: 6 },
        null,
        null,
      ],
      [
        null,
        { id: 'L-04', status: 'available', type: 'Normal Room', seats: 4 },
        null,
        { id: 'L-05', status: 'available', type: 'Normal Room', seats: 4 },
        null,
        { id: 'L-06', status: 'unavailable', type: 'Normal Room', seats: 4 },
        null,
      ],
      [
        { id: 'L-07', status: 'available', type: 'Normal Room', seats: 4 },
        null,
        { id: 'L-08', status: 'available', type: 'Normal Room', seats: 4 },
        null,
        { id: 'L-09', status: 'occupied', type: 'Normal Room', seats: 4 },
        null,
        null,
      ],
      [
        null,
        { id: 'L-10', status: 'available', type: 'Normal Room', seats: 4 },
        null,
        { id: 'L-11', status: 'unavailable', type: 'Normal Room', seats: 4 },
        null,
        { id: 'L-12', status: 'available', type: 'Normal Room', seats: 4 },
        null,
      ],
      [
        { id: 'L-13', status: 'available', type: 'VIP Room', seats: 8 },
        null,
        { id: 'L-14', status: 'available', type: 'VIP Room', seats: 8 },
        null,
        null,
        null,
        null,
      ],
    ],
  },
};

const LEGEND = [
  { status: 'available', label: 'Available', color: 'var(--green-primary, #3A8B46)' },
  { status: 'occupied', label: 'Occupied', color: '#e2e8f0' },
  { status: 'unavailable', label: 'Unavailable', color: '#93a1b8' },
  { status: 'selected', label: 'Selected', color: '#f4a023' },
];

function TableIcon({ table, isSelected, isMatching, onClick }) {
  const statusClass = isSelected ? 'selected' : table.status;
  const matchClass = isMatching ? 'matching' : '';
  const clickable = table.status === 'available' || isSelected;

  return (
    <button
      className={`table-icon table-${statusClass} ${matchClass} ${clickable ? 'clickable' : ''}`}
      onClick={clickable ? onClick : undefined}
      disabled={!clickable}
      title={`${table.id} — ${table.type} (${table.seats} seats)`}
    >
      <div className="table-body">
        <span className="table-id">{table.id}</span>
      </div>
      <span className="table-label">{isSelected ? 'Selected' : table.status.charAt(0).toUpperCase() + table.status.slice(1)}</span>
    </button>
  );
}

function TableCell({ cell, selectedId, isMatching, onSelect }) {
  if (!cell) return <div className="table-cell empty" />;
  const isSelected = selectedId === cell.id;
  return (
    <div className="table-cell">
      <TableIcon
        table={cell}
        isSelected={isSelected}
        isMatching={isMatching}
        onClick={() => onSelect(isSelected ? null : cell)}
      />
    </div>
  );
}

/* ─── Date helpers ─── */
function todayStr() {
  const d = new Date();
  return d.toISOString().split('T')[0];
}

export default function ReservationPage() {
  const [activeHall, setActiveHall] = useState('right');
  const [selectedTable, setSelectedTable] = useState(null);
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState('19:00');
  const [guests, setGuests] = useState(2);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const hall = halls[activeHall];

  const setInfoForSelectedTable = (selectedTable) => {
    setSelectedTable(selectedTable);
    setGuests(selectedTable.seats);
  };

  const handleConfirm = (e) => {
    e.preventDefault();
    if (!selectedTable || !name || !phone) return;
    setConfirmed(true);
  };

  const handleReset = () => {
    setSelectedTable(null);
    setConfirmed(false);
    setName('');
    setPhone('');
  };

  return (
    <div className="res-page">
      {/* ── Page header ── */}
      <div className="res-header">
        <div className="res-header-inner">
          <div>
            <h1 className="res-title">Đặt Bàn</h1>
            <p className="res-subtitle">Chọn bàn và điền thông tin để hoàn tất đặt chỗ</p>
          </div>
        </div>
      </div>

      <div className="res-body">
        {/* ── LEFT: floor map ── */}
        <div className="res-floor">
          {/* Hall tabs */}
          <div className="hall-tabs">
            {Object.entries(halls).map(([key, h]) => (
              <button
                key={key}
                className={`hall-tab ${activeHall === key ? 'active' : ''}`}
                onClick={() => { setActiveHall(key); setSelectedTable(null); }}
              >
                {h.label}
              </button>
            ))}
          </div>

          {/* Floor map */}
          <div className="floor-map">
            {/* Decorative thick lines */}
            <div className="floor-wall floor-wall-top"></div>

            <div className="floor-grid">
              {hall.rows.map((row, ri) => (
                <div key={ri} className="floor-row">
                  {row.map((cell, ci) => (
                    <TableCell
                      key={ci}
                      cell={cell}
                      selectedId={selectedTable?.id}
                      isMatching={!selectedTable && cell?.status === 'available' && cell?.seats === guests}
                      onSelect={() => { setInfoForSelectedTable(cell); }}
                    />
                  ))}
                </div>
              ))}
            </div>

            {/* Legend separator */}
            <div className="floor-wall-bottom"></div>

            {/* Legend */}
            <div className="floor-legend">
              {LEGEND.map(l => (
                <div key={l.status} className="legend-item">
                  <span className="legend-dot" style={{ background: l.color }} />
                  <span>{l.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── RIGHT: booking summary ── */}
        <aside className="res-sidebar">
          {confirmed ? (
            /* ── Success state ── */
            <div className="booking-success">
              <div className="success-icon">✓</div>
              <h3>Đặt bàn thành công!</h3>
              <p>Bàn <strong>{selectedTable?.id}</strong> đã được giữ cho <strong>{guests}</strong> người vào lúc <strong>{time}</strong> ngày <strong>{date}</strong>.</p>
              <p className="success-note">Chúng tôi sẽ giữ bàn trong 30 phút kể từ giờ hẹn. Vui lòng đến đúng giờ.</p>
              <button className="btn-confirm" onClick={handleReset}>Đặt Bàn Khác</button>
            </div>
          ) : (
            <form className="booking-form" onSubmit={handleConfirm}>
              <h2 className="sidebar-title">Booking Summary</h2>

              {/* Selected table */}
              <div className="booking-section">
                <div className={`selected-table-box ${selectedTable ? 'has-table' : ''}`}>
                  <div className="st-icon-wrapper">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
                      <path d="M7 2v20" />
                      <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
                    </svg>
                  </div>
                  <div className="st-content">
                    {selectedTable ? (
                      <>
                        <span className="st-label-top">SELECTED TABLE</span>
                        <div className="st-info-row">
                          <span className="st-id">{selectedTable.id}</span>
                          <span className="st-type">({selectedTable.type})</span>
                        </div>
                      </>
                    ) : (
                      <p className="st-placeholder">Chưa chọn bàn — nhấn vào bàn trống trên sơ đồ</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Date & Time */}
              <div className="booking-section">
                <label className="field-label">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
                  DATE &amp; TIME
                </label>
                <div className="field-row">
                  <input
                    type="date"
                    className="field-input"
                    value={date}
                    min={todayStr()}
                    onChange={e => setDate(e.target.value)}
                    required
                  />
                  <select
                    className="field-input time-select"
                    value={time}
                    onChange={e => setTime(e.target.value)}
                  >
                    {['11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'].map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Number of guests */}
              <div className="booking-section">
                <label className="field-label">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
                  NUMBER OF GUESTS
                </label>
                <div className="guest-control">
                  <button type="button" className="guest-btn" onClick={() => setGuests(g => Math.max(1, g - 1))}>−</button>
                  <span className="guest-value">{guests} {guests === 1 ? 'Person' : 'People'}</span>
                  <button type="button" className="guest-btn" onClick={() => { 
                    const nextG = Math.min(10, guests + 1);
                    setGuests(nextG);
                    if (selectedTable && nextG > selectedTable.seats) {
                      setSelectedTable(null);
                    }
                  }}>+</button>
                </div>
              </div>

              {/* Customer info */}
              <div className="booking-section">
                <label className="field-label">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                  CUSTOMER INFO
                </label>
                <div className="field-stack">
                  <div className="field-icon-wrap">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                    <input
                      type="text"
                      className="field-input icon-input"
                      placeholder="Full Name"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field-icon-wrap">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.18 2 2 0 0 1 3.6 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.6a16 16 0 0 0 5.76 5.76l1.59-1.59a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
                    <input
                      type="tel"
                      className="field-input icon-input"
                      placeholder="Phone Number"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Fee */}
              <div className="booking-fee-row">
                <span>Booking Fee</span>
                <span className="fee-value">Free</span>
              </div>

              {/* Submit */}
              <button
                type="submit"
                className={`btn-confirm ${!selectedTable ? 'disabled' : ''}`}
                disabled={!selectedTable}
              >
                Confirm Reservation
              </button>

              <p className="booking-note">
                By confirming, you agree to our terms of service. We will hold your table for 30 minutes past your scheduled time.
              </p>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
