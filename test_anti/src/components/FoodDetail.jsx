import React, { useState } from 'react';
import './FoodDetail.css';

function StarDisplay({ rating, size = 16 }) {
  return (
    <div className="stars" style={{ gap: size * 0.2 }}>
      {[1, 2, 3, 4, 5].map(s => (
        <svg key={s} width={size} height={size} viewBox="0 0 24 24" fill={s <= Math.round(rating) ? '#f4a023' : 'none'} stroke="#f4a023" strokeWidth="1.8">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  );
}

/** Map 1 review object từ Backend → format hiển thị */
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

export default function FoodDetail({ item, reviews = [], onBack, onAddToCart, cartCount, onCartClick, onViewAllReviews }) {
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const handleAdd = () => {
    for (let i = 0; i < qty; i++) onAddToCart(item);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  // Tính rating trung bình từ reviews thật, fallback nếu chưa có
  const mappedReviews = reviews.map(mapReview);
  const avgRating = mappedReviews.length > 0
    ? (mappedReviews.reduce((s, r) => s + r.rating, 0) / mappedReviews.length).toFixed(1)
    : (item.rating ?? 4.8);
  const reviewCount = mappedReviews.length;

  // Tính rating breakdown
  const ratingBreakdown = [5, 4, 3, 2, 1].map(star => {
    const count = mappedReviews.filter(r => Math.round(r.rating) === star).length;
    const pct = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
    return { star, pct };
  });

  // Hiển thị tối đa 3 reviews preview
  const previewReviews = mappedReviews.slice(0, 3);

  return (
    <div className="detail-page">
      {/* Breadcrumb bar */}
      <div className="detail-topbar">
        <div className="detail-topbar-inner">
          <nav className="breadcrumb">
            <button className="breadcrumb-link" onClick={onBack}>Thực đơn</button>
            <span className="breadcrumb-sep">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </span>
            <span className="breadcrumb-current">{item.name}</span>
          </nav>
          <button className="topbar-cart-btn" onClick={onCartClick}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            {cartCount > 0 && <span className="topbar-cart-badge">{cartCount}</span>}
          </button>
        </div>
      </div>

      <div className="detail-body">
        {/* Main Info Card */}
        <div className="detail-main-card">
          {/* Left: Image */}
          <div className="detail-img-wrap">
            <img src={item.image} alt={item.name} className="detail-img" />
            {item.badge && (
              <span className={`detail-badge badge-${item.badge.toLowerCase()}`}>{item.badge}</span>
            )}
          </div>

          {/* Right: Info */}
          <div className="detail-info">
            {/* Status + Rating */}
            <div className="detail-info-header">
              <span className="detail-status-badge">
                <span className="status-dot" />
                Còn bán
              </span>
              <div className="detail-rating-pill">
                <span className="rating-label">Đánh giá</span>
                <div className="rating-value-row">
                  <span className="rating-number">{avgRating}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="#f4a023" stroke="#f4a023" strokeWidth="1.5">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                </div>
              </div>
            </div>

            <h1 className="detail-name">{item.name}</h1>
            <p className="detail-price">{Number(item.price || 0).toLocaleString('vi-VN')} VND</p>

            <div className="detail-section-label">MÔ TẢ</div>
            <p className="detail-description">{item.description}</p>

            {/* Quantity + Add to Cart */}
            <div className="detail-actions">
              <div className="qty-control">
                <button className="qty-btn" onClick={() => setQty(q => Math.max(1, q - 1))}>−</button>
                <span className="qty-value">×{qty}</span>
                <button className="qty-btn" onClick={() => setQty(q => q + 1)}>+</button>
              </div>
              <button
                className={`detail-add-btn ${addedFeedback ? 'added' : ''}`}
                onClick={handleAdd}
              >
                {addedFeedback ? (
                  <>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Đã thêm!
                  </>
                ) : (
                  <>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
                      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                    </svg>
                    Thêm vào giỏ
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Reviews + Rating Summary */}
        <div className="detail-bottom">
          {/* Reviews */}
          <div className="reviews-section">
            <div className="reviews-header">
              <h2 className="reviews-title">Đánh giá của khách hàng</h2>
              <button className="view-all-btn" onClick={() => onViewAllReviews && onViewAllReviews()}>
                Xem tất cả {reviewCount > 0 ? reviewCount : ''} đánh giá
              </button>
            </div>
            {previewReviews.length > 0 ? (
              <div className="reviews-list">
                {previewReviews.map(review => (
                  <div key={review.id} className="review-card">
                    <div className="review-top">
                      <div className="reviewer-info">
                        <div className="reviewer-avatar">{review.avatar}</div>
                        <div>
                          <span className="reviewer-name">{review.name}</span>
                          {review.title && <p style={{ fontSize: 12, color: '#666', margin: '2px 0 0' }}>{review.title}</p>}
                        </div>
                      </div>
                      <StarDisplay rating={review.rating} size={15} />
                    </div>
                    <p className="review-comment">{review.comment}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: '#999', fontSize: 14, padding: '16px 0' }}>Chưa có đánh giá nào cho món này.</p>
            )}
          </div>

          {/* Rating Summary */}
          <div className="rating-summary-card">
            <p className="rating-summary-label">ĐIỂM TRUNG BÌNH</p>
            <p className="rating-summary-number">{avgRating}</p>
            <StarDisplay rating={avgRating} size={22} />
            <p className="rating-summary-sub">Dựa trên {reviewCount.toLocaleString('vi-VN')} đánh giá</p>

            <div className="rating-bars">
              {ratingBreakdown.map(({ star, pct }) => (
                <div key={star} className="rating-bar-row">
                  <span className="bar-label">{star}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${pct}%`, opacity: pct > 10 ? 1 : 0.6 }}
                    />
                  </div>
                  <span className="bar-pct">{pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
