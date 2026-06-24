import React, { useState } from 'react';
import './FoodCard.css';

export default function FoodCard({ item, onAddToCart, onViewDetail }) {
  const [addedFeedback, setAddedFeedback] = useState(false);

  const handleAdd = () => {
    if (!onAddToCart) return;
    onAddToCart(item);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1500);
  };

  return (
    <div className="food-card">
      <div className="food-card-image-wrap">
        <img src={item.image} alt={item.name} className="food-card-img" />

        {/* Hover Overlay */}
        <div className="food-card-overlay">
          <button className="overlay-btn detail-btn" onClick={() => onViewDetail && onViewDetail(item)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
            </svg>
            Chi tiết
          </button>
          <button className={`overlay-btn add-btn ${addedFeedback ? 'added' : ''}`} onClick={handleAdd}>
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
                Thêm vào giỏ
              </>
            )}
          </button>
        </div>
      </div>

      <div className="food-card-info">
        <div className="food-card-name-row">
          <h3 className="food-card-name">{item.name}</h3>
          {item.badge && (
            <span className={`food-badge badge-${item.badge.toLowerCase()}`}>
              {item.badge}
            </span>
          )}
        </div>
        <p className="food-card-price">{item.price.toLocaleString('vi-VN')} VND</p>
      </div>
    </div>
  );
}
