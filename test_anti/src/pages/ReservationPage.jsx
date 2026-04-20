import React, { useState } from 'react';
import './ReservationPage.css';
import TableBookingModal from '../components/TableBookingModal';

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
  const [modalOpen, setModalOpen] = useState(false);

  const hall = halls[activeHall];

  // Open modal when user clicks a table
  const handleTableSelect = (table) => {
    if (!table || table.status !== 'available') return;
    setSelectedTable(table);
    setModalOpen(true);
  };

  // Called when modal closes without confirming
  const handleModalClose = () => {
    setModalOpen(false);
    setSelectedTable(null);
  };

  // Called when user confirms reservation inside modal
  const handleModalConfirm = (reservationData) => {
    // TODO: send reservationData to backend API
    console.log('Reservation confirmed:', reservationData);
    // Modal stays open to show success state — it will close itself via onClose
  };

  return (
    <div className="res-page">
      {/* ── Page header ── */}
      <div className="res-header">
        <div className="res-header-inner">
          <div>
            <h1 className="res-title">Đặt Bàn</h1>
            <p className="res-subtitle">Chọn bàn trống trên sơ đồ để bắt đầu đặt chỗ</p>
          </div>
        </div>
      </div>

      <div className="res-body res-body-full">
        {/* ── Floor map ── */}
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
            {/* Wall lines */}
            <div className="floor-wall floor-wall-top"></div>

            <div className="floor-grid">
              {hall.rows.map((row, ri) => (
                <div key={ri} className="floor-row">
                  {row.map((cell, ci) => (
                    <TableCell
                      key={ci}
                      cell={cell}
                      selectedId={selectedTable?.id}
                      isMatching={false}
                      onSelect={() => handleTableSelect(cell)}
                    />
                  ))}
                </div>
              ))}
            </div>

            {/* ─── Legend separator ─── */}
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
      </div>

      {/* ── Booking Modal ── */}
      {modalOpen && (
        <TableBookingModal
          table={selectedTable}
          onClose={handleModalClose}
          onConfirm={handleModalConfirm}
        />
      )}
    </div>
  );
}

