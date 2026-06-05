import React, { useState, useEffect } from 'react';
import './ReservationPage.css';
import TableBookingModal from '../components/TableBookingModal';
import api from '../services/apiService';

/* ────────────────────────────────────────────────────────────
   COMBINED FLOOR — VIP column (left) + 5 rows right (20 tables)
──────────────────────────────────────────────────────────── */
const VIP_LEFT_COL = ['V-01', 'V-02', 'V-03', 'V-04'];
const VIP_SMALL_SET = new Set(['V-05', 'V-06']);
const ALL_ROWS = [
  [null,  'N-01', null,  'N-02', null,  'N-03', null,  'N-04'],
  [null,  null,   'N-05', null,  'N-06', null,  'N-07', null  ],
  [null,  'N-08', null,  'N-09', null,  'S-01', null,  'S-02'],
  [null,  null,   'S-03', null,  'S-04', null,  'S-05', null  ],
  [null,  null,   null,  'V-05', 'V-06', null,  null,  null  ],
];

/* ─── Legend ─── */
const LEGEND = [
  { label: 'Standard', color: '#2E7D32' },
  { label: 'Special',  color: '#43A047' },
  { label: 'VIP',      color: '#FFC107' },
  { label: 'Occupied', color: '#e2e8f0' },
  { label: 'Reserved', color: '#93a1b8' },
  { label: 'Selected', color: '#F59E0B' },
];

/* ─── Map backend DTO → UI object ─── */
function mapTable(t) {
  const statusMap = { AVAILABLE: 'available', OCCUPIED: 'available', RESERVED: 'available' };
  return {
    tableId: t.tableId,
    id:      t.tableName,
    name:    t.tableName,
    seats:   t.maxSlot ?? 2,
    status:  statusMap[t.tableStatus] ?? 'unavailable',
    style:        t.tableType?.tableStyle ?? 'STANDARD',
    type:         t.tableType?.tableStyle === 'VIP'     ? 'VIP Room'
                : t.tableType?.tableStyle === 'SPECIAL' ? 'Special Room'
                :                                         'Normal Room',
    additionalFee: t.tableType?.additionalFee ?? 0,
  };
}

/* ─── Seat cell (shared by both zones) ─── */
function TableSeat({ table, isSelected, onClick }) {
  let typeClass;
  if      (table.status === 'unavailable') typeClass = 'rmap-seat-occupied';
  else if (table.style === 'VIP')          typeClass = 'rmap-seat-vip';
  else if (table.style === 'SPECIAL')      typeClass = 'rmap-seat-special';
  else                                     typeClass = 'rmap-seat-normal';

  return (
    <div
      className={`rmap-seat ${typeClass}${isSelected ? ' rmap-seat-selected' : ''}${onClick ? ' rmap-seat-clickable' : ''}`}
      onClick={onClick}
      title={`${table.name} — ${table.type} (${table.seats} chỗ)`}
    >
      <div className="rmap-seat-box">{table.name}</div>
      <span className="rmap-seat-label">
        {isSelected                        ? 'Selected'
         : table.status === 'available'    ? 'Available'
         :                                   'Chưa có sẵn'}
      </span>
    </div>
  );
}

/* ─── Page ─── */
export default function ReservationPage({ currentUser }) {
  const [tableMap, setTableMap]           = useState({});
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState(null);
  const [selectedTable, setSelectedTable] = useState(null);
  const [modalOpen, setModalOpen]         = useState(false);

  const loadTables = () => {
    setLoading(true);
    api.tables.getAll()
      .then(data => {
        const m = {};
        (Array.isArray(data) ? data : []).forEach(t => {
          const ui = mapTable(t);
          m[ui.name] = ui;
        });
        setTableMap(m);
        setError(null);
      })
      .catch(err => setError(err.message || 'Không thể tải danh sách bàn'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadTables(); }, []);

  const getTable = (name) =>
    tableMap[name] ?? { tableId: name, id: name, name, seats: '?', status: 'unavailable', style: 'STANDARD', type: 'Normal Room' };

  const handleSelect       = (t) => { if (t?.status === 'available') { setSelectedTable(t); setModalOpen(true); } };
  const handleModalClose   = () => { setModalOpen(false); setSelectedTable(null); };
  const handleModalConfirm = () => { loadTables(); };

  /* ── helpers ── */
  const mkSeat = (name, colIdx) => {
    const t          = getTable(name);
    const isSelected = selectedTable?.tableId === t.tableId;
    const isClickable = t.status === 'available';
    return (
      <TableSeat
        key={colIdx}
        table={t}
        isSelected={isSelected}
        onClick={isClickable ? () => handleSelect(t) : undefined}
      />
    );
  };

  const mkBorderedSeat = (name, colIdx) => {
    const t          = getTable(name);
    const isSelected = selectedTable?.tableId === t.tableId;
    const isClickable = t.status === 'available';
    return (
      <div
        key={colIdx}
        className={`rmap-bordered-cell${isSelected ? ' rmap-bordered-cell-selected' : ''}${isClickable ? ' rmap-cell-clickable' : ''}`}
        onClick={isClickable ? () => handleSelect(t) : undefined}
        style={{ cursor: isClickable ? 'pointer' : 'default' }}
      >
        <TableSeat table={t} isSelected={isSelected} />
      </div>
    );
  };

  return (
    <div className="res-page">
      <div className="res-header">
        <div className="res-header-inner">
          <h1 className="res-title">Đặt Bàn</h1>
          <p className="res-subtitle">Chọn bàn trống trên sơ đồ để bắt đầu đặt chỗ</p>
        </div>
      </div>

      <div className="res-body-full">
        <div className="res-floor">

          <div className="floor-map">
            <div className="floor-wall floor-wall-top" />

            {loading ? (
              <div className="floor-loading">
                <div className="floor-spinner" />
                <p>Đang tải sơ đồ bàn...</p>
              </div>
            ) : error ? (
              <div className="floor-loading">
                <p className="floor-error">{error}</p>
                <p style={{ fontSize: 12, color: '#9ca3af' }}>Vui lòng đăng nhập để xem sơ đồ bàn.</p>
              </div>
            ) : (
              <div className="combined-wrapper">
                {/* VIP column — left */}
                <div className="rmap-left">
                  <p className="rmap-section-label">VIP Room</p>
                  {VIP_LEFT_COL.map(name => {
                    const t = getTable(name);
                    const isSelected = selectedTable?.tableId === t.tableId;
                    const isClickable = t.status === 'available';
                    return (
                      <div
                        key={name}
                        className={`rmap-left-cell${isSelected ? ' rmap-left-cell-selected' : ''}${isClickable ? ' rmap-cell-clickable' : ''}`}
                        onClick={isClickable ? () => handleSelect(t) : undefined}
                        style={{ cursor: isClickable ? 'pointer' : 'default' }}
                      >
                        <TableSeat table={t} isSelected={isSelected} />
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
                        return VIP_SMALL_SET.has(name)
                          ? mkBorderedSeat(name, ci)
                          : mkSeat(name, ci);
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="floor-wall floor-wall-bottom" />

            <div className="floor-legend">
              {LEGEND.map(l => (
                <div key={l.label} className="legend-item">
                  <span className="legend-dot" style={{ background: l.color }} />
                  <span>{l.label}</span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>

      {modalOpen && (
        <TableBookingModal
          table={selectedTable}
          currentUser={currentUser}
          onClose={handleModalClose}
          onConfirm={handleModalConfirm}
        />
      )}
    </div>
  );
}
