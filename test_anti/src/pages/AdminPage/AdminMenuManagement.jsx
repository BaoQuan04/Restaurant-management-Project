import React, { useEffect, useMemo, useRef, useState } from 'react';
import api from '../../services/apiService';
import AdminIcon from './AdminIcon';
import { SkeletonCards } from './AdminSkeleton';
import './AdminManagement.css';

const emptyDish = {
  productId: '',
  name: '',
  price: '',
  unitName: 'PORTION',
  status: 'AVAILABLE',
  imageUrl: '',
  description: '',
  categoryId: '',
  ingredients: [],
};

const ITEMS_PER_PAGE = 8;

const makeIngredientRow = () => ({
  rowId: crypto.randomUUID(),
  ingredientId: '',
  name: '',
  quantity: 0,
});

function isAdminUser(user) {
  return Array.isArray(user?.roles) && user.roles.map(role => String(role).toUpperCase()).includes('ADMIN');
}

function normalizeImage(url) {
  return url || '/pho_tai.png';
}

function CategoryTabs({
  categories,
  activeCategory,
  addingCategory,
  categoryName,
  categoryInputRef,
  onChange,
  onStartAdd,
  onCategoryNameChange,
  onSubmitAdd,
  onCancelAdd,
  editingCategoryId,
  editingCategoryName,
  onStartEdit,
  onEditNameChange,
  onSubmitEdit,
  onCancelEdit,
  onDeleteCategory,
}) {
  return (
    <div className="adm-category-area" style={{ flex: 1, minWidth: 0, maxWidth: '73%', paddingRight: '20px' }}>
      <div 
        className="adm-category-tabs" 
        role="tablist" 
        aria-label="Danh mục món ăn"
        style={{ flexWrap: 'nowrap', overflowX: 'auto', overflowY: 'visible', paddingTop: '45px', marginTop: '-35px', paddingBottom: '4px', gap: '16px' }}
      >
        <button
          type="button"
          className={activeCategory === 'ALL' ? 'active' : ''}
          onClick={() => onChange('ALL')}
        >
          Tất cả
        </button>
        {categories.map(category => {
          if (editingCategoryId === category.categoryId) {
            return (
              <form
                key={category.categoryId}
                className="adm-category-inline"
                style={{ margin: 0 }}
                onSubmit={(e) => { e.preventDefault(); onSubmitEdit(category.categoryId); }}
                onKeyDown={(e) => { if (e.key === 'Escape') onCancelEdit(); }}
              >
                <input
                  autoFocus
                  value={editingCategoryName}
                  onChange={e => onEditNameChange(e.target.value)}
                  placeholder="Tên danh mục..."
                />
                <button type="submit" className="adm-category-action save" title="Lưu"><AdminIcon name="check" /></button>
                <button type="button" className="adm-category-action cancel" onClick={onCancelEdit} title="Hủy"><AdminIcon name="close" /></button>
              </form>
            );
          }
          return (
            <div
              key={category.categoryId}
              style={{ position: 'relative', display: 'inline-block' }}
              onMouseEnter={(e) => { e.currentTarget.querySelector('.adm-category-actions').style.display = 'flex'; }}
              onMouseLeave={(e) => { e.currentTarget.querySelector('.adm-category-actions').style.display = 'none'; }}
            >
              <button
                type="button"
                className={activeCategory === category.categoryId ? 'active' : ''}
                onClick={() => onChange(category.categoryId)}
              >
                {category.name}
              </button>

              <div 
                className="adm-category-actions"
                style={{
                  display: 'none',
                  position: 'absolute',
                  bottom: '100%',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: '#fff',
                  border: '1px solid #e2ebe4',
                  borderRadius: '8px',
                  padding: '4px',
                  boxShadow: '0 -4px 12px rgba(0,0,0,0.1)',
                  zIndex: 100,
                  gap: '2px',
                  marginBottom: '0px',
                  alignItems: 'center'
                }}
              >
                <button 
                  type="button" 
                  className="adm-icon-btn small" 
                  style={{ background: 'transparent', minWidth: '28px', height: '28px', color: '#607368', padding: 0 }}
                  onClick={(e) => { e.stopPropagation(); onStartEdit(category); }}
                  title="Sửa danh mục"
                >
                  <AdminIcon name="edit" size={14} />
                </button>
                <button 
                  type="button" 
                  className="adm-icon-btn small" 
                  style={{ background: 'transparent', minWidth: '28px', height: '28px', color: '#b42318', padding: 0 }}
                  onClick={(e) => { e.stopPropagation(); onDeleteCategory(category); }}
                  title="Xóa danh mục"
                >
                  <AdminIcon name="trash" size={14} />
                </button>
              </div>
            </div>
          );
        })}
        <button
          type="button"
          className="adm-category-plus"
          title="Thêm danh mục"
          aria-label="Thêm danh mục"
          onClick={onStartAdd}
        >
          <AdminIcon name="plus" />
        </button>
      </div>

      {addingCategory && (
        <form
          className="adm-category-inline"
          onSubmit={onSubmitAdd}
          onKeyDown={(event) => {
            if (event.key === 'Escape') onCancelAdd();
          }}
        >
          <input
            ref={categoryInputRef}
            value={categoryName}
            onChange={event => onCategoryNameChange(event.target.value)}
            placeholder="Tên danh mục..."
          />
          <button className="adm-category-action save" aria-label="Lưu danh mục" title="Lưu danh mục">
            <AdminIcon name="check" />
          </button>
          <button
            type="button"
            className="adm-category-action cancel"
            onClick={onCancelAdd}
            aria-label="Hủy thêm danh mục"
            title="Hủy"
          >
            <AdminIcon name="close" />
          </button>
        </form>
      )}
    </div>
  );
}

