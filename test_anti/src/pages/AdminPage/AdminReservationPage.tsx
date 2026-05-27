import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../../services/apiService";
import BookingDetailModal from "../../components/BookingDetailModal";
import "../../components/AdmLayout/topnavbar.css";
import "../../components/AdmLayout/page.css";
import "./AdminReservationPage.css";
import type { Table, TableStatus } from "../../types/reservation";

// ─── Shared Halls Config ───────────────────────────────────────────────────────────
const halls_config = {
  right: {
    label: 'Right Main Hall',
    rows: [
      [ { id: 'R-01', code: 'R-01', status: 'available', roomType: 'Normal Room', seats: 4 }, null, { id: 'R-02', code: 'R-02', status: 'available', roomType: 'Normal Room', seats: 4 }, null, { id: 'R-03', code: 'R-03', status: 'available', roomType: 'Normal Room', seats: 4 }, null, { id: 'R-04', code: 'R-04', status: 'available', roomType: 'Normal Room', seats: 4 } ],
      [ null, { id: 'R-05', code: 'R-05', status: 'available', roomType: 'Normal Room', seats: 8 }, null, { id: 'R-06', code: 'R-06', status: 'available', roomType: 'Normal Room', seats: 8 }, null, { id: 'R-07', code: 'R-07', status: 'available', roomType: 'Normal Room', seats: 8 }, null ],
      [ { id: 'R-08', code: 'R-08', status: 'available', roomType: 'Normal Room', seats: 8 }, null, { id: 'R-09', code: 'R-09', status: 'unavailable', roomType: 'Normal Room', seats: 8 }, null, { id: 'R-10', code: 'R-10', status: 'available', roomType: 'Normal Room', seats: 8 }, null, null ],
      [ null, { id: 'R-11', code: 'R-11', status: 'occupied', roomType: 'Normal Room', seats: 4 }, null, { id: 'R-12', code: 'R-12', status: 'unavailable', roomType: 'Normal Room', seats: 4 }, null, { id: 'R-13', code: 'R-13', status: 'available', roomType: 'Normal Room', seats: 4 }, null ],
    ],
  },
  left: {
    label: 'Left Main Hall',
    rows: [
      [ { id: 'L-01', code: 'L-01', status: 'available', roomType: 'VIP Room', seats: 6 }, null, { id: 'L-02', code: 'L-02', status: 'occupied', roomType: 'VIP Room', seats: 6 }, null, { id: 'L-03', code: 'L-03', status: 'available', roomType: 'VIP Room', seats: 6 }, null, null ],
      [ null, { id: 'L-04', code: 'L-04', status: 'available', roomType: 'Normal Room', seats: 4 }, null, { id: 'L-05', code: 'L-05', status: 'available', roomType: 'Normal Room', seats: 4 }, null, { id: 'L-06', code: 'L-06', status: 'unavailable', roomType: 'Normal Room', seats: 4 }, null ],
      [ { id: 'L-07', code: 'L-07', status: 'available', roomType: 'Normal Room', seats: 4 }, null, { id: 'L-08', code: 'L-08', status: 'available', roomType: 'Normal Room', seats: 4 }, null, { id: 'L-09', code: 'L-09', status: 'occupied', roomType: 'Normal Room', seats: 4 }, null, null ],
      [ null, { id: 'L-10', code: 'L-10', status: 'available', roomType: 'Normal Room', seats: 4 }, null, { id: 'L-11', code: 'L-11', status: 'unavailable', roomType: 'Normal Room', seats: 4 }, null, { id: 'L-12', code: 'L-12', status: 'available', roomType: 'Normal Room', seats: 4 }, null ],
      [ { id: 'L-13', code: 'L-13', status: 'available', roomType: 'VIP Room', seats: 8 }, null, { id: 'L-14', code: 'L-14', status: 'available', roomType: 'VIP Room', seats: 8 }, null, null, null, null ],
    ],
  },
};


// ─── Sub-components ───────────────────────────────────────────────────────────

