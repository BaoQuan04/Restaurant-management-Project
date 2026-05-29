import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/apiService';
import AdminIcon from './AdminIcon';
import './AdminManagement.css';

const ITEMS_PER_PAGE = 10;

const ORDER_STATUS_MAP = {
  PENDING: { label: 'Chờ xác nhận', color: '#b45309', bg: '#fef9ec' },
  PREPARE: { label: 'Đang chế biến', color: '#1d4ed8', bg: '#eff6ff' },
  AWAITING_PAYMENT: { label: 'Chờ thanh toán', color: '#7c3aed', bg: '#f5f3ff' },
  PAID: { label: 'Đã thanh toán', color: '#1b7f2a', bg: '#edf7ef' },
  CANCELLED: { label: 'Đã huỷ', color: '#b42318', bg: '#fff1f1' },
};

// Những trạng thái có thể chuyển sang từ trạng thái hiện tại
const NEXT_STATUS = {
  PENDING: ['PREPARE', 'CANCELLED'],
  PREPARE: ['AWAITING_PAYMENT', 'CANCELLED'],
  AWAITING_PAYMENT: ['PAID', 'CANCELLED'],
  PAID: [],
  CANCELLED: [],
};

function formatMoney(amount) {
  if (amount == null) return '—';
  return Number(amount).toLocaleString('vi-VN') + ' ₫';
}

