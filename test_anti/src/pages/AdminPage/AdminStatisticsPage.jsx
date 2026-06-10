import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../../services/apiService';
import './AdminStatisticsPage.css';

const MONTH_LABELS = ['T1','T2','T3','T4','T5','T6','T7','T8','T9','T10','T11','T12'];

function fmt(n) {
  if (!n) return '0 ₫';
  return Number(n).toLocaleString('vi-VN') + ' ₫';
}

function fmtShort(n) {
  if (!n) return '0';
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1) + 'B';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(0) + 'K';
  return String(Math.round(n));
}

async function fetchAllPages(fetchFn, size = 300) {
  const first = await fetchFn(0, size);
  const content = first?.content ?? (Array.isArray(first) ? first : []);
  const totalPages = first?.totalPages ?? 1;
  if (totalPages <= 1) return content;
  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      fetchFn(i + 1, size).then(r => r?.content ?? [])
    )
  );
  return [...content, ...rest.flat()];
}

// Bar chart dùng CSS thuần
function BarChart({ data, height = 200, barColor }) {
  if (!data || data.length === 0)
    return <p className="st-empty">Không có dữ liệu</p>;

  const values = data.map(d => d.value);
  const maxVal = Math.max(...values, 1);

  return (
    <div className="st-bar-chart" style={{ height }}>
      {data.map((d, i) => {
        const pct = maxVal > 0 ? (d.value / maxVal) * 100 : 0;
        const isCurrentMonth = d.isCurrent;
        return (
          <div key={i} className={`st-bar-col${isCurrentMonth ? ' current' : ''}`}>
            <div className="st-bar-val">{d.value > 0 ? fmtShort(d.value) : ''}</div>
            <div className="st-bar-body">
              <div
                className="st-bar-fill"
                style={{
                  height: `${Math.max(pct, d.value > 0 ? 3 : 0)}%`,
                  ...(barColor ? { background: barColor } : {}),
                }}
              />
            </div>
            <div className="st-bar-label">{d.label}</div>
          </div>
        );
      })}
    </div>
  );
}

// Biểu đồ khung giờ (6h–23h) — dùng explicit pixel height để bars luôn hiện đúng
function HourChart({ hourData, barColor }) {
  const slots = Array.from({ length: 18 }, (_, i) => ({
    h: i + 6,
    val: hourData[i + 6] || 0,
  }));
  const maxVal = Math.max(...slots.map(s => s.val), 1);

  return (
    <div className="st-hc">
      {slots.map(({ h, val }) => (
        <div key={h} className="st-hc-col" title={`${h}:00 — ${val} lần`}>
          <span className="st-hc-val">{val > 0 ? val : ''}</span>
          <div className="st-hc-track">
            <div
              className="st-hc-bar"
              style={{
                height: `${Math.max((val / maxVal) * 100, val > 0 ? 3 : 0)}%`,
                background: barColor,
              }}
            />
          </div>
          <span className="st-hc-lbl">{h % 3 === 0 ? `${h}h` : ''}</span>
        </div>
      ))}
    </div>
  );
}

// Biểu đồ theo ngày trong tháng
function DayChart({ dayData, daysInMonth, barColor }) {
  const slots = Array.from({ length: daysInMonth }, (_, i) => ({
    d: i + 1,
    val: dayData[i + 1] || 0,
  }));
  const maxVal = Math.max(...slots.map(s => s.val), 1);

  return (
    <div className="st-hc">
      {slots.map(({ d, val }) => (
        <div key={d} className="st-hc-col" title={`Ngày ${d} — ${val} lần`}>
          <span className="st-hc-val">{val > 0 ? val : ''}</span>
          <div className="st-hc-track">
            <div
              className="st-hc-bar"
              style={{
                height: `${Math.max((val / maxVal) * 100, val > 0 ? 3 : 0)}%`,
                background: barColor,
              }}
            />
          </div>
          <span className="st-hc-lbl">{d === 1 || d % 5 === 0 ? String(d) : ''}</span>
        </div>
      ))}
    </div>
  );
}