function SearchBar({ value, onChange }) {
  return (
    <div className="adm-search">
      <span className="adm-search-icon"><AdminIcon name="search" /></span>
      <input value={value} onChange={event => onChange(event.target.value)} placeholder="Tìm món ăn..." />
    </div>
  );
}

function FoodCard({ product, onEdit, onDelete }) {
  return (
    <article className="adm-dish-card">
      <div className="adm-dish-image">
        <img src={normalizeImage(product.imageUrl)} alt={product.name} loading="lazy" />
        <div className="adm-dish-actions">
          <button title="Sửa món" aria-label="Sửa món" onClick={onEdit}>
            <AdminIcon name="edit" />
          </button>
          <button title="Xóa món" aria-label="Xóa món" onClick={onDelete}>
            <AdminIcon name="trash" />
          </button>
        </div>
      </div>
      <div className="adm-dish-info">
        <strong>{product.name}</strong>
        {product.category?.name && <em>{product.category.name}</em>}
        <span>{Number(product.price || 0).toLocaleString('vi-VN')} VND</span>
      </div>
    </article>
  );
}



function DishModal({ open, dish, categories, storageIngredients, onClose, onSave }) {
  const [form, setForm] = useState(emptyDish);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef(null);

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await api.uploads.uploadImage(file);
      updateForm('imageUrl', url);
    } catch (err) {
      setError('Upload ảnh thất bại: ' + err.message);
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  useEffect(() => {
    if (!open) return;
    const productIngredients = dish?.productIngredients || [];
    setForm({
      productId: dish?.productId || '',
      name: dish?.name || '',
      price: dish?.price || '',
      unitName: 'PORTION',
      status: 'AVAILABLE',
      imageUrl: dish?.imageUrl || '',
      description: dish?.description || '',
      categoryId: dish?.category?.categoryId || categories[0]?.categoryId || '',
      ingredients: productIngredients.map(item => ({
        rowId: crypto.randomUUID(),
        ingredientId: item.ingredient?.ingredientId || item.ingredientId || '',
        name: item.ingredient?.name || item.name || '',
        quantity: item.requiredAmount || item.quantity || 0,
      })),
    });
    setError('');
  }, [categories, dish, open]);

  const updateForm = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  const addIngredient = () => {
    setForm(prev => ({ ...prev, ingredients: [...prev.ingredients, makeIngredientRow()] }));
  };

  const updateIngredient = (rowId, field, value) => {
    setForm(prev => ({
      ...prev,
      ingredients: prev.ingredients.map(item => item.rowId === rowId ? { ...item, [field]: value } : item),
    }));
  };

  const removeIngredient = (rowId) => {
    setForm(prev => ({ ...prev, ingredients: prev.ingredients.filter(item => item.rowId !== rowId) }));
  };

  const selectIngredient = (rowId, ingredientId) => {
    const found = storageIngredients.find(item => item.ingredientId === ingredientId);
    updateIngredient(rowId, 'ingredientId', ingredientId);
    if (found) updateIngredient(rowId, 'name', found.name);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.categoryId || Number(form.price) <= 0) {
      setError('Vui lòng nhập tên món, danh mục và giá hợp lệ.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        ...form,
        price: Number(form.price),
        productIngredients: form.ingredients
          .filter(item => item.name.trim() && Number(item.quantity) > 0)
          .map(item => ({
            requiredAmount: Number(item.quantity),
            ingredient: {
              ingredientId: item.ingredientId,
              name: item.name,
              quantity: 0,
            },
          })),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Lưu món thất bại.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="adm-modal-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <section className="adm-dish-modal">
        <header className="adm-modal-header">
          <h2>{form.productId ? 'Chỉnh sửa món ăn' : 'Thêm món ăn'}</h2>
          <button className="adm-icon-btn" onClick={onClose} aria-label="Đóng">
            <AdminIcon name="close" />
          </button>
        </header>

        <div className="adm-modal-body">
          <div className="adm-modal-main">
            <label>
              Tên món
              <input value={form.name} onChange={event => updateForm('name', event.target.value)} />
            </label>

            <label>
              Mô tả
              <textarea rows="5" value={form.description} onChange={event => updateForm('description', event.target.value)} />
            </label>

            <div className="adm-form-grid adm-form-grid-compact">
              <label>
                Danh mục
                <select value={form.categoryId} onChange={event => updateForm('categoryId', event.target.value)}>
                  <option value="">Chọn danh mục</option>
                  {categories.map(category => (
                    <option key={category.categoryId} value={category.categoryId}>{category.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Giá
                <input type="number" min="0" value={form.price} onChange={event => updateForm('price', event.target.value)} />
              </label>
            </div>

            <div className="adm-recipe">
              <div className="adm-recipe-head">
                <strong>Công thức</strong>
                <button className="adm-btn small primary" onClick={addIngredient}>
                  <AdminIcon name="plus" />
                  Nguyên liệu
                </button>
              </div>
              <div className="adm-recipe-table">
                <div className="adm-recipe-row header">
                  <span>Tên nguyên liệu</span>
                  <span>Số lượng</span>
                  <span>Thao tác</span>
                </div>
                {form.ingredients.map(item => (
                  <div className="adm-recipe-row" key={item.rowId}>
                    <select value={item.ingredientId} onChange={event => selectIngredient(item.rowId, event.target.value)}>
                      <option value="">Chọn nguyên liệu</option>
                      {storageIngredients.map(ingredient => (
                        <option key={ingredient.ingredientId} value={ingredient.ingredientId}>{ingredient.name}</option>
                      ))}
                    </select>
                    <input type="number" min="0" value={item.quantity} onChange={event => updateIngredient(item.rowId, 'quantity', event.target.value)} />
                    <button className="adm-icon-btn" onClick={() => removeIngredient(item.rowId)} aria-label="Xóa nguyên liệu">
                      <AdminIcon name="trash" />
                    </button>
                  </div>
                ))}
                {form.ingredients.length === 0 && <div className="adm-recipe-empty">Chưa có nguyên liệu trong công thức.</div>}
              </div>
            </div>
          </div>

          <aside className="adm-modal-aside">
            <div className="adm-image-head">
              <strong>Hình ảnh</strong>
              <span>JPG, PNG</span>
            </div>
            <div className="adm-image-preview" style={{ marginBottom: '12px' }}>
              {form.imageUrl ? <img src={normalizeImage(form.imageUrl)} alt={form.name || 'Dish'} /> : <span>Chưa có hình</span>}
            </div>

            {/* Nút upload file → gọi POST /upload/image → tự điền imageUrl */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleImageFileChange}
            />
            <button
              type="button"
              className="adm-btn"
              style={{ width: '100%', marginBottom: '8px' }}
              disabled={uploadingImage}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadingImage ? 'Đang tải lên...' : '📁 Tải ảnh lên'}
            </button>

            <input
              style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
              value={form.imageUrl}
              onChange={event => updateForm('imageUrl', event.target.value)}
              placeholder="Hoặc dán link ảnh trực tiếp vào đây"
            />
          </aside>
        </div>

        <footer className="adm-modal-footer">
          {error && <span className="adm-modal-error">{error}</span>}
          <button className="adm-btn" onClick={onClose}>Hủy bỏ</button>
          <button className="adm-btn primary" onClick={handleSave} disabled={saving}>
            {!saving && <AdminIcon name="save" />}
            {saving ? 'Đang lưu...' : 'Xác nhận'}
          </button>
        </footer>
      </section>
    </div>
  );
}

export default function AdminMenuManagement({ currentUser }) {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [storageIngredients, setStorageIngredients] = useState([]);
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [categoryName, setCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [modal, setModal] = useState({ open: false, dish: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const categoryAreaRef = useRef(null);
  const categoryInputRef = useRef(null);

  const isAdmin = isAdminUser(currentUser);

  // Fetch categories and storage ingredients only once (or on demand)
  const loadInitialData = async () => {
    try {
      const [catRes, ingRes] = await Promise.all([
        api.categories.getAll(),
        api.ingredients.getAllFlat()
      ]);
      setCategories(Array.isArray(catRes) ? catRes : []);
      setStorageIngredients(Array.isArray(ingRes) ? ingRes : []);
    } catch (err) {
      console.error('Failed to load initial data', err);
    }
  };

  const loadData = async (currentPage = page, currentCategory = activeCategory, currentSearch = debouncedSearch, skipLoading = false) => {
    if (!skipLoading) setLoading(true);
    setError('');
    try {
      let productRes;
      if (currentCategory === 'ALL') {
        productRes = await api.products.getAllPaged(currentPage - 1, ITEMS_PER_PAGE, currentSearch);
      } else {
        productRes = await api.products.getByCategoryPaged(currentCategory, currentPage - 1, ITEMS_PER_PAGE, currentSearch);
      }
      setProducts(Array.isArray(productRes?.content) ? productRes.content : Array.isArray(productRes) ? productRes : []);
      setTotalPages(productRes?.totalPages ?? 1);
      setTotalElements(productRes?.totalElements ?? 0);
    } catch (err) {
      setError(err.message || 'Không tải được dữ liệu thực đơn.');
    } finally {
      setLoading(false);
    }
  };

  const ensureStorageIngredients = async () => {
    if (storageIngredients.length > 0) return storageIngredients;

    try {
      const ingredientRes = await api.ingredients.getAll();
      const list = Array.isArray(ingredientRes) ? ingredientRes : [];
      setStorageIngredients(list);
      return list;
    } catch (err) {
      setError(err.message || 'Không tải được dữ liệu nguyên liệu.');
      return [];
    }
  };

  const openDishModal = (dish) => {
    setModal({ open: true, dish });
    ensureStorageIngredients();
  };

  useEffect(() => {
    if (isAdmin) {
      loadInitialData();
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      loadData(page, activeCategory, debouncedSearch);
    }
  }, [isAdmin, page, activeCategory, debouncedSearch]);

  useEffect(() => {
    if (!addingCategory) return undefined;

    categoryInputRef.current?.focus();

    const handlePointerDown = (event) => {
      if (!categoryAreaRef.current?.contains(event.target)) {
        setAddingCategory(false);
        setCategoryName('');
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [addingCategory]);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    const start = Math.max(1, Math.min(page - half, totalPages - maxButtons + 1));
    const end = Math.min(totalPages, start + maxButtons - 1);
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }, [page, totalPages]);

  useEffect(() => {
    setPage(1);
  }, [activeCategory]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const addCategory = async (event) => {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name) return;
    try {
      await api.categories.create({ name });
      setCategoryName('');
      setAddingCategory(false);
      await loadInitialData();
    } catch (err) {
      setError(err.message || 'Thêm danh mục thất bại.');
    }
  };

  const cancelAddCategory = () => {
    setAddingCategory(false);
    setCategoryName('');
  };

  const startEditCategory = (category) => {
    setEditingCategoryId(category.categoryId);
    setEditingCategoryName(category.name);
  };

  const cancelEditCategory = () => {
    setEditingCategoryId(null);
    setEditingCategoryName('');
  };

  const submitEditCategory = async (categoryId) => {
    const name = editingCategoryName.trim();
    if (!name) return;
    try {
      await api.categories.patch(categoryId, { name });
      setEditingCategoryId(null);
      setEditingCategoryName('');
      await loadInitialData();
    } catch (err) {
      setError(err.message || 'Sửa danh mục thất bại.');
    }
  };

  const deleteCategory = async (category) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa danh mục "${category.name}"?`)) return;
    try {
      await api.categories.delete(category.categoryId);
      if (activeCategory === category.categoryId) {
        setActiveCategory('ALL');
      }
      await loadInitialData();
      await loadData(page, activeCategory === category.categoryId ? 'ALL' : activeCategory);
    } catch (err) {
      setError(err.message || 'Xóa danh mục thất bại (có thể do danh mục còn sản phẩm).');
    }
  };

  const saveProduct = async (form) => {
    const categoryId = form.categoryId;
    const payload = {
      name: form.name.trim(),
      price: Number(form.price),
      unitName: 'PORTION',
      status: 'AVAILABLE',
      imageUrl: form.imageUrl.trim(),
      description: form.description.trim(),
      productIngredients: form.productIngredients,
    };

    if (form.productId) {
      await api.products.patch(form.productId, { ...payload, category: { categoryId } });
      // Update in-place to avoid position bounce caused by server reordering
      const categoryObj = categories.find(c => c.categoryId === categoryId);
      setProducts(prev => prev.map(p =>
        p.productId === form.productId
          ? { ...p, ...payload, category: { categoryId, name: categoryObj?.name || '' } }
          : p
      ));
    } else {
      await api.products.create(categoryId, payload);
      await loadData(page, activeCategory, debouncedSearch, true);
    }
  };

  const deleteProduct = async (id) => {
    if (!window.confirm('Xóa món này khỏi thực đơn?')) return;
    try {
      await api.products.delete(id);
      await loadData(page, activeCategory);
    } catch (err) {
      setError(err.message || 'Xóa món thất bại.');
    }
  };

  if (!isAdmin) {
    return (
      <div className="adm-page">
        <div className="adm-denied">
          <h2>Truy cập bị từ chối</h2>
          <p>Bạn cần tài khoản admin để quản lý thực đơn.</p>
        </div>
      </div>
    );
  }

  return (
    <main className="adm-page adm-menu-page">
      <section className="adm-menu-hero">
        <div>
          <h1>Quản lý thực đơn</h1>
        </div>
        <SearchBar value={search} onChange={setSearch} />
      </section>

      <section className="adm-page-toolbar" ref={categoryAreaRef} style={{ alignItems: 'flex-start' }}>
        <CategoryTabs
          categories={categories}
          activeCategory={activeCategory}
          addingCategory={addingCategory}
          categoryName={categoryName}
          categoryInputRef={categoryInputRef}
          onChange={setActiveCategory}
          onStartAdd={() => setAddingCategory(prev => !prev)}
          onCategoryNameChange={setCategoryName}
          onSubmitAdd={addCategory}
          onCancelAdd={cancelAddCategory}
          editingCategoryId={editingCategoryId}
          editingCategoryName={editingCategoryName}
          onStartEdit={startEditCategory}
          onEditNameChange={setEditingCategoryName}
          onSubmitEdit={submitEditCategory}
          onCancelEdit={cancelEditCategory}
          onDeleteCategory={deleteCategory}
        />
        <button 
          className="adm-btn primary" 
          onClick={() => openDishModal(null)}
          style={{ flexShrink: 0, height: '42px', padding: '0 20px', whiteSpace: 'nowrap', marginTop: '2px', boxShadow: '0 4px 12px rgba(46, 125, 50, 0.2)' }}
        >
          <AdminIcon name="plus" /> Thêm món mới
        </button>
      </section>

      {error && <div className="adm-alert">{error}</div>}

      {loading ? (
        <section className="adm-dish-grid"><SkeletonCards count={8} /></section>
      ) : (
        <>
          <section className="adm-dish-grid">
            {products.map(product => (
              <FoodCard
                key={product.productId}
                product={product}
                onEdit={() => openDishModal(product)}
                onDelete={() => deleteProduct(product.productId)}
              />
            ))}

          </section>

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
        </>
      )}

      <DishModal
        open={modal.open}
        dish={modal.dish}
        categories={categories}
        storageIngredients={storageIngredients}
        onClose={() => setModal({ open: false, dish: null })}
        onSave={saveProduct}
      />
    </main>
  );
}
