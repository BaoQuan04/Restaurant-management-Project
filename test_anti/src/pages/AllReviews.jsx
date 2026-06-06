import React, { useState } from 'react';
import './AllReviews.css';

const SORT_OPTIONS = ['Mới nhất', 'Điểm cao nhất', 'Điểm thấp nhất'];
const PAGE_SIZE = 6;

function StarDisplay({ rating, size = 16 }) {
  return (
    <div className="ar-stars">
      {[1, 2, 3, 4, 5].map(s => (
        <svg
          key={s}
          width={size} height={size}
          viewBox="0 0 24 24"
          fill={s <= Math.round(rating) ? '#f4a023' : 'none'}
          stroke="#f4a023"
          strokeWidth="1.8"
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  );
}

function ReviewCard({ review }) {
  return (
    <div className="ar-review-card">
      <div className="ar-review-header">
        <div className="ar-reviewer-left">
          <div className="ar-avatar">{review.avatar}</div>
          <div>
            <p className="ar-reviewer-name">{review.name}</p>
            {review.title && <p className="ar-reviewer-meta">{review.title}</p>}
          </div>
        </div>
        <StarDisplay rating={review.rating} size={16} />
      </div>
      {review.comment && <p className="ar-review-text">{review.comment}</p>}
    </div>
  );
}

function mapReview(r, idx) {
  const nameRaw = r.userDto?.displayName || r.userDto?.userName || `Khách hàng ${idx + 1}`;
  return {
    id: r.reviewId ?? idx,
    name: nameRaw,
    avatar: nameRaw.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase(),
    rating: r.rating ?? 5,
    comment: r.comment ?? '',
    title: r.title ?? '',
  };
}

export default function AllReviews({ reviews = [], loading = false, onBack }) {
  const [sortBy, setSortBy] = useState('Mới nhất');
  const [filterStar, setFilterStar] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const mappedReviews = reviews.map(mapReview);

  const avgRating = mappedReviews.length > 0
    ? (mappedReviews.reduce((s, r) => s + r.rating, 0) / mappedReviews.length).toFixed(1)
    : '—';
  const reviewCount = mappedReviews.length;

  const ratingBreakdown = [5, 4, 3, 2, 1].map(star => {
    const count = mappedReviews.filter(r => Math.round(r.rating) === star).length;
    const pct = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
    return { star, pct };
  });

  const sorted = [...mappedReviews].sort((a, b) => {
    if (sortBy === 'Điểm cao nhất') return b.rating - a.rating;
    if (sortBy === 'Điểm thấp nhất') return a.rating - b.rating;
    return 0;
  });
  const filtered = filterStar ? sorted.filter(r => Math.round(r.rating) === filterStar) : sorted;
  const visible = filtered.slice(0, visibleCount);

  return (
    <div className="ar-page">
      {/* ── Header ── */}
      <div className="ar-page-header">
        <div className="ar-page-header-inner">
          <div>
            <h1 className="ar-page-title">Đánh giá của khách</h1>
            <p className="ar-page-subtitle">Ý kiến thực tế từ khách hàng của Viet Green Restaurant</p>
          </div>
          <nav className="ar-breadcrumb">
            <button className="ar-bread-link" onClick={onBack}>Trang chủ</button>
            <span className="ar-bread-sep">›</span>
            <span className="ar-bread-current">Đánh giá</span>
          </nav>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="ar-body">
        {/* LEFT: rating summary */}
        <aside className="ar-sidebar">
          <div className="ar-sidebar-card">
            <p className="ar-avg-label">ĐÁNH GIÁ TRUNG BÌNH</p>
            <p className="ar-avg-number">{avgRating}</p>
            {mappedReviews.length > 0 && <StarDisplay rating={parseFloat(avgRating)} size={22} />}
            <p className="ar-avg-sub">Dựa trên {reviewCount.toLocaleString()} đánh giá</p>

            <div className="ar-bars">
              {ratingBreakdown.map(({ star, pct }) => (
                <button
                  key={star}
                  className={`ar-bar-row ${filterStar === star ? 'active' : ''}`}
                  onClick={() => setFilterStar(filterStar === star ? null : star)}
                >
                  <span className="ar-bar-label">{star}</span>
                  <div className="ar-bar-track">
                    <div className="ar-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="ar-bar-pct">{pct}%</span>
                </button>
              ))}
            </div>

            {filterStar && (
              <button className="ar-clear-filter" onClick={() => setFilterStar(null)}>
                ✕ Xóa bộ lọc
              </button>
            )}
          </div>
        </aside>

        {/* RIGHT: review list */}
        <div className="ar-main">
          <div className="ar-toolbar">
            <h2 className="ar-section-title">
              Tất cả đánh giá
              {filterStar && <span className="ar-filter-badge">{filterStar}★</span>}
            </h2>
            <div className="ar-toolbar-right">
              <div className="ar-filter-wrap">
                <button
                  className={`ar-filter-btn ${filterOpen ? 'open' : ''}`}
                  onClick={() => setFilterOpen(v => !v)}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
                  </svg>
                  Lọc
                </button>
                {filterOpen && (
                  <div className="ar-filter-dropdown">
                    {[5, 4, 3, 2, 1].map(s => (
                      <button
                        key={s}
                        className={`ar-filter-opt ${filterStar === s ? 'active' : ''}`}
                        onClick={() => { setFilterStar(filterStar === s ? null : s); setFilterOpen(false); }}
                      >
                        <StarDisplay rating={s} size={13} />
                        <span>{s} sao</span>
                      </button>
                    ))}
                    {filterStar && (
                      <button className="ar-filter-opt clear" onClick={() => { setFilterStar(null); setFilterOpen(false); }}>
                        ✕ Xóa bộ lọc
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="ar-sort-wrap">
                <span className="ar-sort-label">Sắp xếp:</span>
                <select
                  className="ar-sort-select"
                  value={sortBy}
                  onChange={e => { setSortBy(e.target.value); setVisibleCount(PAGE_SIZE); }}
                >
                  {SORT_OPTIONS.map(o => <option key={o}>{o}</option>)}
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="ar-empty"><span>⏳</span><p>Đang tải đánh giá...</p></div>
          ) : filtered.length === 0 ? (
            <div className="ar-empty">
              <span>🔍</span>
              <p>Không có đánh giá nào phù hợp</p>
            </div>
          ) : (
            <>
              <div className="ar-review-list">
                {visible.map(r => <ReviewCard key={r.id} review={r} />)}
              </div>
              {visibleCount < filtered.length && (
                <div className="ar-load-more-wrap">
                  <button
                    className="ar-load-more-btn"
                    onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
                  >
                    Xem thêm đánh giá
                  </button>
                </div>
              )}
              {visibleCount >= filtered.length && filtered.length > PAGE_SIZE && (
                <p className="ar-all-loaded">— Đã hiển thị tất cả {filtered.length} đánh giá —</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
