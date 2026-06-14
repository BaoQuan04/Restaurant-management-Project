import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/apiService';
import AdminIcon from './AdminIcon';
import { SkeletonRows } from './AdminSkeleton';
import './AdminManagement.css';

const ITEMS_PER_PAGE = 10;

const STATUS_CONFIG = {
  PENDING:   { label: 'Chờ xác nhận', color: '#e07a1c', bg: '#fff3e0' },
  CONFIRMED: { label: 'Đã xác nhận',  color: '#0077cc', bg: '#e3f0fb' },
  ARRIVED:   { label: 'Đang phục vụ', color: '#7c3aed', bg: '#f3e8ff' },
  COMPLETED: { label: 'Hoàn thành',   color: '#3a8b46', bg: '#e8f5e9' },
  CANCELLED: { label: 'Đã hủy',       color: '#9ca3af', bg: '#f3f4f6' },
  NO_SHOW:   { label: 'Không đến',    color: '#dc2626', bg: '#fee2e2' },
};

const STATUS_OPTIONS = [
  { value: '',          label: 'Tất cả trạng thái' },
  { value: 'PENDING',   label: 'Chờ xác nhận' },
  { value: 'CONFIRMED', label: 'Đã xác nhận' },
  { value: 'ARRIVED',   label: 'Đang phục vụ' },
  { value: 'COMPLETED', label: 'Hoàn thành' },
  { value: 'CANCELLED', label: 'Đã hủy' },
  { value: 'NO_SHOW',   label: 'Không đến' },
];

function formatDateOnly(dt) {
  if (!dt) return 'Không Có';
  return new Date(dt).toLocaleDateString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

function formatTimeOnly(dt) {
  if (!dt) return 'Không Có';
  return new Date(dt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[String(status).toUpperCase()] ?? { label: status, color: '#607368', bg: '#f4f7f5' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '3px 10px', borderRadius: 999,
      background: cfg.bg, color: cfg.color,
      fontWeight: 800, fontSize: 12,
    }}>
      <i style={{ width: 6, height: 6, borderRadius: '50%', background: cfg.color, display: 'inline-block' }} />
      {cfg.label}
    </span>
  );
}

function getTableNames(reservation) {
  return (reservation?.reservationTables || [])
    .map(rt => rt.table?.tableName)
    .filter(Boolean)
    .join(', ') || 'Không Có';
}

function CopyIdButton({ id }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };
  return (
    <button
      title={copied ? 'Đã sao chép!' : 'Sao chép ID'}
      onClick={handleCopy}
      style={{
        background: 'none', border: 'none', cursor: 'pointer',
        padding: '0 2px', color: copied ? '#3a8b46' : '#9ca3af',
        fontSize: 13, lineHeight: 1, flexShrink: 0,
        transition: 'color 0.15s',
      }}
    >
      {copied ? '✓' : '⎘'}
    </button>
  );
}