function TableIcon({ table, isSelected, onClick }: { table: Table; isSelected: boolean; onClick: () => void }) {
  const status: TableStatus = isSelected ? "selected" : table.status;
  const statusClass = `table-${status}`;

  return (
    <div className="table-cell">
      <button
        className={`table-icon ${statusClass} clickable`}
        onClick={onClick}
        title={`${table.code} — ${table.roomType} (${table.seats} seats)`}
      >
        <div className="table-body">
          <span className="table-id">{table.code}</span>
        </div>
        <span className="table-label">{isSelected ? 'Selected' : capitalize(table.status)}</span>
      </button>
    </div>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ─── Info Panel ───────────────────────────────────────────────────────────────
function InfoPanel({ selectedTable, tables, onStatusChange }: {
  selectedTable: Table | null;
  tables: Table[];
  onStatusChange: (id: string, status: TableStatus) => void;
}) {
  const STATUS_CYCLE: TableStatus[] = ["available", "occupied", "unavailable"];

  function cycleStatus() {
    if (!selectedTable) return;
    const idx = STATUS_CYCLE.indexOf(selectedTable.status);
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    onStatusChange(selectedTable.id, next);
  }

  return (
    <div className="info-panel">
      {selectedTable ? (
        <>
          <div className="selected-table-card">
            <div className="table-card-icon">🍴</div>
            <div className="table-card-details">
              <span className="table-card-label">Selected Table</span>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span className="table-card-name">{selectedTable.code}</span>
                <span className="table-card-type">({selectedTable.roomType})</span>
              </div>
          </div>
          </div>

          <div>
            <div className="info-field-label">Number of Guests</div>
            <div className="info-field-box">
              <span className="info-field-icon">👥</span>
              4 People
            </div>
          </div>

          <div>
            <div className="info-field-label">Status</div>
            <div className="info-field-box">
              <span className="info-field-icon">📅</span>
              {capitalize(selectedTable.status)}
            </div>
          </div>

          <button className="change-status-btn" onClick={cycleStatus}>
            Change status
          </button>
        </>
      ) : (
        <p style={{ color: "#9ca3af", fontSize: 14, textAlign: "center", marginTop: 40 }}>
          Select a table to view details
        </p>
      )}
    </div>
  );
}

// ─── Reservation Panel ────────────────────────────────────────────────────────
function ReservationPanel({ onViewDetails }: { onViewDetails: (id: string) => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [reservations, setReservations] = useState<any[]>([]);

  useEffect(() => {
    api.reservations.getAll()
      .then((res: any[]) => {
        if (Array.isArray(res)) {
          const mapped = res.map((r: any) => {
            const tableCode = r.reservationTables?.[0]?.table?.tableName || r.reservationTables?.[0]?.table?.tableId?.slice(0, 5) || "N/A";
            const roomType = r.reservationTables?.[0]?.table?.tableType?.name || "Normal";
            const colors: Record<string, string> = { PENDING: "yellow", CONFIRMED: "green", ARRIVED: "green", CANCELLED: "red" };
            return {
              id: r.reservationId,
              status: r.reservationStatus,
              color: colors[r.reservationStatus] || "yellow",
              tableCode,
              roomType,
              date: new Date(r.reservedDate).toLocaleString(),
              guests: r.numberOfGuests,
              customerName: r.user?.displayName || r.note?.split('SĐT:')[0]?.replace('Tên:', '')?.trim() || "Khách",
              customerPhone: r.user?.phone || r.note?.split('SĐT:')[1]?.trim() || "",
            };
          });
          setReservations(mapped);
          if (mapped.length > 0) setOpenId(mapped[0].id);
        }
      }).catch(console.error);
  }, []);

  const filtered = reservations.filter(r =>
    r.id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="reservation-panel">
      <div className="search-table-input">
        <span className="search-icon">🔍</span>
        <input
          placeholder="Search table"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {filtered.map(res => (
        <div
          key={res.id}
          className={`reservation-card ${res.color} ${openId === res.id ? "open" : ""}`}
        >
          <div
            className="reservation-card-header"
            onClick={() => setOpenId(openId === res.id ? null : res.id)}
          >
            <span>Reservation ID: {res.id}</span>
            <span className="arrow">↓</span>
          </div>

          <div className="reservation-card-body">
            <div className="selected-table-card" style={{ background: "#f0fdf4" }}>
              <div className="table-card-icon">🍴</div>
              <div className="table-card-details">
                <span className="table-card-label">Selected Table</span>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                  <span className="table-card-name">{res.tableCode}</span>
                  <span className="table-card-type">({res.roomType})</span>
                </div>
            </div>
            </div>

            <div className="detail-row">
              <div className="info-field-label">Date &amp; Time</div>
              <div className="info-field-box">
                <span className="info-field-icon">📅</span>
                {res.date}
              </div>
            </div>

            <div className="detail-row">
              <div className="info-field-label">Number of Guests</div>
              <div className="info-field-box">
                <span className="info-field-icon">👥</span>
                {res.guests} People
              </div>
            </div>

            <div className="detail-row">
              <div className="info-field-label">Customer Info</div>
              <div className="customer-fields">
                <div className="customer-input">
                  <span className="info-field-icon">👤</span>
                  <span>{res.customerName || "Full Name"}</span>
                </div>
                <div className="customer-input">
                  <span className="info-field-icon">📞</span>
                  <span>{res.customerPhone || "Phone Number"}</span>
                </div>
            </div>
            </div>

            <div className="detail-row" style={{ marginTop: 12 }}>
              <button
                className="change-status-btn"
                onClick={(e) => { e.stopPropagation(); onViewDetails(res.id); }}
                style={{ width: '100%' }}
              >
                🔍 Xem Chi Tiết
              </button>
            </div>
        </div>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminReservationPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [activeHall, setActiveHall] = useState<"right" | "left">("right");
  const [sideTab, setSideTab] = useState<"info" | "reservation">("info");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mappedHalls, setMappedHalls] = useState<any>(halls_config);
  const [tables, setTables] = useState<Table[]>([]);
  const [modalReservationId, setModalReservationId] = useState<string | null>(null);

  useEffect(() => {
    api.tables.getAll().then((res: any) => {
      if (Array.isArray(res)) {
        // Build flat tables array for selectedTable fallback
        const mappedTables = res.map((t: any, idx: number) => ({
          id: t.tableId,
          code: `T-${(idx + 1).toString().padStart(2, '0')}`,
          roomType: t.tableType?.name || "Normal Room",
          status: (t.tableStatus || "AVAILABLE").toLowerCase() as TableStatus,
          seats: t.maxSlot || 4
        }));
        setTables(mappedTables);

        // Map onto halls layout
        let tableIndex = 0;
        const newHalls = JSON.parse(JSON.stringify(halls_config));
        for (const hallKey of ['right', 'left']) {
           newHalls[hallKey].rows = newHalls[hallKey].rows.map((row: any[]) => 
             row.map((cell: any) => {
               if (!cell) return null;
               const realTable = res[tableIndex];
               if (realTable) {
                  tableIndex++;
                  return {
                     ...cell,
                     tableId: realTable.tableId,
                     code: cell.id,
                     status: (realTable.tableStatus || 'AVAILABLE').toLowerCase(),
                     roomType: realTable.tableType?.name || cell.roomType,
                     seats: realTable.maxSlot || cell.seats
                  };
               }
               return { ...cell };
             })
           );
        }
        setMappedHalls(newHalls);
      }
    }).catch(console.error);
  }, []);

  // For InfoPanel and Status changes
  const selectedTable = useMemo(() => {
    let found = null;
    for (const h of Object.values(mappedHalls) as any) {
      for (const row of h.rows) {
        for (const cell of row) {
          if (cell && cell.id === selectedId) found = cell;
        }
      }
    }
    return found;
  }, [mappedHalls, selectedId]);

  function handleTableClick(cellId: string) {
    setSelectedId(prev => prev === cellId ? null : cellId);
  }

  async function handleStatusChange(cellId: string, status: TableStatus) {
    const table = selectedTable as any;
    if (!table?.tableId) {
       alert("Bàn này chưa được đồng bộ từ CSDL, không thể đổi trạng thái.");
       return;
    }
    try {
      await api.tables.patch(table.tableId, { tableStatus: status.toUpperCase() });
      
      // Update mapped halls locally
      const newHalls = { ...mappedHalls };
      for (const hallKey of ['right', 'left']) {
         newHalls[hallKey].rows = newHalls[hallKey].rows.map((row: any[]) => 
           row.map((cell: any) => {
              if (cell && cell.id === cellId) {
                 return { ...cell, status };
              }
              return cell;
           })
         );
      }
      setMappedHalls(newHalls);

      // update flat tables
      setTables(prev => prev.map(t => t.id === table.tableId ? { ...t, status } : t));
    } catch (err) {
      console.error(err);
      alert("Lỗi khi cập nhật trạng thái bàn!");
    }
  }

  const hall = mappedHalls[activeHall];

  return (
    <div className="admin-page">
      <div className="reservation-page-body">
        {/* Top bar */}
        <header className="topbar">
          <div className="topbar-brand">
            <div className="topbar-title">Viet Admin</div>
          </div>

          <nav className="topbar-nav">
            <a
              className={`topbar-link ${location.pathname === "/admin/reservation" ? "active" : ""}`}
              onClick={() => navigate("/admin/reservation")}
            >
              Đặt bàn
            </a>
            <a
              className={`topbar-link ${location.pathname === "/admin/menu" ? "active" : ""}`}
              onClick={() => navigate("/admin/menu")}
            >
              Thực đơn
            </a>
            <a
              className={`topbar-link ${location.pathname === "/admin/storage" ? "active" : ""}`}
              onClick={() => navigate("/admin/storage")}
            >
              Nhà kho
            </a>
            <a
              className="topbar-link"
              onClick={() => navigate("/")}
              style={{ color: "#d97706", fontWeight: "bold" }}
            >
              🏠 Trang chủ
            </a>
          </nav>
        </header>

        {/* Main content */}
        <div className="reservation-content">
          {/* Left: Table Map */}
          <div className="table-map-section">
            <div className="hall-tabs">
              <button
                className={`hall-tab ${activeHall === "right" ? "active" : ""}`}
                onClick={() => setActiveHall("right")}
              >
                Right Main Hall
              </button>
              <button
                className={`hall-tab ${activeHall === "left" ? "active" : ""}`}
                onClick={() => setActiveHall("left")}
              >
                Left Main Hall
              </button>
            </div>

            <div className="floor-map" style={{ flex: 1 }}>
              <div className="floor-wall floor-wall-top"></div>
              <div className="floor-grid">
                {hall.rows.map((row: any[], rowIdx: number) => (
                  <div key={rowIdx} className="floor-row">
                    {row.map((cell, cellIdx) => {
                      if (!cell) return <div key={`empty-${cellIdx}`} className="table-cell empty" />;
                      return (
                        <TableIcon
                          key={cell.id}
                          table={cell}
                          isSelected={selectedId === cell.id}
                          onClick={() => handleTableClick(cell.id)}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>

            {/* Legend */}
            <div className="table-legend">
              <div className="legend-item"><div className="legend-dot available" />Available</div>
              <div className="legend-item"><div className="legend-dot occupied" />Occupied</div>
              <div className="legend-item"><div className="legend-dot unavailable" />Unavailable</div>
              <div className="legend-item"><div className="legend-dot selected" />Selected</div>
          </div>

          </div>

          {/* Right: Side Panel */}
          <div className="reservation-side-panel">
            <div className="side-tabs">
              <button
                className={`side-tab ${sideTab === "info" ? "active" : ""}`}
                onClick={() => setSideTab("info")}
              >
                Information
              </button>
              <button
                className={`side-tab ${sideTab === "reservation" ? "active" : ""}`}
                onClick={() => setSideTab("reservation")}
              >
                Reservation
              </button>
            </div>

            {sideTab === "info" ? (
              <InfoPanel
                selectedTable={selectedTable}
                tables={tables}
                onStatusChange={handleStatusChange}
              />
            ) : (
              <ReservationPanel onViewDetails={setModalReservationId} />
            )}
          </div>
      </div>
      </div>

      <BookingDetailModal
        reservationId={modalReservationId || ''}
        isOpen={!!modalReservationId}
        onClose={() => setModalReservationId(null)}
      />
      </div>

    </div>
  );
}
