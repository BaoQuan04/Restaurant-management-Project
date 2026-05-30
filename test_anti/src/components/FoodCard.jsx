import React from 'react';
import './FoodCard.css';

export default function FoodCard({ item, onViewDetail }) {
  return (
    <div className="food-card" onClick={() => onViewDetail && onViewDetail(item)}>
      <div className="food-card-image-wrap">
        <img src={item.image} alt={item.name} className="food-card-img" />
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