export default function AdminTransactionManagement() {
  const [reservations, setReservations]   = useState([]);
  const [page, setPage]                   = useState(1);
  const [totalPages, setTotalPages]       = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState('');
  const [search, setSearch]               = useState('');
  const [statusFilter, setStatusFilter]   = useState('');
  const [dateFrom, setDateFrom]           = useState('');
  const [dateTo, setDateTo]               = useState('');

  const loadReservations = async (currentPage = page) => {
    setLoading(true);
    setError('');
    try {
      const response = await api.reservations.getAll(currentPage - 1, ITEMS_PER_PAGE, 'createdAt,desc');
      const content = response?.content ?? (Array.isArray(response) ? response : []);
      // Đảm bảo mới nhất lên đầu dù BE sort thế nào
      const sorted = [...content].sort((a, b) => {
        const da = new Date(a.createdAt || a.startTime || a.reservedDate || 0);
        const db = new Date(b.createdAt || b.startTime || b.reservedDate || 0);
        return db - da;
      });
      setReservations(sorted);
      setTotalPages(response?.totalPages ?? 1);
      setTotalElements(response?.totalElements ?? content.length);
    } catch (err) {
      setError(err.message || 'Không tải được lịch sử đặt bàn.');
      setReservations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadReservations(page); }, [page]);
  useEffect(() => { setPage(1); }, [search, statusFilter, dateFrom, dateTo]);

  const filteredReservations = useMemo(() => {
    let list = reservations;

    if (statusFilter) {
      list = list.filter(r => r.reservationStatus === statusFilter);
    }

    if (dateFrom) {
      const from = new Date(dateFrom);
      from.setHours(0, 0, 0, 0);
      list = list.filter(r => {
        const d = new Date(r.startTime || r.reservedDate);
        return !isNaN(d) && d >= from;
      });
    }

    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      list = list.filter(r => {
        const d = new Date(r.startTime || r.reservedDate);
        return !isNaN(d) && d <= to;
      });
    }

    const kw = search.trim().toLowerCase();
    if (!kw) return list;
    return list.filter(r =>
      String(r.reservationId || '').toLowerCase().includes(kw) ||
      (r.user?.displayName || '').toLowerCase().includes(kw) ||
      (r.user?.userName || '').toLowerCase().includes(kw) ||
      (r.user?.phone || '').includes(kw) ||
      getTableNames(r).toLowerCase().includes(kw) ||
      (r.note || '').toLowerCase().includes(kw)
    );
  }, [reservations, search, statusFilter, dateFrom, dateTo]);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    const start = Math.max(1, Math.min(page - half, totalPages - maxButtons + 1));
    const end = Math.min(totalPages, start + maxButtons - 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  const firstVisible = totalElements === 0 ? 0 : (page - 1) * ITEMS_PER_PAGE + 1;
  const lastVisible  = Math.min(page * ITEMS_PER_PAGE, totalElements);

  const statusCounts = useMemo(() => {
    const counts = {};
    reservations.forEach(r => {
      counts[r.reservationStatus] = (counts[r.reservationStatus] || 0) + 1;
    });
    return counts;
  }, [reservations]);

  return (
    <main className="adm-page">
      {error && <div className="adm-alert">{error}</div>}

      <section className="adm-panel">
        {/* Toolbar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>Lịch sử đặt bàn</h2>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {/* Date range filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 13, color: '#607368', whiteSpace: 'nowrap' }}>Từ ngày</span>
              <input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                style={{
                  padding: '5px 10px', borderRadius: 8,
                  border: '1.5px solid #d1d5db', fontSize: 13,
                  color: '#1a2e1a', background: '#fff', cursor: 'pointer',
                }}
              />
              <span style={{ fontSize: 13, color: '#607368', whiteSpace: 'nowrap' }}>đến ngày</span>
              <input
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                min={dateFrom || undefined}
                style={{
                  padding: '5px 10px', borderRadius: 8,
                  border: '1.5px solid #d1d5db', fontSize: 13,
                  color: '#1a2e1a', background: '#fff', cursor: 'pointer',
                }}
              />
              {(dateFrom || dateTo) && (
                <button
                  onClick={() => { setDateFrom(''); setDateTo(''); }}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    fontSize: 13, color: '#9ca3af', padding: '0 2px',
                  }}
                  title="Xóa bộ lọc ngày"
                >✕</button>
              )}
            </div>

            <div className="adm-search" style={{ width: 280 }}>
              <span className="adm-search-icon"><AdminIcon name="search" /></span>
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Tên, SĐT, bàn hoặc mã đặt bàn"
              />
            </div>

            <button
              className="adm-btn secondary"
              style={{ height: 38, padding: '0 14px', display: 'flex', alignItems: 'center', gap: 6 }}
              onClick={() => loadReservations(page)}
            >
              <AdminIcon name="refresh" size={15} /> Làm mới
            </button>
          </div>
        </div>

        {/* Status filter chips */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
          <button
            onClick={() => setStatusFilter('')}
            style={{
              padding: '3px 12px', borderRadius: 999, cursor: 'pointer',
              border: statusFilter === '' ? '1.5px solid #14351e' : '1.5px solid #d1d5db',
              background: statusFilter === '' ? '#14351e' : '#f9fafb',
              color: statusFilter === '' ? '#fff' : '#374151',
              fontWeight: 700, fontSize: 12,
              transition: 'all 0.15s',
            }}
          >
            Tất cả
          </button>
          {STATUS_OPTIONS.filter(o => o.value).map(opt => {
            const cnt = statusCounts[opt.value] ?? 0;
            const cfg = STATUS_CONFIG[opt.value];
            const isActive = statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => setStatusFilter(isActive ? '' : opt.value)}
                style={{
                  padding: '3px 12px', borderRadius: 999, cursor: 'pointer',
                  border: isActive ? `1.5px solid ${cfg.color}` : '1.5px solid transparent',
                  background: isActive ? cfg.color : cfg.bg,
                  color: isActive ? '#fff' : cfg.color,
                  fontWeight: 700, fontSize: 12,
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  transition: 'all 0.15s',
                }}
              >
                {opt.label}
                {cnt > 0 && (
                  <span style={{
                    background: isActive ? 'rgba(255,255,255,0.3)' : cfg.color,
                    color: isActive ? cfg.color : '#fff',
                    borderRadius: 999, padding: '0 6px', fontSize: 11, fontWeight: 800,
                  }}>{cnt}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table" style={{ minWidth: 960 }}>
            <thead>
              <tr>
                <th style={{ width: 100 }}>Mã đặt bàn</th>
                <th>Khách hàng</th>
                <th style={{ width: 115 }}>Số điện thoại</th>
                <th style={{ width: 90 }}>Bàn</th>
                <th style={{ width: 55, textAlign: 'center' }}>Khách</th>
                <th style={{ width: 105 }}>Ngày đặt</th>
                <th style={{ width: 125 }}>Giờ nhận – trả</th>
                <th style={{ width: 145 }}>Trạng thái</th>
                <th>Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows rows={8} cols={9} />
              ) : filteredReservations.length === 0 ? (
                <tr><td colSpan="9" className="adm-empty">Không có lịch sử đặt bàn nào.</td></tr>
              ) : filteredReservations.map(r => (
                <tr key={r.reservationId}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <span
                        title={r.reservationId}
                        style={{ fontFamily: 'monospace', fontSize: 12, color: '#4a6258' }}
                      >
                        {String(r.reservationId || '').substring(0, 6)}…
                      </span>
                      <CopyIdButton id={r.reservationId} />
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <strong style={{ color: '#14351e', fontSize: 13 }}>{r.user?.displayName || 'Không Có'}</strong>
                      <span style={{ fontSize: 11, color: '#9ca3af' }}>{r.user?.userName || ''}</span>
                    </div>
                  </td>
                  <td style={{ fontSize: 13, color: '#607368' }}>{r.user?.phone || 'Không Có'}</td>
                  <td>
                    <span style={{ fontWeight: 700, fontSize: 13, color: '#14351e' }}>
                      {getTableNames(r)}
                    </span>
                  </td>
                  <td style={{ textAlign: 'center', fontSize: 13, color: '#374151' }}>
                    {r.numberOfGuests ?? 'Không Có'}
                  </td>
                  <td style={{ fontSize: 13, color: '#607368' }}>
                    {formatDateOnly(r.startTime || r.reservedDate)}
                  </td>
                  <td style={{ fontSize: 12, color: '#607368', whiteSpace: 'nowrap' }}>
                    {formatTimeOnly(r.startTime)} – {formatTimeOnly(r.endTime)}
                  </td>
                  <td><StatusBadge status={r.reservationStatus} /></td>
                  <td
                    title={r.note || ''}
                    style={{
                      fontSize: 12, color: '#607368', maxWidth: 180,
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}
                  >
                    {r.note || 'Không Có'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <footer className="adm-user-table-footer" style={{ marginTop: 16 }}>
          <span style={{ fontSize: 13, color: '#607368' }}>
            Hiển thị {firstVisible}–{lastVisible} / {totalElements.toLocaleString('vi-VN')} đặt bàn
          </span>
          <div className="adm-pagination">
            <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>‹</button>
            {pageNumbers.map(num => (
              <button
                key={num}
                type="button"
                className={page === num ? 'active' : ''}
                onClick={() => setPage(num)}
              >
                {num}
              </button>
            ))}
            {totalPages > pageNumbers[pageNumbers.length - 1] && (
              <>
                <span>...</span>
                <button type="button" onClick={() => setPage(totalPages)}>{totalPages}</button>
              </>
            )}
            <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>›</button>
          </div>
        </footer>
      </section>
    </main>
  );
}
