import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/apiService';
import AdminIcon from './AdminIcon';
import './AdminManagement.css';

const ITEMS_PER_PAGE = 10;

const STATUS_MAP = {
  SUCCESS: { label: 'Thành công', color: '#1b7f2a', bg: '#edf7ef' },
  PENDING: { label: 'Chờ xử lý', color: '#b45309', bg: '#fef9ec' },
  FAILED: { label: 'Thất bại', color: '#b42318', bg: '#fff1f1' },
};

const METHOD_MAP = {
  MOMO: { label: 'MoMo', icon: '' },
  CASH: { label: 'Tiền mặt', icon: '' },
  CARD: { label: 'Thẻ', icon: '' },
};

function formatDate(dt) {
  if (!dt) return '—';
  const d = new Date(dt);
  return d.toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function formatMoney(amount) {
  if (amount == null) return '—';
  return Number(amount).toLocaleString('vi-VN') + ' ₫';
}

function StatusBadge({ status }) {
  const cfg = STATUS_MAP[String(status).toUpperCase()] || { label: status, color: '#607368', bg: '#f4f7f5' };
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

function MethodBadge({ method }) {
  const cfg = METHOD_MAP[String(method).toUpperCase()] || { label: method, icon: '💳' };
  return (
    <span style={{ fontSize: 13, fontWeight: 700 }}>{cfg.icon} {cfg.label}</span>
  );
}

export default function AdminTransactionManagement() {
  const [transactions, setTransactions] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const loadTransactions = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.transactions.getAll(0, 10000);
      setTransactions(response?.content ?? []);
    } catch (err) {
      setError(err.message || 'Không tải được danh sách giao dịch.');
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, []);

  const filteredTransactions = useMemo(() => {
    const kw = search.trim().toLowerCase();
    if (!kw) return transactions;
    return transactions.filter(tx =>
      String(tx.transactionId || '').toLowerCase().includes(kw) ||
      String(tx.orderId || '').toLowerCase().includes(kw) ||
      String(tx.userId || '').toLowerCase().includes(kw) ||
      String(tx.userName || '').toLowerCase().includes(kw) ||
      String(tx.transactionStatus || '').toLowerCase().includes(kw) ||
      String(tx.paymentMethod || '').toLowerCase().includes(kw)
    );
  }, [transactions, search]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE));

  const pagedTransactions = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredTransactions.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredTransactions, page, totalPages]);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    const start = Math.max(1, Math.min(page - half, totalPages - maxButtons + 1));
    const end = Math.min(totalPages, start + maxButtons - 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (page > totalPages && totalPages > 0) setPage(totalPages);
  }, [page, totalPages]);

  const firstVisible = filteredTransactions.length === 0 ? 0 : (page - 1) * ITEMS_PER_PAGE + 1;
  const lastVisible = Math.min(page * ITEMS_PER_PAGE, filteredTransactions.length);

  const successTotal = useMemo(() =>
    transactions
      .filter(tx => String(tx.transactionStatus).toUpperCase() === 'SUCCESS')
      .reduce((sum, tx) => sum + (tx.amount || 0), 0),
    [transactions]
  );

  return (
    <main className="adm-page">
      {/* Header */}
      <section className="adm-menu-hero">
        <div>
          <h1 style={{ margin: '0 0 6px', fontSize: 28, color: '#14351e' }}>Quản lý giao dịch</h1>
          <p style={{ margin: 0, color: '#6a7d70', fontWeight: 700 }}>Theo dõi lịch sử thanh toán toàn hệ thống</p>
        </div>
        <button
          className="adm-btn primary"
          style={{ height: 42, padding: '0 20px' }}
          onClick={() => loadTransactions(page)}
        >
          <AdminIcon name="refresh" size={16} /> Làm mới
        </button>
      </section>

      {/* Stats */}
      <section style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
        {[
          { icon: '🧾', label: 'Tổng giao dịch', value: filteredTransactions.length },
          { icon: '✅', label: 'Giao dịch thành công', value: filteredTransactions.filter(tx => String(tx.transactionStatus).toUpperCase() === 'SUCCESS').length },
          { icon: '💰', label: 'Tổng doanh thu', value: formatMoney(successTotal) },
          { icon: '🔢', label: 'Tổng toàn hệ thống', value: transactions.length.toLocaleString('vi-VN') + ' GD' },
        ].map(stat => (
          <article key={stat.label} className="adm-user-stat-card" style={{ flex: 1 }}>
            <span className="adm-user-stat-icon">{stat.icon}</span>
            <div>
              <span style={{ fontSize: 12 }}>{stat.label}</span>
              <strong>{stat.value}</strong>
            </div>
          </article>
        ))}
      </section>

      {error && <div className="adm-alert">{error}</div>}

      <section className="adm-panel">
        {/* Search */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>Danh sách giao dịch</h2>
          <div className="adm-search" style={{ width: 320 }}>
            <span className="adm-search-icon"><AdminIcon name="search" /></span>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Tìm kiếm tên người dùng"
            />
          </div>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table" style={{ minWidth: 900 }}>
            <thead>
              <tr>
                <th style={{ width: 140 }}>Mã giao dịch</th>
                <th style={{ width: 140 }}>Mã đơn hàng</th>
                <th>Người dùng</th>
                <th>Số tiền</th>
                <th>Phương thức</th>
                <th>Trạng thái</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="adm-empty">Đang tải dữ liệu...</td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan="7" className="adm-empty">Không có giao dịch nào.</td>
                </tr>
              ) : pagedTransactions.map(tx => (
                <tr key={tx.transactionId}>
                  <td>
                    <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#4a6258' }}>
                      {String(tx.transactionId || '').substring(0, 8)}…
                    </span>
                  </td>
                  <td>
                    <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#4a6258' }}>
                      {String(tx.orderId || '—').substring(0, 8)}…
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <strong style={{ color: '#14351e', fontSize: 13 }}>{tx.userName || '—'}</strong>
                    </div>
                  </td>
                  <td>
                    <strong style={{ color: '#1b7f2a' }}>{formatMoney(tx.amount)}</strong>
                  </td>
                  <td><MethodBadge method={tx.paymentMethod} /></td>
                  <td><StatusBadge status={tx.transactionStatus} /></td>
                  <td style={{ fontSize: 13, color: '#607368' }}>{formatDate(tx.paymentTime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <footer className="adm-user-table-footer" style={{ marginTop: 16 }}>
          <span style={{ fontSize: 13, color: '#607368' }}>
            Đang hiển thị {firstVisible}–{lastVisible} trên {filteredTransactions.length.toLocaleString('vi-VN')} giao dịch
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
