import React, { useState } from 'react';
import api from '../../services/apiService';
import AdminIcon from './AdminIcon';

export default function AddIngredientModal({ existingItems = [], onClose, onSaved }) {
  const [inputForm, setInputForm] = useState({ name: '', quantity: '' });
  const [queue, setQueue] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const [editDraft, setEditDraft] = useState({ name: '', quantity: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dupWarning, setDupWarning] = useState('');

  const addToQueue = () => {
    const name = inputForm.name.trim();
    const qty = Number(inputForm.quantity);
    if (!name || isNaN(qty) || qty < 0) return;
    const inQueue = queue.some(item => item.name.toLowerCase() === name.toLowerCase());
    if (inQueue) {
      setDupWarning(`"${name}" đã có trong danh sách chuẩn bị nhập.`);
      return;
    }
    const inStorage = existingItems.some(item => item.name?.toLowerCase() === name.toLowerCase());
    if (inStorage) {
      setDupWarning(`"${name}" đã tồn tại trong kho. Dùng chức năng Cập nhật để thay đổi số lượng.`);
      return;
    }
    setDupWarning('');
    setQueue(prev => [...prev, { name, quantity: qty }]);
    setInputForm({ name: '', quantity: '' });
  };

  const removeFromQueue = (index) => {
    setQueue(prev => prev.filter((_, i) => i !== index));
    if (editingIndex === index) setEditingIndex(null);
  };

  const startEdit = (index) => {
    setEditingIndex(index);
    setEditDraft({ name: queue[index].name, quantity: queue[index].quantity });
  };

  const saveEdit = (index) => {
    const name = editDraft.name.trim();
    const qty = Number(editDraft.quantity);
    if (!name || isNaN(qty) || qty < 0) return;
    setQueue(prev => prev.map((item, i) => i === index ? { name, quantity: qty } : item));
    setEditingIndex(null);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addToQueue();
    }
  };

  const saveAll = async () => {
    if (queue.length === 0) return;
    setSaving(true);
    setError('');
    try {
      await Promise.all(queue.map(item => api.ingredients.create(item)));
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message || 'Lưu thất bại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="adm-modal-overlay" onClick={onClose}>
      <div className="adm-modal add-ingredient-modal" onClick={e => e.stopPropagation()}>
        <div className="adm-modal-header">
          <h2>Thêm nhiều nguyên liệu mới</h2>
          <button className="adm-modal-close" onClick={onClose}>×</button>
        </div>

        <div className="adm-modal-body add-ingredient-body">
          <div className="aim-section">
            <p className="aim-step">1. Nhập thông tin nguyên liệu</p>
            <div className="aim-input-row">
              <input
                className="aim-input"
                value={inputForm.name}
                onChange={e => { setInputForm(f => ({ ...f, name: e.target.value })); setDupWarning(''); }}
                onKeyDown={handleKeyDown}
                placeholder="Tên nguyên liệu (Vd: Cà chua)"
                autoFocus
              />
              <input
                className="aim-input aim-input-qty"
                type="number"
                min="0"
                step="0.01"
                value={inputForm.quantity}
                onChange={e => setInputForm(f => ({ ...f, quantity: e.target.value }))}
                onKeyDown={handleKeyDown}
                placeholder="Số lượng"
              />
              <button
                className="adm-btn small"
                onClick={addToQueue}
                disabled={!inputForm.name.trim() || inputForm.quantity === ''}
              >
                <AdminIcon name="plus" />
                Thêm vào danh sách
              </button>
            </div>
            {dupWarning && <p className="aim-dup-warning">{dupWarning}</p>}
          </div>

          <div className="aim-section">
            <p className="aim-step">2. Danh sách nguyên liệu chuẩn bị nhập ({queue.length} món)</p>
            <div className="aim-table-wrap">
              <table className="aim-table">
                <thead>
                  <tr>
                    <th>Tên nguyên liệu</th>
                    <th style={{ width: 110 }}>Số lượng</th>
                    <th style={{ width: 120 }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="adm-muted aim-empty">
                        Chưa có nguyên liệu nào. Nhập tên và số lượng rồi nhấn "Thêm vào danh sách".
                      </td>
                    </tr>
                  ) : queue.map((item, i) => (
                    <tr key={i}>
                      <td>
                        {editingIndex === i
                          ? <input className="aim-inline-input" value={editDraft.name} onChange={e => setEditDraft(d => ({ ...d, name: e.target.value }))} autoFocus />
                          : item.name}
                      </td>
                      <td>
                        {editingIndex === i
                          ? <input className="aim-inline-input aim-inline-qty" type="number" min="0" step="0.01" value={editDraft.quantity} onChange={e => setEditDraft(d => ({ ...d, quantity: e.target.value }))} />
                          : item.quantity}
                      </td>
                      <td>
                        {editingIndex === i ? (
                          <div className="aim-actions">
                            <button className="aim-action-btn save" onClick={() => saveEdit(i)}>Lưu</button>
                            <button className="aim-action-btn" onClick={() => setEditingIndex(null)}>Hủy</button>
                          </div>
                        ) : (
                          <div className="aim-actions">
                            <button className="aim-action-btn edit" onClick={() => startEdit(i)}>
                              <AdminIcon name="edit" />
                            </button>
                            <button className="aim-action-btn remove" onClick={() => removeFromQueue(i)}>
                              <AdminIcon name="trash" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {error && <p className="adm-alert" style={{ margin: 0 }}>{error}</p>}
        </div>

        <div className="adm-modal-footer">
          <button className="adm-btn" onClick={onClose}>Hủy</button>
          <button
            className="adm-btn primary"
            onClick={saveAll}
            disabled={queue.length === 0 || saving}
          >
            {saving ? 'Đang lưu...' : 'Lưu vào kho'}
          </button>
        </div>
      </div>
    </div>
  );
}
