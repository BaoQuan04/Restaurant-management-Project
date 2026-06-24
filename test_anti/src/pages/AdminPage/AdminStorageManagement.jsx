import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/apiService';
import AdminIcon from './AdminIcon';
import './AdminManagement.css';

function isAdminUser(user) {
  if (!user) return false;
  const username = typeof user === 'string' ? user : (user.username ?? '');
  const roles = typeof user === 'string' ? [] : (user.roles ?? []);
  const rolesUpper = roles.map(r => String(r).toUpperCase());
  if (rolesUpper.some(r => r.includes('ADMIN'))) return true;
  if (username.toLowerCase() === 'admin') return true;
  return false;
}

const ITEMS_PER_PAGE = 8;

function getIngredientStatus(quantity) {
  return Number(quantity || 0) < 30 ? 'low' : 'ok';
}

export default function AdminStorageManagement({ currentUser }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ ingredientId: '', name: '', quantity: '' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isAdmin = isAdminUser(currentUser);

  const loadData = async (currentPage = page) => {
    setLoading(true);
    setError('');
    try {
      const response = await api.ingredients.getAll(currentPage - 1, ITEMS_PER_PAGE);
      setItems(Array.isArray(response?.content) ? response.content : Array.isArray(response) ? response : []);
      setTotalPages(response?.totalPages ?? 1);
      setTotalElements(response?.totalElements ?? 0);
    } catch (err) {
      setError(err.message || 'Không tải được dữ liệu kho.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadData(page);
  }, [isAdmin, page]);

  // Client-side search filter on current page
  const filteredItems = useMemo(() => {
    return items.filter(item => !search.trim() || item.name?.toLowerCase().includes(search.trim().toLowerCase()));
  }, [items, search]);

  const pageNumbers = useMemo(() => {
    const maxBtns = 5;
    const half = Math.floor(maxBtns / 2);
    const start = Math.max(1, Math.min(page - half, totalPages - maxBtns + 1));
    const end = Math.min(totalPages, start + maxBtns - 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  useEffect(() => { setPage(1); }, [search]);

  const resetForm = () => setForm({ ingredientId: '', name: '', quantity: '' });

  const saveIngredient = async (event) => {
    event.preventDefault();
    const payload = { name: form.name.trim(), quantity: Number(form.quantity) };
    try {
      if (form.ingredientId) {
        await api.ingredients.update(form.ingredientId, payload);
      } else {
        await api.ingredients.create(payload);
      }
      resetForm();
      await loadData(page);
    } catch (err) {
      setError(err.message || 'Lưu nguyên liệu thất bại.');
    }
  };

  const startEdit = (item) => {
    setForm({
      ingredientId: item.ingredientId,
      name: item.name || '',
      quantity: item.quantity ?? '',
    });
  };

  const deleteIngredient = async (id) => {
    if (!window.confirm('Xóa nguyên liệu này khỏi kho?')) return;
    try {
      await api.ingredients.delete(id);
      await loadData(page);
    } catch (err) {
      setError(err.message || 'Xóa nguyên liệu thất bại.');
    }
  };

  if (!isAdmin) {
    return (
      <div className="adm-page">
        <div className="adm-denied">
          <h2>Truy cập bị từ chối</h2>
          <p>Bạn cần tài khoản admin để quản lý kho.</p>
        </div>
      </div>
    );
  }

  return (
    <main className="adm-page adm-storage-page">
      {/* <section className="adm-header">
        <div>
          <h1>Quản lý kho</h1>
          <p>Quản lý nguyên liệu và số lượng tồn kho.</p>
        </div>
      </section> */}

      {error && <div className="adm-alert">{error}</div>}

      <section className="adm-storage-summary">
        <aside className="adm-stat">
          <span>Tổng nguyên liệu</span>
          <strong>{totalElements}</strong>
        </aside>
        <form className="adm-storage-form" onSubmit={saveIngredient}>
          <h2>{form.ingredientId ? 'Cập nhật nguyên liệu' : 'Nhập nguyên liệu'}</h2>
          <div className="adm-storage-form-row">
            <label>
              Tên nguyên liệu
              <input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Ví dụ: Khoai tây, Hành tây..."
                required
              />
            </label>
            <label>
              Số lượng
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.quantity}
                onChange={e => setForm({ ...form, quantity: e.target.value })}
                placeholder="0.00"
                required
              />
            </label>
            <button className="adm-btn primary adm-storage-submit">
              <AdminIcon name={form.ingredientId ? 'save' : 'plus'} />
              {form.ingredientId ? 'Cập nhật' : 'Thêm vào kho'}
            </button>
            {form.ingredientId && <button type="button" className="adm-btn" onClick={resetForm}>Hủy sửa</button>}
          </div>
        </form>
      </section>

      <section className="adm-panel">
        <div className="adm-table-head">
          <h2>Danh sách kho</h2>
          <div className="adm-search">
            <span className="adm-search-icon"><AdminIcon name="search" /></span>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm nguyên liệu..." />
          </div>
        </div>

        {loading ? (
          <p className="adm-muted">Đang tải dữ liệu...</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Tên nguyên liệu</th>
                  <th>Số lượng</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map(item => {
                  const status = getIngredientStatus(item.quantity);
                  return (
                    <tr key={item.ingredientId}>
                      <td>
                        <div className="adm-ingredient-cell">
                          <strong>{item.name}</strong>
                        </div>
                      </td>
                      <td>{Number(item.quantity || 0).toLocaleString('vi-VN')} </td>
                      <td>
                        <span className={`adm-stock-badge ${status}`}>
                          {status === 'ok' ? 'Đủ hàng' : 'Sắp hết'}
                        </span>
                      </td>
                      <td>
                        <div className="adm-row-actions">
                          <button className="adm-btn small" onClick={() => startEdit(item)}>
                            <AdminIcon name="edit" />
                            Sửa
                          </button>
                          <button className="adm-btn small danger" onClick={() => deleteIngredient(item.ingredientId)}>
                            <AdminIcon name="trash" />
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredItems.length === 0 && (
                  <tr><td colSpan="4" className="adm-empty">Không có nguyên liệu phù hợp.</td></tr>
                )}
              </tbody>
            </table>
            {totalPages > 1 && (
              <div className="adm-pagination">
                <button type="button" onClick={() => setPage(prev => Math.max(1, prev - 1))} disabled={page === 1}>
                  ‹
                </button>
                {pageNumbers.map(pageNumber => (
                  <button
                    type="button"
                    key={pageNumber}
                    className={page === pageNumber ? 'active' : ''}
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber}
                  </button>
                ))}
                <button type="button" onClick={() => setPage(prev => Math.min(totalPages, prev + 1))} disabled={page === totalPages}>
                  ›
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