// Donut / Pie chart dùng SVG
function DonutChart({ slices, size = 140 }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  if (total === 0) return <p className="st-empty">Không có dữ liệu</p>;

  const r = 54;
  const cx = size / 2;
  const cy = size / 2;
  let cumAngle = -Math.PI / 2;

  const paths = slices.map((slice, i) => {
    if (slice.value === 0) return null;
    const angle = (slice.value / total) * Math.PI * 2;
    const x1 = cx + r * Math.cos(cumAngle);
    const y1 = cy + r * Math.sin(cumAngle);
    cumAngle += angle;
    const x2 = cx + r * Math.cos(cumAngle);
    const y2 = cy + r * Math.sin(cumAngle);
    const largeArc = angle > Math.PI ? 1 : 0;
    const d = `M${cx},${cy} L${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${largeArc},1 ${x2.toFixed(2)},${y2.toFixed(2)} Z`;
    return <path key={i} d={d} fill={slice.color} />;
  });

  return (
    <div className="st-pie-wrap">
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        {paths}
        <circle cx={cx} cy={cy} r={r * 0.52} fill="white" />
        <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize="13" fontWeight="800" fill="#14351e">
          {total}
        </text>
      </svg>
      <div className="st-pie-legend">
        {slices.map((s, i) => (
          <div key={i} className="st-pie-item">
            <span className="st-pie-dot" style={{ background: s.color }} />
            <span className="st-pie-name">{s.label}</span>
            <span className="st-pie-pct" style={{ color: s.color }}>
              {total > 0 ? Math.round((s.value / total) * 100) : 0}%
            </span>
            <span className="st-pie-count">({s.value})</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Card tổng quan
function OverviewCard({ label, value, icon, color, sub, trend }) {
  return (
    <div className="st-card">
      <div className="st-card-icon" style={{ background: color + '1a', color }}>
        {icon}
      </div>
      <div className="st-card-body">
        <p className="st-card-label">{label}</p>
        <p className="st-card-value" style={{ color }}>{value}</p>
        <p className="st-card-sub">{sub}</p>
      </div>
    </div>
  );
}

export default function AdminStatisticsPage() {
  const now = new Date();
  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [allOrders, allReservations, allProducts] = await Promise.all([
          fetchAllPages((p, s) => api.orders.getAll(p, s, '', '', true), 300),
          fetchAllPages((p, s) => api.reservations.getAll(p, s), 300),
          api.products.getAll().then(r => Array.isArray(r) ? r : []),
        ]);
        if (!cancelled) {
          setOrders(allOrders);
          setReservations(allReservations);
          setProducts(allProducts);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const stats = useMemo(() => {
    const inMonth = (dateStr) => {
      if (!dateStr) return false;
      const d = new Date(dateStr);
      return d.getMonth() + 1 === selectedMonth && d.getFullYear() === selectedYear;
    };

    const monthOrders = orders.filter(o => inMonth(o.createdAt));
    const paidAll = orders.filter(o => o.orderStatus === 'PAID');
    const paidMonth = monthOrders.filter(o => o.orderStatus === 'PAID');

    // Doanh thu 12 tháng gần nhất
    const monthlyRevenue = Array.from({ length: 12 }, (_, i) => {
      let m = selectedMonth - 11 + i;
      let y = selectedYear;
      while (m <= 0) { m += 12; y--; }
      const rev = paidAll
        .filter(o => {
          const d = new Date(o.createdAt || 0);
          return d.getMonth() + 1 === m && d.getFullYear() === y;
        })
        .reduce((s, o) => s + (o.totalPrice || 0), 0);
      return {
        label: MONTH_LABELS[m - 1],
        value: rev,
        month: m,
        year: y,
        isCurrent: m === selectedMonth && y === selectedYear,
      };
    });

    // Top 5 món bán chạy (tháng đã chọn, chỉ PAID)
    const dishMap = {};
    paidMonth.forEach(order => {
      (order.items || []).forEach(item => {
        const pid = item.product?.productId || item.productId || item.product?.id;
        const name = item.product?.name || item.product?.productName || item.productName || 'Không tên';
        if (!pid) return;
        const image = item.product?.imageUrl || item.product?.image || null;
        if (!dishMap[pid]) dishMap[pid] = { name, image, qty: 0, revenue: 0, orders: new Set() };
        dishMap[pid].qty += item.quantity || 0;
        dishMap[pid].revenue += (item.priceInPurchase || 0) * (item.quantity || 0);
        dishMap[pid].orders.add(order.orderId);
      });
    });
    const topDishes = Object.values(dishMap)
      .map(d => ({ ...d, orders: d.orders.size }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    // Top 10 món bán chậm nhất (kể cả 0 lần bán trong tháng)
    const slowDishes = products
      .filter(p => (p.status || '').toUpperCase() !== 'INACTIVE')
      .map(p => {
        const pid = p.productId;
        const d = dishMap[pid];
        return {
          name: p.name || p.productName || 'Không tên',
          image: p.imageUrl || p.image || null,
          qty: d ? d.qty : 0,
          revenue: d ? d.revenue : 0,
        };
      })
      .sort((a, b) => a.qty - b.qty)
      .slice(0, 5);

    // Trạng thái đơn hàng tháng này
    const statusCount = { PENDING: 0, PREPARE: 0, AWAITING_PAYMENT: 0, PAID: 0, CANCELLED: 0 };
    monthOrders.forEach(o => {
      const s = (o.orderStatus || '').toUpperCase();
      if (s in statusCount) statusCount[s]++;
    });

    // Phương thức thanh toán (PAID tháng này)
    const payMap = { CASH: 0, MOMO: 0 };
    paidMonth.forEach(o => {
      const m = (o.paymentMethod || '').toUpperCase();
      if (m === 'CASH') payMap.CASH++;
      else if (m === 'MOMO') payMap.MOMO++;
    });

    // Reservation tháng này (theo reservedDate)
    const monthRes = reservations.filter(r => inMonth(r.reservedDate || r.createdAt));
    const resStatus = { PENDING: 0, CONFIRMED: 0, ARRIVED: 0, COMPLETED: 0, CANCELLED: 0, NO_SHOW: 0 };
    monthRes.forEach(r => {
      const s = (r.reservationStatus || '').toUpperCase();
      if (s in resStatus) resStatus[s]++;
    });
    const totalGuests = monthRes
      .filter(r => ['ARRIVED', 'COMPLETED'].includes((r.reservationStatus || '').toUpperCase()))
      .reduce((s, r) => s + (r.numberOfGuests || 0), 0);

    // Doanh thu tháng trước để tính tăng trưởng
    let prevM = selectedMonth - 1, prevY = selectedYear;
    if (prevM === 0) { prevM = 12; prevY--; }
    const prevRevenue = paidAll
      .filter(o => {
        const d = new Date(o.createdAt || 0);
        return d.getMonth() + 1 === prevM && d.getFullYear() === prevY;
      })
      .reduce((s, o) => s + (o.totalPrice || 0), 0);

    const revenue = paidMonth.reduce((s, o) => s + (o.totalPrice || 0), 0);
    const revenueGrowth = prevRevenue > 0
      ? Math.round(((revenue - prevRevenue) / prevRevenue) * 100)
      : null;

    // Phân tích khung giờ đặt bàn (theo startTime)
    const resByHour = Array(24).fill(0);
    monthRes.forEach(r => {
      if (!r.startTime) return;
      resByHour[new Date(r.startTime).getHours()]++;
    });

    // Phân tích khung giờ đặt order (theo createdAt)
    const ordersByHour = Array(24).fill(0);
    monthOrders.forEach(o => {
      if (!o.createdAt) return;
      ordersByHour[new Date(o.createdAt).getHours()]++;
    });

    // Phân tích theo ngày trong tháng
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const resByDay = Array(daysInMonth + 1).fill(0);
    monthRes.forEach(r => {
      const date = r.reservedDate || r.startTime;
      if (!date) return;
      const d = new Date(date).getDate();
      if (d >= 1 && d <= daysInMonth) resByDay[d]++;
    });
    const ordersByDay = Array(daysInMonth + 1).fill(0);
    monthOrders.forEach(o => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt).getDate();
      if (d >= 1 && d <= daysInMonth) ordersByDay[d]++;
    });

    return {
      revenue,
      revenueGrowth,
      totalOrders: monthOrders.length,
      paidOrders: paidMonth.length,
      cancelledOrders: statusCount.CANCELLED,
      totalReservations: monthRes.length,
      totalGuests,
      avgOrderValue: paidMonth.length ? revenue / paidMonth.length : 0,
      monthlyRevenue,
      topDishes,
      slowDishes,
      statusCount,
      payMap,
      resStatus,
      resByHour,
      ordersByHour,
      daysInMonth,
      resByDay,
      ordersByDay,
    };
  }, [orders, reservations, products, selectedMonth, selectedYear]);

  const [dishTab, setDishTab] = useState('fast'); // 'fast' | 'slow'
  const [timeTab, setTimeTab] = useState('hour'); // 'hour' | 'day'

  const years = [];
  for (let y = now.getFullYear() - 2; y <= now.getFullYear(); y++) years.push(y);

  if (loading) {
    return (
      <div className="st-loading">
        <div className="st-spinner" />
        <p>Đang tải dữ liệu thống kê...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="st-loading">
        <p style={{ color: '#dc2626' }}>Lỗi tải dữ liệu: {error}</p>
      </div>
    );
  }

  const totalOrdersInStatus = Object.values(stats.statusCount).reduce((a, b) => a + b, 0);

  return (
    <div className="st-page">
      {/* ── Header ── */}
      <div className="st-header">
        <div>
          <h1 className="st-title">Báo cáo &amp; Thống kê</h1>
          <p className="st-subtitle">Phân tích hoạt động kinh doanh nhà hàng</p>
        </div>
        <div className="st-filters">
          <select
            className="st-select"
            value={selectedMonth}
            onChange={e => setSelectedMonth(+e.target.value)}
          >
            {MONTH_LABELS.map((lbl, i) => (
              <option key={i + 1} value={i + 1}>{lbl}</option>
            ))}
          </select>
          <select
            className="st-select"
            value={selectedYear}
            onChange={e => setSelectedYear(+e.target.value)}
          >
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* ── Tổng quan 4 card ── */}
      <div className="st-cards">
        <OverviewCard
          label="Doanh thu tháng"
          value={fmt(stats.revenue)}
          icon="💰"
          color="#1b7f2a"
          sub={
            stats.revenueGrowth !== null
              ? `${stats.revenueGrowth >= 0 ? '▲' : '▼'} ${Math.abs(stats.revenueGrowth)}% so với tháng trước`
              : `${stats.paidOrders} đơn đã thanh toán`
          }
        />
        <OverviewCard
          label="Tổng đơn hàng"
          value={stats.totalOrders}
          icon="🛒"
          color="#1d4ed8"
          sub={`${stats.paidOrders} thanh toán · ${stats.cancelledOrders} huỷ`}
        />
        <OverviewCard
          label="Đặt bàn"
          value={stats.totalReservations}
          icon="📅"
          color="#7c3aed"
          sub={`${stats.totalGuests} lượt khách phục vụ`}
        />
        <OverviewCard
          label="Giá trị TB / đơn"
          value={fmt(stats.avgOrderValue)}
          icon="📊"
          color="#b45309"
          sub="Trên các đơn đã thanh toán"
        />
      </div>

      {/* ── Biểu đồ doanh thu ── */}
      <div className="st-section">
        <h2 className="st-section-title">
          Doanh thu 12 tháng gần nhất
          <span className="st-section-badge">Chỉ tính đơn đã thanh toán</span>
        </h2>
        <BarChart data={stats.monthlyRevenue} height={220} />
      </div>

      {/* ── Top món + Trạng thái đơn hàng ── */}
      <div className="st-row-2col">
      <div className="st-section">
        <div className="st-dish-header">
          <h2 className="st-section-title" style={{ margin: 0 }}>
            {dishTab === 'fast' ? 'Top 5 Món Bán Chạy' : 'Top 5 Món Bán Chậm'}
            <span className="st-section-badge">T{selectedMonth}/{selectedYear}</span>
          </h2>
          <div className="st-dish-tabs">
            <button
              className={`st-dish-tab${dishTab === 'fast' ? ' active' : ''}`}
              onClick={() => setDishTab('fast')}
            >
              Bán Chạy
            </button>
            <button
              className={`st-dish-tab${dishTab === 'slow' ? ' active-slow' : ''}`}
              onClick={() => setDishTab('slow')}
            >
              Bán Chậm
            </button>
          </div>
        </div>

        {dishTab === 'fast' ? (
          stats.topDishes.length === 0 ? (
            <p className="st-empty">Không có dữ liệu món ăn trong tháng này</p>
          ) : (
            <table className="st-table">
              <thead>
                <tr>
                  <th style={{ width: 36, textAlign: 'center' }}>#</th>
                  <th style={{ width: 52 }}></th>
                  <th>TÊN MÓN</th>
                  <th style={{ textAlign: 'center' }}>SỐ LƯỢNG</th>
                  <th style={{ textAlign: 'right' }}>DOANH THU</th>
                </tr>
              </thead>
              <tbody>
                {stats.topDishes.map((d, i) => (
                  <tr key={i}>
                    <td style={{ textAlign: 'center' }}>
                      <span className="st-rank rank-other">{i + 1}</span>
                    </td>
                    <td style={{ width: 52 }}>
                      {d.image
                        ? <img src={d.image} alt={d.name} className="st-dish-img" />
                        : <div className="st-dish-img-placeholder">🍽</div>}
                    </td>
                    <td className="st-td-name">{d.name}</td>
                    <td style={{ textAlign: 'center' }}><strong>{d.qty}</strong></td>
                    <td style={{ textAlign: 'right', color: '#1b7f2a', fontWeight: 700 }}>
                      {fmt(d.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : (
          stats.slowDishes.length === 0 ? (
            <p className="st-empty">Không có dữ liệu</p>
          ) : (
            <table className="st-table">
              <thead>
                <tr>
                  <th style={{ width: 36, textAlign: 'center' }}>#</th>
                  <th style={{ width: 52 }}></th>
                  <th>TÊN MÓN</th>
                  <th style={{ textAlign: 'center' }}>SỐ LƯỢNG</th>
                  <th style={{ textAlign: 'right' }}>DOANH THU</th>
                </tr>
              </thead>
              <tbody>
                {stats.slowDishes.map((d, i) => (
                  <tr key={i}>
                    <td style={{ textAlign: 'center' }}>
                      <span className="st-rank rank-other">{i + 1}</span>
                    </td>
                    <td style={{ width: 52 }}>
                      {d.image
                        ? <img src={d.image} alt={d.name} className="st-dish-img" />
                        : <div className="st-dish-img-placeholder">🍽</div>}
                    </td>
                    <td className="st-td-name">{d.name}</td>
                    <td style={{ textAlign: 'center' }}>
                      <strong style={{ color: d.qty === 0 ? '#9ca3af' : '#dc2626' }}>
                        {d.qty}
                      </strong>
                    </td>
                    <td style={{ textAlign: 'right', color: '#9ca3af', fontWeight: 700 }}>
                      {d.qty === 0 ? '—' : fmt(d.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </div>

        {/* Cột phải: trạng thái đơn + đặt bàn */}
        <div className="st-col-right">
          <div className="st-section">
            <h2 className="st-section-title">Trạng thái đơn hàng</h2>
            <div className="st-status-list">
              {[
                { key: 'PAID',              label: 'Đã thanh toán',  color: '#1b7f2a' },
                { key: 'PREPARE',           label: 'Đang chế biến',  color: '#2563eb' },
                { key: 'PENDING',           label: 'Chờ xác nhận',   color: '#d97706' },
                { key: 'AWAITING_PAYMENT',  label: 'Chờ thanh toán', color: '#7c3aed' },
                { key: 'CANCELLED',         label: 'Đã huỷ',         color: '#dc2626' },
              ].map(s => {
                const count = stats.statusCount[s.key] || 0;
                const pct = totalOrdersInStatus > 0
                  ? Math.round((count / totalOrdersInStatus) * 100)
                  : 0;
                return (
                  <div key={s.key} className="st-status-row">
                    <span className="st-status-dot" style={{ background: s.color }} />
                    <span className="st-status-label">{s.label}</span>
                    <div className="st-status-bar-wrap">
                      <div
                        className="st-status-bar-fill"
                        style={{ width: `${pct}%`, background: s.color }}
                      />
                    </div>
                    <span className="st-status-count">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="st-section">
            <h2 className="st-section-title">Trạng thái đặt bàn</h2>
            <div className="st-status-list">
              {(() => {
                const active = (stats.resStatus.PENDING || 0) + (stats.resStatus.CONFIRMED || 0) + (stats.resStatus.ARRIVED || 0);
                const rows = [
                  { label: 'Đã phục vụ',  value: stats.resStatus.COMPLETED || 0, color: '#1b7f2a' },
                  { label: 'Đã huỷ',      value: stats.resStatus.CANCELLED  || 0, color: '#dc2626' },
                  { label: 'Không đến',   value: stats.resStatus.NO_SHOW    || 0, color: '#d97706' },
                  { label: 'Đang xử lý',  value: active,                          color: '#2563eb' },
                ];
                const total = rows.reduce((s, r) => s + r.value, 0);
                return rows.map(r => {
                  const pct = total > 0 ? Math.round((r.value / total) * 100) : 0;
                  return (
                    <div key={r.label} className="st-status-row">
                      <span className="st-status-dot" style={{ background: r.color }} />
                      <span className="st-status-label">{r.label}</span>
                      <div className="st-status-bar-wrap">
                        <div className="st-status-bar-fill" style={{ width: `${pct}%`, background: r.color }} />
                      </div>
                      <span className="st-status-count">{r.value}</span>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* ── Phân tích khung giờ ── */}
      <div className="st-section">
        <div className="st-dish-header">
          <h2 className="st-section-title" style={{ margin: 0 }}>
            {timeTab === 'hour' ? 'Phân tích khung giờ' : 'Phân tích theo ngày'}
            <span className="st-section-badge">T{selectedMonth}/{selectedYear}</span>
          </h2>
          <div className="st-dish-tabs">
            <button
              className={`st-dish-tab${timeTab === 'hour' ? ' active' : ''}`}
              onClick={() => setTimeTab('hour')}
            >
              Theo giờ
            </button>
            <button
              className={`st-dish-tab${timeTab === 'day' ? ' active' : ''}`}
              onClick={() => setTimeTab('day')}
            >
              Theo ngày
            </button>
          </div>
        </div>
        {timeTab === 'hour' ? (
          <div className="st-hour-grid">
            <div className="st-hour-panel">
              <div className="st-hour-chart-label">
                <span className="st-hour-dot" style={{ background: '#7c3aed' }} />
                Khung giờ đặt bàn
              </div>
              {stats.resByHour.every(v => v === 0)
                ? <p className="st-empty" style={{ padding: '16px 0' }}>Chưa có dữ liệu</p>
                : <HourChart hourData={stats.resByHour} barColor="linear-gradient(180deg,#a78bfa,#7c3aed)" />}
            </div>
            <div className="st-hour-panel">
              <div className="st-hour-chart-label">
                <span className="st-hour-dot" style={{ background: '#2563eb' }} />
                Khung giờ đặt order
              </div>
              {stats.ordersByHour.every(v => v === 0)
                ? <p className="st-empty" style={{ padding: '16px 0' }}>Chưa có dữ liệu</p>
                : <HourChart hourData={stats.ordersByHour} barColor="linear-gradient(180deg,#60a5fa,#2563eb)" />}
            </div>
          </div>
        ) : (
          <div className="st-hour-grid">
            <div className="st-hour-panel">
              <div className="st-hour-chart-label">
                <span className="st-hour-dot" style={{ background: '#7c3aed' }} />
                Đặt bàn theo ngày
              </div>
              {stats.resByDay.every(v => v === 0)
                ? <p className="st-empty" style={{ padding: '16px 0' }}>Chưa có dữ liệu</p>
                : <DayChart dayData={stats.resByDay} daysInMonth={stats.daysInMonth} barColor="linear-gradient(180deg,#a78bfa,#7c3aed)" />}
            </div>
            <div className="st-hour-panel">
              <div className="st-hour-chart-label">
                <span className="st-hour-dot" style={{ background: '#2563eb' }} />
                Đặt order theo ngày
              </div>
              {stats.ordersByDay.every(v => v === 0)
                ? <p className="st-empty" style={{ padding: '16px 0' }}>Chưa có dữ liệu</p>
                : <DayChart dayData={stats.ordersByDay} daysInMonth={stats.daysInMonth} barColor="linear-gradient(180deg,#60a5fa,#2563eb)" />}
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
