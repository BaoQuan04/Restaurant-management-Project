import React, { useState, useEffect, useMemo, useRef } from 'react';
import api from '../services/apiService';
import './ReviewsPage.css';

const REVIEWS_PER_PAGE = 6;

function SkeletonCard() {
  return (
    <div className="rp-skeleton-card">
      <div className="rp-skeleton-header">
        <div className="rp-skeleton-avatar" />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="rp-skeleton-line" style={{ width: '50%', height: 14 }} />
          <div className="rp-skeleton-line" style={{ width: '30%', height: 10 }} />
        </div>
      </div>
      <div className="rp-skeleton-line" style={{ width: '40%', height: 14 }} />
      <div className="rp-skeleton-line" style={{ width: '70%', height: 16 }} />
      <div className="rp-skeleton-line" style={{ width: '100%', height: 12 }} />
      <div className="rp-skeleton-line" style={{ width: '85%', height: 12 }} />
    </div>
  );
}

function StarRow({ count = 5, rating = 5 }) {
  return (
    <div className="rp-review-stars">
      {Array.from({ length: count }).map((_, i) => (
        <span key={i} className={`rp-review-star ${i < rating ? 'filled' : ''}`}>★</span>
      ))}
    </div>
  );
}

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
}

export default function ReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filterRating, setFilterRating] = useState(0); // 0 = tất cả
  const [sortBy, setSortBy] = useState('newest');

  useEffect(() => {
    api.reviews.getAll()
      .then(data => {
        const list = Array.isArray(data) ? data : [];
        setReviews(list);
      })
      .catch(() => setReviews([]))
      .finally(() => setLoading(false));
  }, []);

  /* ── Derived stats ── */
  const stats = useMemo(() => {
    if (reviews.length === 0) return { total: 0, avg: 0, fiveStars: 0 };
    const total = reviews.length;
    const sum = reviews.reduce((s, r) => s + (r.rating || 0), 0);
    const avg = (sum / total).toFixed(1);
    const fiveStars = reviews.filter(r => r.rating === 5).length;
    return { total, avg, fiveStars };
  }, [reviews]);

  /* ── Filter & Sort ── */
  const processedReviews = useMemo(() => {
    let filtered = filterRating > 0
      ? reviews.filter(r => r.rating === filterRating)
      : reviews;

    const sorted = [...filtered];
    if (sortBy === 'highest') sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sortBy === 'lowest') sorted.sort((a, b) => (a.rating || 0) - (b.rating || 0));
    // 'newest' = default order from BE (newest first typically)

    return sorted;
  }, [reviews, filterRating, sortBy]);

  /* ── Pagination ── */
  const totalPages = Math.max(1, Math.ceil(processedReviews.length / REVIEWS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pagedReviews = processedReviews.slice(
    (currentPage - 1) * REVIEWS_PER_PAGE,
    currentPage * REVIEWS_PER_PAGE
  );

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    const start = Math.max(1, Math.min(currentPage - half, totalPages - maxButtons + 1));
    const end = Math.min(totalPages, start + maxButtons - 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [currentPage, totalPages]);

  const isFirstMount = useRef(true);
  // Reset to page 1 when filter changes
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    setPage(1);
  }, [filterRating, sortBy]);

  return (
    <div className="reviews-page">
      {/* ── Hero ── */}
      <div className="reviews-hero">
        <div className="reviews-hero-content">
          <span className="section-eyebrow">Đánh giá khách hàng</span>
          <h1 className="reviews-hero-title">
            Khách hàng nói gì<br />về Viet Green?
          </h1>
          <p className="reviews-hero-desc">
            Đọc những chia sẻ chân thực từ khách hàng đã trải nghiệm ẩm thực tại Viet Green Restaurant.
          </p>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="reviews-stats-bar">
        <div className="reviews-stat-card">
          <div className="reviews-stat-value">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="#f4a023" stroke="#f4a023" strokeWidth="1.5">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            {stats.avg}
          </div>
          <span className="reviews-stat-label">Điểm trung bình</span>
        </div>
        <div className="reviews-stat-card">
          <div className="reviews-stat-value">{stats.total}</div>
          <span className="reviews-stat-label">Tổng đánh giá</span>
        </div>
        <div className="reviews-stat-card">
          <div className="reviews-stat-value">
            {stats.fiveStars}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#f4a023" stroke="#f4a023" strokeWidth="1.5">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </div>
          <span className="reviews-stat-label">5 sao</span>
        </div>
      </div>

      {/* ── Filter Bar ── */}
      <div className="reviews-filter-bar">
        {[
          { label: 'Tất cả', value: 0 },
          { label: '5 ★', value: 5 },
          { label: '4 ★', value: 4 },
          { label: '3 ★', value: 3 },
          { label: '2 ★', value: 2 },
          { label: '1 ★', value: 1 },
        ].map(f => (
          <button
            key={f.value}
            className={`reviews-filter-btn ${filterRating === f.value ? 'active' : ''}`}
            onClick={() => setFilterRating(f.value)}
          >
            {f.label}
          </button>
        ))}
        <select
          className="reviews-sort-select"
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
        >
          <option value="newest">Mới nhất</option>
          <option value="highest">Đánh giá cao nhất</option>
          <option value="lowest">Đánh giá thấp nhất</option>
        </select>
      </div>

      {/* ── Reviews Grid ── */}
      <div className="reviews-grid-section">
        <div className="reviews-grid">
          {loading ? (
            Array.from({ length: REVIEWS_PER_PAGE }).map((_, i) => <SkeletonCard key={i} />)
          ) : pagedReviews.length > 0 ? (
            pagedReviews.map((r, idx) => {
              const userName = r.userDto?.displayName || r.userDto?.userName || 'Khách hàng';
              const avatarUrl = r.userDto?.avatarUrl;
              return (
                <div
                  key={r.reviewId || idx}
                  className="rp-review-card"
                  style={{ animationDelay: `${idx * 0.06}s` }}
                >
                  <div className="rp-review-header">
                    <div className="rp-review-avatar">
                      {avatarUrl
                        ? <img src={avatarUrl} alt={userName} />
                        : getInitials(userName)
                      }
                    </div>
                    <div className="rp-review-meta">
                      <p className="rp-review-author">{userName}</p>
                      <span className="rp-review-date">Khách hàng Viet Green</span>
                    </div>
                  </div>
                  <StarRow rating={r.rating || 5} />
                  {r.title && <h4 className="rp-review-title">{r.title}</h4>}
                  <p className="rp-review-comment">{r.comment}</p>
                  {r.product?.name && (
                    <span className="rp-review-product-tag">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 2L2 7l10 5 10-5-10-5z" />
                        <path d="M2 17l10 5 10-5" />
                        <path d="M2 12l10 5 10-5" />
                      </svg>
                      {r.product.name}
                    </span>
                  )}
                </div>
              );
            })
          ) : (
            <div className="reviews-empty">
              <span className="reviews-empty-icon">💬</span>
              <h3 className="reviews-empty-title">
                {filterRating > 0 ? `Chưa có đánh giá ${filterRating} sao` : 'Chưa có đánh giá nào'}
              </h3>
              <p className="reviews-empty-desc">
                {filterRating > 0
                  ? 'Thử chọn bộ lọc khác để xem thêm đánh giá.'
                  : 'Hãy là người đầu tiên chia sẻ trải nghiệm của bạn tại Viet Green!'}
              </p>
            </div>
          )}
        </div>

        {/* ── Pagination ── */}
        {!loading && totalPages > 1 && (
          <div className="reviews-pagination">
            <button
              className="pg-arrow"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              ‹
            </button>
            {pageNumbers.map(n => (
              <button
                key={n}
                className={currentPage === n ? 'active' : ''}
                onClick={() => setPage(n)}
              >
                {n}
              </button>
            ))}
            <button
              className="pg-arrow"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              ›
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