function formatDate(dt) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function StatusBadge({ status }) {
  const cfg = ORDER_STATUS_MAP[String(status).toUpperCase()] || { label: status, color: '#607368', bg: '#f4f7f5' };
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

// Modal xem chi tiết + đổi trạng thái đơn hàng
function OrderDetailModal({ order, onClose, onStatusChange }) {
  const [changing, setChanging] = useState(false);
  const nextStatuses = NEXT_STATUS[String(order.orderStatus).toUpperCase()] || [];

  const handleChange = async (newStatus) => {
    setChanging(true);
    try {
      await onStatusChange(order.orderId, newStatus);
      onClose();
    } catch (err) {
      alert('Lỗi: ' + err.message);
    } finally {
      setChanging(false);
    }
  };

  const tables = order.orderTables?.map(ot => ot.table?.tableName || ot.table?.tableId || '—').join(', ') || '—';
  const items = order.items || [];

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(14,32,20,0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 20,
      }}
      onClick={onClose}
    >
      <article
        style={{
          background: '#fff', borderRadius: 18, width: '100%', maxWidth: 640,
          boxShadow: '0 20px 60px rgba(0,0,0,0.22)',
          overflow: 'hidden',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <header style={{
          background: 'linear-gradient(135deg, #14351e 0%, #1b5e20 100%)',
          padding: '20px 24px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
        }}>
          <div>
            <h2 style={{ margin: 0, color: '#fff', fontSize: 18 }}>Chi tiết đơn hàng</h2>
            <p style={{ margin: '4px 0 0', color: '#a5d6a7', fontSize: 12, fontFamily: 'monospace' }}>
              #{String(order.orderId || '').substring(0, 16)}…
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 8, color: '#fff', cursor: 'pointer', padding: '6px 10px', fontSize: 18 }}
          >✕</button>
        </header>

        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Meta info */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {[
              { label: 'Khách hàng', value: order.userName || order.user?.userName || '—' },
              { label: 'Bàn', value: tables },
              { label: 'Tổng tiền', value: formatMoney(order.totalPrice) },
              { label: 'Trạng thái', value: <StatusBadge status={order.orderStatus} /> },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: '#f8fbf9', borderRadius: 10, padding: '10px 14px' }}>
                <div style={{ fontSize: 11, color: '#607368', fontWeight: 600, marginBottom: 4 }}>{label}</div>
                <div style={{ fontWeight: 700, color: '#14351e', fontSize: 14 }}>{value}</div>
              </div>
            ))}
          </div>

          {/* Items table */}
          <div>
            <h3 style={{ margin: '0 0 10px', fontSize: 14, color: '#14351e' }}>🍽️ Món đã gọi ({items.length})</h3>
            {items.length === 0 ? (
              <p style={{ color: '#607368', fontSize: 13 }}>Không có món nào.</p>
            ) : (
              <div style={{ border: '1px solid #e8f0eb', borderRadius: 10, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#f0f7f2' }}>
                      <th style={{ padding: '8px 12px', textAlign: 'left', color: '#4a6258', fontWeight: 700 }}>Món</th>
                      <th style={{ padding: '8px 12px', textAlign: 'center', color: '#4a6258', fontWeight: 700 }}>SL</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right', color: '#4a6258', fontWeight: 700 }}>Đơn giá</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right', color: '#4a6258', fontWeight: 700 }}>Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={item.orderItemId || idx} style={{ borderTop: '1px solid #e8f0eb' }}>
                        <td style={{ padding: '8px 12px', color: '#14351e', fontWeight: 600 }}>
                          {item.product?.name || '—'}
                          {item.note && <div style={{ fontSize: 11, color: '#607368', fontStyle: 'italic' }}>📝 {item.note}</div>}
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'center', color: '#14351e' }}>{item.quantity}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', color: '#607368' }}>{formatMoney(item.priceInPurchase)}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', color: '#1b7f2a', fontWeight: 700 }}>
                          {formatMoney((item.priceInPurchase || 0) * (item.quantity || 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Action buttons */}
          {nextStatuses.length > 0 && (
            <div>
              <h3 style={{ margin: '0 0 10px', fontSize: 14, color: '#14351e' }}>⚙️ Cập nhật trạng thái</h3>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {nextStatuses.map(s => {
                  const cfg = ORDER_STATUS_MAP[s] || {};
                  const isDanger = s === 'CANCELLED';
                  return (
                    <button
                      key={s}
                      disabled={changing}
                      onClick={() => handleChange(s)}
                      style={{
                        padding: '8px 18px', borderRadius: 8, fontWeight: 700, fontSize: 13,
                        border: `2px solid ${isDanger ? '#f87171' : '#4ade80'}`,
                        background: isDanger ? '#fff1f1' : '#edf7ef',
                        color: isDanger ? '#b42318' : '#1b5e20',
                        cursor: changing ? 'not-allowed' : 'pointer',
                        transition: 'all 0.15s',
                      }}
                    >
                      {changing ? '⏳' : cfg.label || s}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}

export default function AdminOrderManagement() {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadOrders = async (currentPage = page) => {
    setLoading(true);
    setError('');
    try {
      const data = await api.orders.getAll(currentPage - 1, ITEMS_PER_PAGE, filterStatus, search);
      setOrders(Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : []);
      setTotalPages(data?.totalPages ?? 1);
      setTotalElements(data?.totalElements ?? 0);
    } catch (err) {
      setError(err.message || 'Không tải được danh sách đơn hàng.');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders(page);
  }, [page, filterStatus, search]);

  const handleStatusChange = async (orderId, newStatus) => {
    await api.orders.changeStatus(orderId, newStatus);
    await loadOrders(page);
  };

  const handleViewDetails = async (orderId) => {
    try {
      const data = await api.orders.getById(orderId);
      setSelectedOrder(data);
    } catch (err) {
      setError(err.message || 'Lỗi tải chi tiết đơn hàng.');
    }
  };

  const filteredOrders = orders;

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    const start = Math.max(1, Math.min(page - half, totalPages - maxButtons + 1));
    const end = Math.min(totalPages, start + maxButtons - 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  const firstVisible = totalElements === 0 ? 0 : (page - 1) * ITEMS_PER_PAGE + 1;
  const lastVisible = Math.min(page * ITEMS_PER_PAGE, totalElements);

  // Stats
  const statCounts = useMemo(() => {
    const counts = {};
    Object.keys(ORDER_STATUS_MAP).forEach(k => { counts[k] = 0; });
    orders.forEach(o => {
      const s = String(o.orderStatus || '').toUpperCase();
      if (counts[s] !== undefined) counts[s]++;
    });
    return counts;
  }, [orders]);

  const totalRevenue = useMemo(() =>
    orders.filter(o => String(o.orderStatus).toUpperCase() === 'PAID')
      .reduce((sum, o) => sum + (o.totalPrice || 0), 0),
    [orders]
  );

  return (
    <main className="adm-page">
      {/* Header */}
      <section className="adm-menu-hero">
        <div>
          <h1 style={{ margin: '0 0 6px', fontSize: 28, color: '#14351e' }}>Quản lý đơn hàng</h1>
          <p style={{ margin: 0, color: '#6a7d70', fontWeight: 700 }}>Theo dõi và xử lý tất cả đơn hàng của khách hàng</p>
        </div>
        <button
          className="adm-btn primary"
          style={{ height: 42, padding: '0 20px' }}
          onClick={() => loadOrders(page)}
        >
          <AdminIcon name="refresh" size={16} /> Làm mới
        </button>
      </section>

      {/* Stats */}
      {/* <section style={{ display: 'flex', gap: 14, marginBottom: 24, flexWrap: 'wrap' }}>
        {[
          { icon: '📋', label: 'Tổng đơn', value: orders.length },
          { icon: '⏳', label: 'Chờ xác nhận', value: statCounts.PENDING || 0 },
          { icon: '🍳', label: 'Đang chế biến', value: statCounts.PREPARE || 0 },
          { icon: '💳', label: 'Chờ thanh toán', value: statCounts.AWAITING_PAYMENT || 0 },
          { icon: '✅', label: 'Đã thanh toán', value: statCounts.PAID || 0 },
          { icon: '💰', label: 'Doanh thu', value: formatMoney(totalRevenue) },
        ].map(stat => (
          <article key={stat.label} className="adm-user-stat-card" style={{ flex: '1 1 130px' }}>
            <span className="adm-user-stat-icon">{stat.icon}</span>
            <div>
              <span style={{ fontSize: 11 }}>{stat.label}</span>
              <strong>{stat.value}</strong>
            </div>
          </article>
        ))}
      </section> */}

      {error && <div className="adm-alert">{error}</div>}

      <section className="adm-panel">
        {/* Toolbar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>Danh sách đơn hàng</h2>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Status filter */}
            <select
              value={filterStatus}
              onChange={e => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
              style={{
                padding: '8px 12px', borderRadius: 8, border: '1.5px solid #cde4d6',
                fontSize: 13, color: '#14351e', background: '#fff', fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <option value="ALL">Tất cả trạng thái</option>
              {Object.entries(ORDER_STATUS_MAP).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            {/* Search */}
            <div className="adm-search" style={{ width: 280 }}>
              <span className="adm-search-icon"><AdminIcon name="search" /></span>
              <input
                value={search}
                onChange={e => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo khách hàng, bàn..."
              />
            </div>
          </div>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table" style={{ minWidth: 900 }}>
            <thead>
              <tr>
                <th style={{ width: 140 }}>Mã đơn hàng</th>
                <th>Khách hàng</th>
                <th>Bàn</th>
                <th style={{ width: 60 }}>Số món</th>
                <th>Tổng tiền</th>
                <th>Trạng thái</th>
                <th style={{ width: 100 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="adm-empty">Đang tải dữ liệu...</td></tr>
              ) : filteredOrders.length === 0 ? (
                <tr><td colSpan="7" className="adm-empty">Không có đơn hàng nào.</td></tr>
              ) : filteredOrders.map(order => {
                const tables = (order.orderTables || [])
                  .map(ot => ot.table?.tableName || ot.table?.tableId || '—')
                  .join(', ') || '—';
                const itemCount = (order.items || []).length;
                const status = String(order.orderStatus || '').toUpperCase();
                const canAct = NEXT_STATUS[status]?.length > 0;

                return (
                  <tr key={order.orderId}>
                    <td>
                      <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#4a6258' }}>
                        {String(order.orderId || '').substring(0, 8)}…
                      </span>
                    </td>
                    <td>
                      <strong style={{ color: '#14351e', fontSize: 13 }}>
                        {order.userName || order.user?.userName || '—'}
                      </strong>
                    </td>
                    <td>
                      <span style={{ fontSize: 13, color: '#607368', fontWeight: 600 }}>🪑 {tables}</span>
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 700, color: '#14351e' }}>
                      {itemCount > 0 ? itemCount : '...'}
                    </td>
                    <td>
                      <strong style={{ color: '#1b7f2a' }}>{formatMoney(order.totalPrice)}</strong>
                    </td>
                    <td><StatusBadge status={order.orderStatus} /></td>
                    <td>
                      <button
                        className="adm-btn primary"
                        style={{ padding: '5px 12px', fontSize: 12 }}
                        onClick={() => handleViewDetails(order.orderId)}
                      >
                        {canAct ? '✏️ Xử lý' : '👁 Xem'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <footer className="adm-user-table-footer" style={{ marginTop: 16 }}>
          <span style={{ fontSize: 13, color: '#607368' }}>
            Hiển thị {firstVisible}–{lastVisible} / {filteredOrders.length.toLocaleString('vi-VN')} đơn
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

      {/* Detail Modal */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={handleStatusChange}
        />
      )}
    </main>
  );
}
