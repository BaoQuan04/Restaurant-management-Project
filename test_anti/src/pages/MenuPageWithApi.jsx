/**
 * MenuPageWithApi.jsx
 * ──────────────────────────────────────────────────────────────
 * Ví dụ demo cách fetch dữ liệu THỰC từ Backend API thay vì
 * dùng file menuData.js tĩnh. Dùng để test kết nối FE-BE.
 *
 * Thay MenuPageRoute trong App.jsx bằng component này để test.
 * ──────────────────────────────────────────────────────────────
 */

import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import FoodCard from '../components/FoodCard';
import Cart from '../components/Cart';
import Navbar from '../components/Navbar';
import { useCategories, useProductsByCategory } from '../hooks/useApi';

// ─── Loading Spinner ─────────────────────────────────────────
function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}>
      <div
        style={{
          width: 40,
          height: 40,
          border: '3px solid #e8f5e9',
          borderTop: '3px solid #4caf50',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
        }}
      />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ─── Error Box ───────────────────────────────────────────────
function ErrorBox({ message, onRetry }) {
  return (
    <div
      style={{
        textAlign: 'center',
        padding: '60px 24px',
        color: '#c62828',
      }}
    >
      <p style={{ fontSize: 18, marginBottom: 12 }}>⚠️ {message}</p>
      <button
        onClick={onRetry}
        style={{
          padding: '8px 20px',
          background: '#4caf50',
          color: '#fff',
          border: 'none',
          borderRadius: 8,
          cursor: 'pointer',
          fontWeight: 600,
        }}
      >
        Thử lại
      </button>
    </div>
  );
}

// ─── Category Tabs (dùng dữ liệu từ API) ─────────────────────
function ApiCategoryTabs({ categories, activeId, onChange }) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 8,
        padding: '12px 24px',
        overflowX: 'auto',
        background: '#fff',
        borderBottom: '1px solid #e8f5e9',
      }}
    >
      {categories.map((cat) => (
        <button
          key={cat.categoryId}
          onClick={() => onChange(cat.categoryId, cat.name)}
          style={{
            padding: '8px 18px',
            borderRadius: 20,
            border: 'none',
            background: activeId === cat.categoryId ? '#4caf50' : '#f1f8e9',
            color: activeId === cat.categoryId ? '#fff' : '#2e7d32',
            fontWeight: 600,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            transition: 'all 0.2s',
          }}
        >
          {cat.name}
        </button>
      ))}
    </div>
  );
}

// ─── Product list cho 1 category ─────────────────────────────
function ProductList({ categoryId, onAddToCart, onViewDetail }) {
  const { data: products, loading, error, refetch } = useProductsByCategory(categoryId);
  const [page, setPage] = useState(1);
  const ITEMS_PER_PAGE = 12;

  // Hooks phải gọi trước mọi early return
  React.useEffect(() => setPage(1), [categoryId]);

  const mapped = useMemo(() => {
    if (!products) return [];
    return products.map((p) => ({
      id: p.productId,
      name: p.name,
      price: p.price,
      image: p.imageUrl,
      badge: p.status === 'OUT_OF_STOCK' ? 'HẾT HÀNG' : null,
      rating: 4.5,
      reviewCount: 0,
      description: p.description,
      unit: p.unitName,
      status: p.status,
      ingredients: (p.productIngredients || []).map((pi) => ({
        name: pi.ingredient?.name,
        amount: pi.requiredAmount,
      })),
    }));
  }, [products]);

  const totalPages = Math.max(1, Math.ceil(mapped.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * ITEMS_PER_PAGE;
  const paged = mapped.slice(start, start + ITEMS_PER_PAGE);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    const startNum = Math.max(1, Math.min(page - half, totalPages - maxButtons + 1));
    const endNum = Math.min(totalPages, startNum + maxButtons - 1);
    return Array.from({ length: endNum - startNum + 1 }, (_, index) => startNum + index);
  }, [page, totalPages]);

  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={refetch} />;
  if (!products || products.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: 60, color: '#888' }}>
        <span style={{ fontSize: 40 }}>🍽️</span>
        <p>Chưa có món ăn trong danh mục này</p>
      </div>
    );
  }

  return (
    <>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          gap: 20,
          padding: '24px',
        }}
      >
        {paged.map((item) => (
          <FoodCard
            key={item.id}
            item={item}
            onAddToCart={onAddToCart}
            onViewDetail={() => onViewDetail(item.id)}
          />
        ))}
      </div>

      {mapped.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, padding: '12px 0 36px' }}>
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
            ‹
          </button>
          {pageNumbers.map(n => (
            <button key={n} onClick={() => setPage(n)} style={{ fontWeight: page === n ? 700 : 400 }}>
              {n}
            </button>
          ))}
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
            ›
          </button>
        </div>
      )}
    </>
  );
}

// ─── Main Demo Page ───────────────────────────────────────────
export default function MenuPageWithApi({ cart }) {
  const navigate = useNavigate();
  const { data: categories, loading: catLoading, error: catError, refetch: refetchCats } = useCategories();

  const [activeCategoryId, setActiveCategoryId] = useState(null);
  const [activeCategoryName, setActiveCategoryName] = useState('');

  // Chọn category đầu tiên khi load xong
  React.useEffect(() => {
    if (categories && categories.length > 0 && !activeCategoryId) {
      setActiveCategoryId(categories[0].categoryId);
      setActiveCategoryName(categories[0].name);
    }
  }, [categories, activeCategoryId]);

  return (
    <>
      <Navbar currentPage="menu" />

      {/* Category Tabs */}
      {catLoading && <div style={{ padding: 20, textAlign: 'center' }}>Đang tải danh mục...</div>}
      {catError && <ErrorBox message={catError} onRetry={refetchCats} />}
      {categories && (
        <ApiCategoryTabs
          categories={categories}
          activeId={activeCategoryId}
          onChange={(id, name) => { setActiveCategoryId(id); setActiveCategoryName(name); }}
        />
      )}

      {/* Product Grid */}
      <main style={{ minHeight: '80vh', background: '#f9fbe7' }}>
        {activeCategoryId && (
          <ProductList
            categoryId={activeCategoryId}
            onAddToCart={cart.addToCart}
            onViewDetail={(id) => navigate(`/menu/${id}`)}
          />
        )}
      </main>

      {/* Cart */}
      {cart.totalCount > 0 && (
        <button
          style={{
            position: 'fixed', bottom: 24, right: 24,
            background: '#4caf50', color: '#fff',
            border: 'none', borderRadius: '50%',
            width: 56, height: 56, fontSize: 22,
            cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          }}
          onClick={() => cart.setCartOpen(true)}
        >
          🛒
          <span style={{
            position: 'absolute', top: -6, right: -6,
            background: '#e53935', color: '#fff',
            borderRadius: '50%', width: 20, height: 20,
            fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {cart.totalCount}
          </span>
        </button>
      )}
      {cart.cartOpen && (
        <Cart
          items={cart.cartItems}
          onClose={() => cart.setCartOpen(false)}
          onRemove={cart.removeFromCart}
          onClear={cart.clearCart}
        />
      )}
    </>
  );
}
