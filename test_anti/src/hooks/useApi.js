/**
 * useApi.js
 * Custom React hooks để gọi API backend một cách dễ dàng.
 *
 * Cách dùng trong component:
 *   const { data: products, loading, error } = useProducts();
 *   const { data: reviews } = useReviewsByProduct(productId);
 */

import { useState, useEffect, useCallback } from 'react';
import api from '../services/apiService';

// ─────────────────────────────────────────────────────
//  Generic hook factory
// ─────────────────────────────────────────────────────
function useFetch(fetchFn, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFn();
      setData(result);
    } catch (err) {
      setError(err.message || 'Đã xảy ra lỗi');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, refetch: load };
}

// ─────────────────────────────────────────────────────
//  CATEGORIES
// ─────────────────────────────────────────────────────

/** Lấy toàn bộ danh mục */
export function useCategories() {
  return useFetch(() => api.categories.getAll(), []);
}

/** Lấy 1 danh mục theo ID */
export function useCategory(id) {
  return useFetch(() => api.categories.getById(id), [id]);
}

// ─────────────────────────────────────────────────────
//  PRODUCTS
// ─────────────────────────────────────────────────────

/** Lấy toàn bộ sản phẩm */
export function useProducts() {
  return useFetch(() => api.products.getAll(), []);
}

/** Lấy 1 sản phẩm theo ID */
export function useProduct(id) {
  return useFetch(() => api.products.getById(id), [id]);
}

/** Lấy sản phẩm theo categoryId */
export function useProductsByCategory(categoryId) {
  return useFetch(() => api.products.getByCategory(categoryId), [categoryId]);
}

// ─────────────────────────────────────────────────────
//  REVIEWS
// ─────────────────────────────────────────────────────

/** Lấy toàn bộ reviews */
export function useReviews() {
  return useFetch(() => api.reviews.getAll(), []);
}

/** Lấy reviews theo productId */
export function useReviewsByProduct(productId) {
  return useFetch(() => api.reviews.getByProduct(productId), [productId]);
}

// ─────────────────────────────────────────────────────
//  INGREDIENTS
// ─────────────────────────────────────────────────────

/** Lấy toàn bộ nguyên liệu */
export function useIngredients() {
  return useFetch(() => api.ingredients.getAll(), []);
}
