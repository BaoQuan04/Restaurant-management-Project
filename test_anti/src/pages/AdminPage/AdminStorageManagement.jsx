import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/apiService';
import AdminIcon from './AdminIcon';
import AddIngredientModal from './AddIngredientModal';
import { SkeletonRows } from './AdminSkeleton';
import { useToast } from '../../components/Toast';
import './AdminManagement.css';

function isAdminUser(user) {
  return Array.isArray(user?.roles) && user.roles.map(role => String(role).toUpperCase()).includes('ADMIN');
}

const ITEMS_PER_PAGE = 13;

function getIngredientStatus(quantity) {
  return Number(quantity || 0) < 30 ? 'low' : 'ok';
}

export default function AdminStorageManagement({ currentUser }) {
  const { showToast, toastEl } = useToast();
  const [items, setItems] = useState([]);
  const [productUsage, setProductUsage] = useState({}); // { [ingredientId]: [productName, ...] }
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('az');

  // Inline single edit
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({ name: '', quantity: '' });

  // Bulk edit
  const [bulkMode, setBulkMode] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState(false);

  const isAdmin = isAdminUser(currentUser);

  const loadData = async (currentPage = page, currentSearch = debouncedSearch) => {
    setLoading(true);
    setError('');
    try {
      const response = await api.ingredients.getAll(currentPage - 1, ITEMS_PER_PAGE, currentSearch);
      setItems(Array.isArray(response?.content) ? response.content : Array.isArray(response) ? response : []);
      setTotalPages(response?.totalPages ?? 1);
      setTotalElements(response?.totalElements ?? 0);
    } catch (err) {
      setError(err.message || 'Không tải được dữ liệu kho.');
    } finally {
      setLoading(false);
    }
  };

  const loadProductUsage = async () => {
    try {
      const allProducts = await api.products.getAll();
      const map = {};
      (Array.isArray(allProducts) ? allProducts : []).forEach(product => {
        (product.productIngredients || []).forEach(pi => {
          const ingredientId = pi.ingredient?.ingredientId || pi.ingredientId;
          if (!ingredientId) return;
          if (!map[ingredientId]) map[ingredientId] = [];
          map[ingredientId].push(product.name);
        });
      });
      setProductUsage(map);
    } catch {
      // Không chặn UI nếu lấy danh sách sản phẩm thất bại — chỉ ảnh hưởng cảnh báo, không phải dữ liệu kho.
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadData(page, debouncedSearch);
      loadProductUsage();
    }
  }, [isAdmin, page, debouncedSearch]);

  // Debounce search: 300ms sau khi gõ → cập nhật debouncedSearch + reset page 1 cùng lúc
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const filteredItems = useMemo(() => {
    // Search đã được xử lý ở BE — chỉ cần filter/sort client-side cho trang hiện tại
    let result = items.filter(item => {
      if (filter === 'low' && Number(item.quantity || 0) >= 30) return false;
      return true;
    });
    if (filter === 'az') result = [...result].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi'));
    if (filter === 'za') result = [...result].sort((a, b) => (b.name || '').localeCompare(a.name || '', 'vi'));
    return result;
  }, [items, filter]);

  const pageNumbers = useMemo(() => {
    const maxBtns = 5;
    const half = Math.floor(maxBtns / 2);
    const start = Math.max(1, Math.min(page - half, totalPages - maxBtns + 1));
    const end = Math.min(totalPages, start + maxBtns - 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  useEffect(() => { setPage(1); }, [filter]);


  // --- Inline single edit ---
  const startInlineEdit = (item) => {
    setEditingId(item.ingredientId);
    setEditDraft({ name: item.name ?? '', quantity: item.quantity ?? '' });
  };

  const cancelInlineEdit = () => {
    setEditingId(null);
    setEditDraft({ name: '', quantity: '' });
  };

  const saveInlineEdit = async (id) => {
    try {
      await api.ingredients.patch(id, {
        name: editDraft.name.trim(),
        quantity: Number(editDraft.quantity),
      });
      cancelInlineEdit();
      await loadData(page);
    } catch (err) {
      setError(err.message || 'Lưu nguyên liệu thất bại.');
    }
  };

  const deleteIngredient = async (id, name) => {
    const usedByProducts = productUsage[id];
    if (usedByProducts && usedByProducts.length > 0) {
      const preview = usedByProducts.slice(0, 3).join(', ');
      const more = usedByProducts.length > 3 ? ` và ${usedByProducts.length - 3} món khác` : '';
      showToast(`Không thể xóa "${name}" vì đang được dùng trong công thức của: ${preview}${more}.`, 'warning');
      return;
    }
    if (!window.confirm('Xóa nguyên liệu này khỏi kho?')) return;
    try {
      await api.ingredients.delete(id);
      await loadData(page);
    } catch (err) {
      setError(err.message || 'Xóa nguyên liệu thất bại.');
    }
  };

  // --- Bulk edit helpers ---
  const toggleSelect = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = (e) => {
    if (e.target.checked) {
      setSelected(new Set(filteredItems.map(i => i.ingredientId)));
    } else {
      setSelected(new Set());
    }
  };

  const setDraftField = (id, field, value) => {
    setDrafts(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  };

  const cancelBulk = () => {
    setBulkMode(false);
    setSelected(new Set());
    setDrafts({});
  };

  const saveBulk = async () => {
    setSaving(true);
    try {
      const changedIds = [...selected].filter(id => drafts[id] !== undefined);
      await Promise.all(changedIds.map(id => {
        const original = items.find(i => i.ingredientId === id);
        const payload = {
          name: drafts[id]?.name ?? original?.name,
          quantity: drafts[id]?.quantity !== undefined
            ? Number(drafts[id].quantity)
            : Number(original?.quantity),
        };
        return api.ingredients.patch(id, payload);
      }));
      cancelBulk();
      await loadData(page);
    } catch (err) {
      setError(err.message || 'Lưu hàng loạt thất bại.');
    } finally {
      setSaving(false);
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

  const allChecked = filteredItems.length > 0 && filteredItems.every(i => selected.has(i.ingredientId));

  return (
    <main className="adm-page adm-storage-page">
      {toastEl}
      {error && <div className="adm-alert">{error}</div>}

      {addModalOpen && (
        <AddIngredientModal
          existingItems={items}
          onClose={() => setAddModalOpen(false)}
          onSaved={() => loadData(page)}
        />
      )}

      <section className="adm-panel">
        <div className="adm-table-head">
          <h2 style={{ fontSize: 22 }}>Danh sách kho <span className="adm-muted" style={{ fontSize: 14, fontWeight: 400 }}>({totalElements})</span></h2>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <div className="adm-search">
              <span className="adm-search-icon"><AdminIcon name="search" /></span>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm nguyên liệu..." />
            </div>
            <select
              className="adm-filter-select"
              value={filter}
              onChange={e => setFilter(e.target.value)}
            >
              <option value="az">A-Z</option>
              <option value="za">Z-A</option>
              <option value="low">Sắp hết</option>
            </select>
            {!bulkMode ? (
              <button className="adm-btn small" onClick={() => { setBulkMode(true); cancelInlineEdit(); }}>
                <AdminIcon name="edit" />
                Cập nhật
              </button>
            ) : (
              <span className="adm-muted" style={{ fontSize: 13 }}>Chế độ chỉnh sửa hàng loạt</span>
            )}
            {!bulkMode && (
              <button className="adm-btn small" style={{ background: '#2e7d32', color: '#fff', borderColor: '#2e7d32' }} onClick={() => setAddModalOpen(true)}>
                <AdminIcon name="plus" />
                Thêm
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="adm-table-wrap"><table className="adm-table"><tbody><SkeletonRows rows={8} cols={4} /></tbody></table></div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Tên nguyên liệu</th>
                  <th>Số lượng</th>
                  <th>Trạng thái</th>
                  <th>{bulkMode ? <input type="checkbox" checked={allChecked} onChange={toggleAll} /> : 'Thao tác'}</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map(item => {
                  const id = item.ingredientId;
                  const isInlineEditing = editingId === id;
                  const isSelected = selected.has(id);
                  const multiSelect = selected.size >= 2;

                  const displayQty = isInlineEditing
                    ? editDraft.quantity
                    : bulkMode && isSelected && drafts[id]?.quantity !== undefined
                      ? drafts[id].quantity
                      : item.quantity;
                  const status = getIngredientStatus(displayQty);

                  return (
                    <tr key={id} className={
                      isInlineEditing ? 'adm-row-selected' :
                      bulkMode && isSelected ? 'adm-row-selected' : ''
                    }>
                      <td>
                        {isInlineEditing ? (
                          <input
                            className="adm-inline-input"
                            value={editDraft.name}
                            onChange={e => setEditDraft(d => ({ ...d, name: e.target.value }))}
                            autoFocus
                          />
                        ) : bulkMode && isSelected && !multiSelect ? (
                          <input
                            className="adm-inline-input"
                            value={drafts[id]?.name ?? item.name ?? ''}
                            onChange={e => setDraftField(id, 'name', e.target.value)}
                          />
                        ) : (
                          <div className="adm-ingredient-cell">
                            <strong>{item.name}</strong>
                          </div>
                        )}
                      </td>
                      <td>
                        {isInlineEditing ? (
                          <input
                            className="adm-inline-input"
                            type="number"
                            min="0"
                            step="0.01"
                            value={editDraft.quantity}
                            onChange={e => setEditDraft(d => ({ ...d, quantity: e.target.value }))}
                          />
                        ) : bulkMode && isSelected ? (
                          <input
                            className="adm-inline-input"
                            type="number"
                            min="0"
                            step="0.01"
                            value={drafts[id]?.quantity ?? item.quantity ?? ''}
                            onChange={e => setDraftField(id, 'quantity', e.target.value)}
                          />
                        ) : (
                          Number(item.quantity || 0).toLocaleString('vi-VN')
                        )}
                      </td>
                      <td>
                        <span className={`adm-stock-badge ${status}`}>
                          {status === 'ok' ? 'Đủ hàng' : 'Sắp hết'}
                        </span>
                      </td>
                      <td>
                        {isInlineEditing ? (
                          <div className="adm-row-actions">
                            <button className="adm-btn small primary" style={{ background: '#2e7d32', color: '#fff', borderColor: '#2e7d32' }} onClick={() => saveInlineEdit(id)}>
                              Lưu
                            </button>
                            <button className="adm-btn small" onClick={cancelInlineEdit}>
                              Hủy
                            </button>
                          </div>
                        ) : bulkMode ? (
                          <div className="adm-row-actions">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(id)}
                            />
                          </div>
                        ) : (
                          <div className="adm-row-actions">
                            <button className="adm-btn small" onClick={() => startInlineEdit(item)}>
                              <AdminIcon name="edit" />
                              Sửa
                            </button>
                            <button className="adm-btn small danger" onClick={() => deleteIngredient(id, item.name)}>
                              <AdminIcon name="trash" />
                              Xóa
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredItems.length === 0 && (
                  <tr><td colSpan={4} className="adm-empty">Không có nguyên liệu phù hợp.</td></tr>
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

      {bulkMode && selected.size > 0 && (
        <div className="adm-bulk-bar">
          <div className="adm-bulk-bar-actions">
            <span>Đã chọn <strong>{selected.size}</strong> nguyên liệu</span>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="adm-btn primary" onClick={saveBulk} disabled={saving}>
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
              <button className="adm-btn" onClick={cancelBulk} style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }}>
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {bulkMode && selected.size === 0 && (
        <div className="adm-bulk-bar">
          <div className="adm-bulk-bar-actions">
            <span>Chọn nguyên liệu để chỉnh sửa hàng loạt</span>
            <button className="adm-btn" onClick={cancelBulk} style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }}>
              Thoát chế độ
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
