
import { useEffect, useMemo, useRef, useState } from "react";
import "./AdminMenuPage.css";
import CategoryTabs from "../../components/MenuAdm/CategoryTabs";
import DishGrid from "../../components/MenuAdm/DishGrid";
import DishModal from "../../components/MenuAdm/DishModal";
import ErrorBoundary from "../../components/ErrorBoundary";
import { ALL_CATEGORY } from "../../services/productService";
import type { Product, Category } from "../../types/product";
import adminApi from "../../services/adminApiService";
type Ingredient = { ingredientId: string; name: string; quantity: number };
import { useNavigate } from "react-router-dom";
import { useLocation } from "react-router-dom";
import "../../components/AdmLayout/topnavbar.css";
import "../../components/AdmLayout/page.css";

import {
  getProducts,
  getCategories,
  createCategory,
  deleteCategory,
  deleteProduct,
  createProduct,
  updateProduct,
} from "../../services/productService";

export default function AdminMenuPage() {
  const [search, setSearch] = useState("");
  const [categories, setCategories] = useState<Category[]>([ALL_CATEGORY]);
  const [activeCategory, setActiveCategory] = useState<Category>(ALL_CATEGORY);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [storageIngredients, setStorageIngredients] = useState<Ingredient[]>([]);
  const navigate = useNavigate();
  const location = useLocation();
  const boxRef = useRef<HTMLDivElement>(null);
  // Load categories and products
  useEffect(() => {
    loadCategories();
    loadProducts();
    loadStorageIngredients();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const loadCategories = async () => {
    try {
      const data = await getCategories();
      const realCategories = data.map((c: Category) => ({ ...c, categoryId: c.categoryId || '' }));
      setCategories([ALL_CATEGORY, ...realCategories]);
    } catch (err) {
      console.error("Load categories failed", err);
    } finally {
      setLoadingCategories(false);
    }
  };

  const loadStorageIngredients = async () => {
    try {
      const data = await getIngredients();
      setStorageIngredients(data);
    } catch (err) {
      console.error("Load storage ingredients failed", err);
    }
  };

  const loadProducts = async () => {
    try {
      const data = await getProducts();
      setProducts(data);
    } catch (err) {
      console.error("Load products failed", err);
    }
  };

  // Filter products by active category and search query
  const filtered = useMemo(() => {
    return products.filter((product) => {
      // Match category: show all if "Tất cả" is selected, otherwise match by category UUID
      const matchesCategory =
        activeCategory.categoryId === "" ||
        product.category?.categoryId === activeCategory.categoryId;

      // Match search query (case-insensitive substring match)
      const matchesSearch =
        search.trim() === "" ||
        product.name.toLowerCase().includes(search.trim().toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [products, activeCategory, search]);

  // Modal
  const openModal = (product: Product | null = null) => {
    setEditingProduct(product);
    setIsModalOpen(true);
  };

  // Save product (create / update)
  const handleSaveProduct = async (productData: Omit<Product, "productId"> & { productId?: string }) => {
    try {
      const categoryId = productData.category?.categoryId || activeCategory.categoryId || categories[1]?.categoryId || "";

      if (productData.productId) {
        await updateProduct(productData.productId, productData);
      } else {
        const { category, productId, ...rest } = productData;
        await createProduct(rest, categoryId);
      }

      await loadProducts();
      setActiveCategory(ALL_CATEGORY);
    } catch (err) {
      console.error("Save failed", err);
      throw err;
    }
  };

  // Delete
  const handleDelete = async (id: string) => {
    try {
      await deleteProduct(id);
      await loadProducts();
    } catch (err) {
      console.error("Delete failed", err);
    }
  };

  /**
   * Add a new category — calls the backend API and refreshes the list.
   * Prevents duplicate names (case-sensitive).
   */
  const handleAddCategory = async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed || categories.some(c => c.name === trimmed)) return;
    setCategoryError(null);
    try {
      await createCategory({ name: trimmed });
      await loadCategories();
    } catch (err) {
      console.error("Add category failed", err);
      setCategoryError(`Thêm danh mục thất bại: ${(err as Error)?.message ?? "Lỗi không xác định"}`);
    }
  };


  const handleRemoveCategory = async (catId: string) => {
    setCategoryError(null);
    try {
      await deleteCategory(catId);
      await loadCategories();
      if (activeCategory.categoryId === catId) {
        setActiveCategory(ALL_CATEGORY);
      }
    } catch (err) {
      console.error("Remove category failed", err);
      setCategoryError(`Xóa danh mục thất bại: ${(err as Error)?.message ?? "Lỗi không xác định"}`);
    }
  };

  if (loadingCategories) {
    return <div>Loading...</div>;
  }
    const handleClick = () => {
      setOpen(true);
    };


  return (
    <div className="admin-page">
      <div className="main">
      <header className="topbar">
        <div className="topbar-brand">
          <div>
            <div className="topbar-title">Viet Admin</div>
          </div>
        </div>

        <nav className="topbar-nav">
          <a className={`topbar-link ${location.pathname === "/admin/reservation" ? "active" : ""}`}
            onClick={() => navigate("/admin/reservation")}>
            Đặt bàn
          </a>
          <a 
            className={`topbar-link ${location.pathname === "/admin/menu" ? "active" : ""}`}
            onClick={() => navigate("/admin/menu")}>
            Thực đơn
          </a>
          <a  className={`topbar-link ${location.pathname === "/admin/storage" ? "active" : ""}`}
              onClick={() => navigate("/admin/storage")}>
            Nhà kho
          </a>
          <a  className="topbar-link"
              onClick={() => navigate("/")}
              style={{ color: "#d97706", fontWeight: "bold" }}>
            🏠 Trang chủ
          </a>
        </nav>


      </header>

      <main className="main">

        {categoryError && (
          <div style={{ color: "#dc3545", padding: "6px 12px", fontSize: "0.875rem" }}>
            ⚠️ {categoryError}
          </div>
        )}
        
        <div className="category-bar">
          <CategoryTabs
          categories={categories.map(c => ({ id: c.categoryId, name: c.name }))}
          active={activeCategory.name}
          onChange={(name) => {
            const cat = categories.find(c => c.name === name) || ALL_CATEGORY;
            setActiveCategory(cat);
          }}
          onAdd={handleAddCategory}
          onRemove={handleRemoveCategory}
        />
            <div ref={boxRef} className={`search-box ${open ? "active" : ""}`}>
              <div className="search-icon-wrapper">
              <button className="search-icon" onClick={handleClick}>
                🔍
              </button>
              </div>
              <input
                ref={inputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm món ăn..."
              />
            </div>
            
          </div>

        <DishGrid
          dishes={filtered}
          onAdd={() => openModal(null)}
          onEdit={(product) => openModal(product)}
          onDelete={handleDelete}
        />
      </main>

      <ErrorBoundary>
        <DishModal
          open={isModalOpen}
          dish={editingProduct}
          categories={categories.slice(1)}
          storageIngredients={storageIngredients}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveProduct}
        />
      </ErrorBoundary>
    </div>
    </div>
  );
}


