import React from 'react';
import './Cart.css';

export default function Cart({ items, onClose, onRemove, onClear, onOrder }) {
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  return (
    <div className="cart-overlay" onClick={onClose}>
      <div className="cart-drawer" onClick={e => e.stopPropagation()}>
        <div className="cart-header">
          <h2 className="cart-title">🛒 Giỏ hàng</h2>
          <button className="cart-close" onClick={onClose}>✕</button>
        </div>

        {items.length === 0 ? (
          <div className="cart-empty">
            <span>🍜</span>
            <p>Chưa có món nào</p>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {items.map(item => (
                <div key={item.id} className="cart-item">
                  <img src={item.image} alt={item.name} className="cart-item-img" />
                  <div className="cart-item-info">
                    <p className="cart-item-name">{item.name}</p>
                    <p className="cart-item-price">{item.price.toLocaleString('vi-VN')} VND × {item.qty}</p>
                  </div>
                  <button className="cart-remove" onClick={() => onRemove(item.id)}>✕</button>
                </div>
              ))}
            </div>
            <div className="cart-footer">
              <div className="cart-total">
                <span>Tổng cộng</span>
                <span className="cart-total-amount">{total.toLocaleString('vi-VN')} VND</span>
              </div>
              <button className="cart-order-btn" onClick={onOrder}>Đặt hàng ngay</button>
              <button className="cart-clear-btn" onClick={onClear}>Xóa tất cả</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
