import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/apiService';
import AdminIcon from './AdminIcon';
import { SkeletonRows } from './AdminSkeleton';
import './AdminManagement.css';

const ITEMS_PER_PAGE = 10;

const ORDER_STATUS_MAP = {
  PENDING: { label: 'Chờ xác nhận', color: '#b45309', bg: '#fef9ec' },
  PREPARE: { label: 'Đang chế biến', color: '#1d4ed8', bg: '#eff6ff' },
  AWAITING_PAYMENT: { label: 'Chờ thanh toán', color: '#7c3aed', bg: '#f5f3ff' },
  PAID: { label: 'Đã thanh toán', color: '#1b7f2a', bg: '#edf7ef' },
  CANCELLED: { label: 'Đã huỷ', color: '#b42318', bg: '#fff1f1' },
};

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

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <button
      title={copied ? 'Đã sao chép!' : 'Sao chép mã đơn hàng'}
      onClick={handleCopy}
      style={{
        background: copied ? '#edf7ef' : 'none',
        border: 'none',
        cursor: 'pointer',
        color: copied ? '#1b7f2a' : '#9ab0a0',
        padding: '2px 5px',
        borderRadius: 5,
        fontSize: 12,
        lineHeight: 1,
        transition: 'all 0.15s',
        flexShrink: 0,
      }}
    >
      {copied ? '✓' : '⎘'}
    </button>
  );
}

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
  const shortId = String(order.orderId || '').substring(0, 6).toUpperCase();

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
        <header style={{
          background: 'linear-gradient(135deg, #14351e 0%, #1b5e20 100%)',
          padding: '20px 24px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
        }}>
          <div>
            <h2 style={{ margin: 0, color: '#fff', fontSize: 18 }}>Chi tiết đơn hàng</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <span style={{ color: '#a5d6a7', fontSize: 13, fontFamily: 'monospace', fontWeight: 700 }}>
                #{shortId}
              </span>
              <span style={{ color: '#6a9e72', fontSize: 11, fontFamily: 'monospace' }}>
                {String(order.orderId || '').substring(6)}
              </span>
              <CopyButton text={order.orderId} />
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 8, color: '#fff', cursor: 'pointer', padding: '6px 10px', fontSize: 18 }}
          >✕</button>
        </header>

        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {[
              { label: 'Khách hàng', value: order.user?.displayName || order.userName || order.user?.userName || '—' },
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
  const [payFrom, setPayFrom] = useState('');
  const [payTo, setPayTo] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadOrders = async (currentPage = page) => {
    setLoading(true);
    setError('');
    try {
      const data = await api.orders.getAll(currentPage - 1, ITEMS_PER_PAGE, filterStatus, search, false, payFrom, payTo);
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
  }, [page, filterStatus, search, payFrom, payTo]);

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

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    const start = Math.max(1, Math.min(page - half, totalPages - maxButtons + 1));
    const end = Math.min(totalPages, start + maxButtons - 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  const firstVisible = totalElements === 0 ? 0 : (page - 1) * ITEMS_PER_PAGE + 1;
  const lastVisible = Math.min(page * ITEMS_PER_PAGE, totalElements);

  const hasDateFilter = payFrom || payTo;

  return (
    <main className="adm-page">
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

      {error && <div className="adm-alert">{error}</div>}

      <section className="adm-panel">
        {/* Status chip filter */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <button
            onClick={() => { setFilterStatus('ALL'); setPage(1); }}
            style={{
              padding: '5px 16px', borderRadius: 999, fontWeight: 700, fontSize: 12, cursor: 'pointer',
              border: filterStatus === 'ALL' ? '2px solid #14351e' : '1.5px solid #cde4d6',
              background: filterStatus === 'ALL' ? '#14351e' : '#fff',
              color: filterStatus === 'ALL' ? '#fff' : '#14351e',
              transition: 'all 0.15s',
            }}
          >
            Tất cả
          </button>
          {Object.entries(ORDER_STATUS_MAP).map(([k, v]) => (
            <button
              key={k}
              onClick={() => { setFilterStatus(k); setPage(1); }}
              style={{
                padding: '5px 16px', borderRadius: 999, fontWeight: 700, fontSize: 12, cursor: 'pointer',
                border: filterStatus === k ? `2px solid ${v.color}` : `1.5px solid ${v.color}55`,
                background: filterStatus === k ? v.bg : '#fff',
                color: v.color,
                transition: 'all 0.15s',
              }}
            >
              {v.label}
            </button>
          ))}
        </div>

        {/* Toolbar: search + date range */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>Danh sách đơn hàng</h2>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Date range filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#f8fbf9', borderRadius: 10, padding: '6px 12px', border: hasDateFilter ? '1.5px solid #4ade80' : '1.5px solid #e0ece4' }}>
              <span style={{ fontSize: 11, color: '#607368', fontWeight: 700, whiteSpace: 'nowrap' }}>Thời gian TT</span>
              <input
                type="date"
                value={payFrom}
                onChange={e => { setPayFrom(e.target.value); setPage(1); }}
                style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid #cde4d6', fontSize: 12, color: '#14351e', background: '#fff' }}
              />
              <span style={{ color: '#9ab0a0', fontSize: 12 }}>—</span>
              <input
                type="date"
                value={payTo}
                min={payFrom || undefined}
                onChange={e => { setPayTo(e.target.value); setPage(1); }}
                style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid #cde4d6', fontSize: 12, color: '#14351e', background: '#fff' }}
              />
              {hasDateFilter && (
                <button
                  title="Xoá bộ lọc ngày"
                  onClick={() => { setPayFrom(''); setPayTo(''); setPage(1); }}
                  style={{ background: 'none', border: 'none', color: '#b42318', cursor: 'pointer', fontSize: 14, padding: '0 2px', lineHeight: 1 }}
                >✕</button>
              )}
            </div>
            {/* Search */}
            <div className="adm-search" style={{ width: 260 }}>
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
          <table className="adm-table" style={{ minWidth: 1050, tableLayout: 'fixed', width: '100%' }}>
            <thead>
              <tr>
                <th style={{ width: 130, minWidth: 130 }}>Mã đơn hàng</th>
                <th style={{ width: 180, minWidth: 180 }}>Khách hàng</th>
                <th style={{ width: 70, minWidth: 70 }}>Bàn</th>
                <th style={{ width: 120, minWidth: 120 }}>Tổng tiền</th>
                <th style={{ width: 110, minWidth: 110 }}>Phương thức</th>
                <th style={{ width: 150, minWidth: 150 }}>Trạng thái</th>
                <th style={{ width: 145, minWidth: 145 }}>Thời gian TT</th>
                <th style={{ width: 80, minWidth: 80 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows rows={8} cols={8} />
              ) : orders.length === 0 ? (
                <tr><td colSpan="8" className="adm-empty">Không có đơn hàng nào.</td></tr>
              ) : orders.map(order => {
                const tables = (order.orderTables || [])
                  .map(ot => ot.table?.tableName || ot.table?.tableId || '—')
                  .join(', ') || '—';
                const shortId = String(order.orderId || '').substring(0, 6).toUpperCase();

                return (
                  <tr key={order.orderId}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ fontFamily: 'monospace', fontSize: 13, color: '#14351e', fontWeight: 700 }}>
                          #{shortId}
                        </span>
                        <CopyButton text={order.orderId} />
                      </div>
                    </td>
                    <td>
                      <div>
                        <strong style={{ color: '#14351e', fontSize: 13, display: 'block', lineHeight: 1.3 }}>
                          {order.user?.displayName || order.userName || order.user?.userName || '—'}
                        </strong>
                        {order.user?.email && (
                          <span style={{ fontSize: 11, color: '#607368', display: 'block', lineHeight: 1.3 }}>
                            {order.user.email}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span style={{ fontSize: 13, color: '#607368', fontWeight: 600 }}>{tables}</span>
                    </td>
                    <td>
                      <strong style={{ color: '#1b7f2a' }}>{formatMoney(order.totalPrice)}</strong>
                    </td>
                    <td>
                      {order.paymentMethod ? (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '2px 9px', borderRadius: 999, fontSize: 12, fontWeight: 700,
                          background: order.paymentMethod === 'MOMO' ? '#f5e6ff' : '#e8f5e9',
                          color: order.paymentMethod === 'MOMO' ? '#7c3aed' : '#1b7f2a',
                        }}>
                          {order.paymentMethod === 'MOMO' ? '💜 MoMo' : '💵 Tiền mặt'}
                        </span>
                      ) : <span style={{ color: '#aaa', fontSize: 12 }}>—</span>}
                    </td>
                    <td><StatusBadge status={order.orderStatus} /></td>
                    <td>
                      <span style={{ fontSize: 12, color: order.paymentTime ? '#14351e' : '#aaa' }}>
                        {order.paymentTime ? formatDate(order.paymentTime) : '—'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="adm-btn primary"
                        style={{ padding: '5px 12px', fontSize: 12, whiteSpace: 'nowrap' }}
                        onClick={() => handleViewDetails(order.orderId)}
                      >
                        Xem
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <footer className="adm-user-table-footer" style={{ marginTop: 16 }}>
          <span style={{ fontSize: 13, color: '#607368' }}>
            Hiển thị {firstVisible}–{lastVisible} / {totalElements.toLocaleString('vi-VN')} đơn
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
