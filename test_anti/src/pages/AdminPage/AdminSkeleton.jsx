import React from 'react';

/** Skeleton rows cho table — cols phải khớp số cột của bảng */
export function SkeletonRows({ rows = 7, cols = 5 }) {
  return Array.from({ length: rows }, (_, i) => (
    <tr key={i} className="skeleton-tr">
      {Array.from({ length: cols }, (_, j) => (
        <td key={j}><div className="skeleton-shimmer skeleton-cell" /></td>
      ))}
    </tr>
  ));
}

/** Skeleton grid cards cho trang Menu */
export function SkeletonCards({ count = 8 }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="skeleton-dish-card">
      <div className="skeleton-shimmer skeleton-dish-img" />
      <div className="skeleton-dish-body">
        <div className="skeleton-shimmer skeleton-line w80" />
        <div className="skeleton-shimmer skeleton-line w50" />
        <div className="skeleton-shimmer skeleton-line w60" />
      </div>
    </div>
  ));
}

/** Skeleton stat cards cho trang Statistics */
export function SkeletonStatCards({ count = 4 }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="skeleton-stat-card">
      <div className="skeleton-shimmer skeleton-line w50" style={{ height: 14, marginBottom: 14 }} />
      <div className="skeleton-shimmer skeleton-line w70" style={{ height: 36 }} />
    </div>
  ));
}

/** Skeleton cho trang Statistics (toàn bộ layout) */
export function SkeletonStatisticsPage() {
  return (
    <div className="skeleton-stats-page">
      <div className="skeleton-stats-cards">
        <SkeletonStatCards count={4} />
      </div>
      <div className="skeleton-stats-row">
        <div className="skeleton-stats-block">
          <div className="skeleton-shimmer skeleton-line w40" style={{ height: 18, marginBottom: 16 }} />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton-shimmer skeleton-line" style={{ height: 12, marginBottom: 10, width: `${55 + (i % 3) * 15}%` }} />
          ))}
        </div>
        <div className="skeleton-stats-block">
          <div className="skeleton-shimmer skeleton-line w40" style={{ height: 18, marginBottom: 16 }} />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton-shimmer skeleton-line" style={{ height: 12, marginBottom: 10, width: `${60 + (i % 4) * 10}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Skeleton cho trang Reservation (card-based) */
export function SkeletonReservationCards({ count = 5 }) {
  return (
    <div className="skeleton-res-list">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton-res-card">
          <div className="skeleton-res-card-header">
            <div className="skeleton-shimmer skeleton-line w30" style={{ height: 16 }} />
            <div className="skeleton-shimmer skeleton-line w20" style={{ height: 24, borderRadius: 20 }} />
          </div>
          <div className="skeleton-res-card-body">
            <div className="skeleton-shimmer skeleton-line w60" style={{ height: 13, marginBottom: 8 }} />
            <div className="skeleton-shimmer skeleton-line w40" style={{ height: 13, marginBottom: 8 }} />
            <div className="skeleton-shimmer skeleton-line w50" style={{ height: 13 }} />
          </div>
        </div>
      ))}
    </div>
  );
}
