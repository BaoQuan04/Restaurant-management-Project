import React, { useState, useRef, useEffect } from 'react';
import './FoodCard.css';

export default function FoodCard({ item, onAddToCart, onViewDetail, hideDetail = false, showQty = false, showAddToCart = false }) {
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [mobileActive, setMobileActive] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    if (!mobileActive) return;
    const handler = (e) => {
      if (cardRef.current && !cardRef.current.contains(e.target)) {
        setMobileActive(false);
        setQty(1);
      }
    };
    document.addEventListener('touchstart', handler);
    document.addEventListener('mousedown', handler);
    return () => {
      document.removeEventListener('touchstart', handler);
      document.removeEventListener('mousedown', handler);
    };
  }, [mobileActive]);

  const isTouchDevice = () => window.matchMedia('(hover: none)').matches;

  const handleCardClick = () => {
    if (!isTouchDevice()) return;
    if (addedFeedback) return;
    setMobileActive(prev => !prev);
    if (mobileActive) setQty(1);
  };

  const handleAdd = (e) => {
    e.stopPropagation();
    if (!onAddToCart) return;
    onAddToCart(item, qty);
    setAddedFeedback(true);
    setTimeout(() => {
      setAddedFeedback(false);
      setQty(1);
      setMobileActive(false);
    }, 1500);
  };

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    if (!onAddToCart) return;
    onAddToCart(item, 1);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1000);
  };

  const handleQtyChange = (e, delta) => {
    e.stopPropagation();
    setQty(q => Math.max(1, q + delta));
  };

  // Không cho thêm giỏ nếu hết nguyên liệu
  const isOutOfStock = item.status === 'OUT_OF_STOCK';

  return (
    <div
      ref={cardRef}
      className={`food-card${mobileActive ? ' fc-mobile-active' : ''}${isOutOfStock ? ' fc-out-of-stock' : ''}`}
      onClick={!isOutOfStock ? handleCardClick : undefined}
    >
      <div className="food-card-image-wrap">
        <img src={item.image} alt={item.name} className="food-card-img" />

        {/* Overlay "Hết hàng" — che toàn bộ ảnh, chặn mọi tương tác */}
        {isOutOfStock && (
          <div className="fc-sold-out-overlay">
            <span className="fc-sold-out-label">Hết hàng</span>
          </div>
        )}

        {/* Ẩn toàn bộ overlay tương tác khi hết hàng */}
        {!isOutOfStock && (
          <div className="food-card-overlay">
            {!hideDetail && onViewDetail && (
              <button
                className="overlay-btn detail-btn"
                onClick={(e) => { e.stopPropagation(); onViewDetail(item); }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
                Detail
              </button>
            )}

            {showQty && (
              <div className="fc-qty-row">
                <button
                  className="fc-qty-btn"
                  onClick={(e) => handleQtyChange(e, -1)}
                  disabled={qty <= 1}
                  aria-label="Giảm số lượng"
                >
                  −
                </button>
                <span className="fc-qty-num">{qty}</span>
                <button
                  className="fc-qty-btn"
                  onClick={(e) => handleQtyChange(e, 1)}
                  aria-label="Tăng số lượng"
                >
                  +
                </button>
              </div>
            )}

            {showAddToCart && (
              <button
                className={`overlay-btn add-btn ${addedFeedback ? 'added' : ''}`}
                onClick={handleAdd}
              >
                {addedFeedback ? (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Đã thêm!
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
                      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                    </svg>
                    Add to Cart
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="food-card-info">
        <div className="food-card-name-row">
          <h3 className="food-card-name">{item.name}</h3>
          {item.badge && (
            <span className={`food-badge ${item.status === 'OUT_OF_STOCK' ? 'badge-out-of-stock' : 'badge-other'}`}>
              {item.badge}
            </span>
          )}
        </div>
        <div className="food-card-price-row">
          <p className="food-card-price">{item.price.toLocaleString('vi-VN')} đ</p>
          {showAddToCart && !isOutOfStock && (
            <button
              className={`fc-quick-add${addedFeedback ? ' added' : ''}`}
              onClick={handleQuickAdd}
              aria-label="Thêm vào giỏ"
            >
              {addedFeedback ? '✓' : '+'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
