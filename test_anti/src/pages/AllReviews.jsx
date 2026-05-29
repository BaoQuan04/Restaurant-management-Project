import React, { useState } from 'react';
import './AllReviews.css';

const SORT_OPTIONS = ['Mới nhất', 'Đánh giá cao nhất', 'Đánh giá thấp nhất', 'Hữu ích nhất'];
const PAGE_SIZE = 4;

function StarDisplay({ rating, size = 16, interactive = false, onRate }) {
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
          style={interactive ? { cursor: 'pointer' } : {}}
          onClick={interactive ? () => onRate(s) : undefined}
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  );
}

function ReviewCard({ review }) {
  const [helped, setHelped] = useState(false);
  const [count, setCount] = useState(0);

  const handleHelpful = () => {
    if (!helped) { setCount(c => c + 1); setHelped(true); }
    else { setCount(c => c - 1); setHelped(false); }
  };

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
      <p className="ar-review-text">{review.comment}</p>
      <div className="ar-review-actions">
        <button
          className={`ar-helpful-btn ${helped ? 'active' : ''}`}
          onClick={handleHelpful}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill={helped ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/>
            <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
          </svg>
          Hữu ích ({count})
        </button>
      </div>
    </div>
  );
}

/** Map review từ backend → format UI */
function mapReview(r, idx) {
  return {
    id: r.id ?? idx,
    name: r.user?.userName ?? r.user?.displayName ?? `Khách hàng ${idx + 1}`,
    avatar: (r.user?.userName ?? r.user?.displayName ?? 'K').slice(0, 2).toUpperCase(),
    rating: r.rating ?? 5,
    comment: r.comment ?? '',
    title: r.title ?? '',
  };
}

export default function AllReviews({ item, reviews = [], onBack, onBackToDetail }) {
  const [sortBy, setSortBy] = useState('Mới nhất');
  const [filterStar, setFilterStar] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const mappedReviews = reviews.map(mapReview);

  const avgRating = mappedReviews.length > 0
    ? (mappedReviews.reduce((s, r) => s + r.rating, 0) / mappedReviews.length).toFixed(1)
    : (item?.rating ?? 4.8);
  const reviewCount = mappedReviews.length;

  // Rating breakdown tính từ data thật
  const ratingBreakdown = [5, 4, 3, 2, 1].map(star => {
    const count = mappedReviews.filter(r => Math.round(r.rating) === star).length;
    const pct = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
    return { star, pct };
  });

  // Sort + filter
  const sorted = [...mappedReviews].sort((a, b) => {
    if (sortBy === 'Đánh giá cao nhất') return b.rating - a.rating;
    if (sortBy === 'Đánh giá thấp nhất')  return a.rating - b.rating;
    return 0; // Newest – giữ thứ tự gốc từ API
  });
  const filtered = filterStar ? sorted.filter(r => r.rating === filterStar) : sorted;
  const visible  = filtered.slice(0, visibleCount);

  return (
    <div className="ar-page">
      {/* ── Header ── */}
      <div className="ar-page-header">
        <div className="ar-page-header-inner">
          <div>
            <h1 className="ar-page-title">Phản hồi của khách hàng</h1>
            <p className="ar-page-subtitle">Theo dõi các đánh giá của khách hàng về Viet Green</p>
          </div>
          {/* Breadcrumb nav */}
          <nav className="ar-breadcrumb">
            <button className="ar-bread-link" onClick={onBack}>Thực đơn</button>
            <span className="ar-bread-sep">›</span>
            <button className="ar-bread-link" onClick={onBackToDetail}>{item?.name ?? 'Chi tiết món'}</button>
            <span className="ar-bread-sep">›</span>
            <span className="ar-bread-current">Tất cả đánh giá</span>
          </nav>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="ar-body">
        {/* LEFT: rating summary */}
        <aside className="ar-sidebar">
          <div className="ar-sidebar-card">
            <p className="ar-avg-label">ĐIỂM TRUNG BÌNH</p>
            <p className="ar-avg-number">{avgRating}</p>
            <StarDisplay rating={avgRating} size={22} />
            <p className="ar-avg-sub">Dựa trên {reviewCount.toLocaleString('vi-VN')} đánh giá</p>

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

          {/* Insight box */}
          <div className="ar-insight-card">
            <p className="ar-insight-title">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              Gợi ý
            </p>
            <p className="ar-insight-text">Phản hồi tích cực tăng 12% so với tháng trước. Khách hàng thường khen hương vị chuẩn Việt và nguyên liệu tươi.</p>
          </div>
        </aside>

        {/* RIGHT: review list */}
        <div className="ar-main">
          {/* Toolbar */}
          <div className="ar-toolbar">
            <h2 className="ar-section-title">
              Phản hồi gần đây
              {filterStar && <span className="ar-filter-badge">Chỉ {filterStar}★</span>}
            </h2>
            <div className="ar-toolbar-right">
              {/* Filter button */}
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
                    {[5,4,3,2,1].map(s => (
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
              {/* Sort */}
              <div className="ar-sort-wrap">
                <span className="ar-sort-label">Sắp xếp:</span>
                <select
                  className="ar-sort-select"
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                >
                  {SORT_OPTIONS.map(o => <option key={o}>{o}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Reviews */}
          {filtered.length === 0 ? (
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
