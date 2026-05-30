import React, { useState } from 'react';
import './FoodDetail.css';

export default function FoodDetail({ item, suggestedItems = [], onBack, onAddToCart, cartCount, onCartClick, onSuggestedClick }) {
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const handleAdd = () => {
    for (let i = 0; i < qty; i++) onAddToCart(item);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <div className="detail-page">
      {/* Breadcrumb bar */}
      <div className="detail-topbar">
        <div className="detail-topbar-inner">
          <nav className="breadcrumb">
            <button className="breadcrumb-link" onClick={onBack}>Menu</button>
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
            {/* Status */}
            <div className="detail-info-header">
              <span className="detail-status-badge">
                <span className="status-dot" />
                Active
              </span>
            </div>

            <h1 className="detail-name">{item.name}</h1>
            <p className="detail-price">{(item.price / 1000).toFixed(2).replace('.', '.')} VND</p>

            <div className="detail-section-label">DESCRIPTION</div>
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
                    Add to Cart
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Suggested dishes */}
        {suggestedItems.length > 0 && (
          <div className="suggested-section">
            <div className="suggested-header">
              <span className="suggested-eyebrow">Có thể bạn cũng thích</span>
              <h2 className="suggested-title">Gợi ý món</h2>
            </div>
            <div className="suggested-grid">
              {suggestedItems.map(s => (
                <div
                  key={s.id}
                  className="fd-sig-card"
                  onClick={() => onSuggestedClick && onSuggestedClick(s.id)}
                >
                  <div className="fd-sig-img-wrap">
                    <img src={s.image} alt={s.name} className="fd-sig-img" />
                    {s.status === 'OUT_OF_STOCK' && (
                      <span className="fd-sig-tag">Hết hàng</span>
                    )}
                  </div>
                  <div className="fd-sig-body">
                    <h3 className="fd-sig-name">{s.name}</h3>
                    <p className="fd-sig-desc">{s.description}</p>
                    <p className="fd-sig-price">{s.price.toLocaleString('vi-VN')} VND</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
