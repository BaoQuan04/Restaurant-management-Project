import React, { useEffect } from 'react';
import './Toast.css';

// Map lỗi tiếng Anh từ backend → thông báo tiếng Việt thân thiện
const ERROR_MAP = {
  'Ingredients are not enough to meet the order': 'Nguyên liệu không đủ, một số món đã hết hàng.',
  'Customer must complete the payment to continue a new order': 'Vui lòng thanh toán đơn hiện tại trước khi đặt mới.',
  'Table is occupied': 'Bàn đang có khách, không thể đặt.',
  'Table not existed': 'Không tìm thấy bàn.',
  'Product not existed': 'Món ăn không tồn tại.',
  'User not existed': 'Không tìm thấy tài khoản.',
  'Order not existed': 'Không tìm thấy đơn hàng.',
};

function resolveMessage(raw) {
  if (!raw) return 'Đã có lỗi xảy ra.';
  return ERROR_MAP[raw] ?? raw;
}

// type: 'error' | 'success' | 'warning'
export default function Toast({ message, type = 'error', duration = 3500, onClose }) {
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(onClose, duration);
    return () => clearTimeout(id);
  }, [message, duration, onClose]);

  if (!message) return null;

  return (
    <div className={`toast toast-${type}`} role="alert">
      <span className="toast-icon">
        {type === 'error'   && '✕'}
        {type === 'success' && '✓'}
        {type === 'warning' && '⚠'}
      </span>
      <span className="toast-text">{resolveMessage(message)}</span>
      <button className="toast-close" onClick={onClose}>✕</button>
    </div>
  );
}

// Hook tiện dụng để quản lý toast state
export function useToast() {
  const [toast, setToast] = React.useState(null); // { message, type }

  const showToast = (message, type = 'error') => setToast({ message, type });
  const hideToast = () => setToast(null);

  const toastEl = toast ? (
    <Toast message={toast.message} type={toast.type} onClose={hideToast} />
  ) : null;

  return { showToast, toastEl };
}
