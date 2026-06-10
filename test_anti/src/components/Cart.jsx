import React, { useState } from 'react';
import './Cart.css';

export default function Cart({ items, onClose, onRemove, onClear, onQtyChange, onOrder, orderLoading, hasOrder, orderLocked, tables, selectedTableId, onTableChange }) {
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const [confirming, setConfirming] = useState(false);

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
                    <p className="cart-item-price">
                      {(item.price * item.qty).toLocaleString('vi-VN')} VND
                    </p>
                  </div>
                  <div className="cart-qty-ctrl">
                    <button
                      className="cart-qty-btn"
                      onClick={() => onQtyChange(item.id, item.qty - 1)}
                    >−</button>
                    <span className="cart-qty-num">{item.qty}</span>
                    <button
                      className="cart-qty-btn"
                      onClick={() => onQtyChange(item.id, item.qty + 1)}
                    >+</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-footer">
              <div className="cart-total">
                <span>Tổng cộng</span>
                <span className="cart-total-amount">{total.toLocaleString('vi-VN')} VND</span>
              </div>
              {tables && (
                <div className="cart-table-select-wrap">
                  <label className="cart-table-label">Chọn bàn</label>
                  <select
                    className="cart-table-select"
                    value={selectedTableId}
                    onChange={e => onTableChange(e.target.value)}
                  >
                    <option value="">-- Chọn bàn --</option>
                    {tables.map(t => (
                      <option key={t.tableId} value={t.tableId}>
                        {t.tableName} ({t.tableStatus})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {confirming ? (
                <div className="cart-confirm-box">
                  <p className="cart-confirm-text">Xác nhận đặt món?</p>
                  <div className="cart-confirm-actions">
                    <button
                      className="cart-confirm-yes"
                      onClick={() => { setConfirming(false); onOrder(); }}
                      disabled={orderLoading}
                    >
                      {orderLoading ? 'Đang xử lý...' : 'Đồng ý'}
                    </button>
                    <button
                      className="cart-confirm-no"
                      onClick={() => setConfirming(false)}
                      disabled={orderLoading}
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  className="cart-order-btn"
                  onClick={() => setConfirming(true)}
                  disabled={orderLoading || orderLocked}
                >
                  {orderLoading ? 'Đang xử lý...' : orderLocked ? 'Đơn không nhận thêm món' : hasOrder ? 'Thêm vào đơn' : 'Tạo đơn hàng'}
                </button>
              )}
              <button className="cart-clear-btn" onClick={onClear}>Xóa tất cả</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
