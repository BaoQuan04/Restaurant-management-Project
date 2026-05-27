import { useEffect, useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./AdminStoragePage.css";
import { getIngredients, type Ingredient } from "../../services/ingredientService";
import { api } from "../../services/authService";
import "../../components/AdmLayout/topnavbar.css";
import "../../components/AdmLayout/page.css";

export default function AdminStoragePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [editingItem, setEditingItem] = useState<Ingredient | null>(null);
  const [items, setItems] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [showAddRow, setShowAddRow] = useState(false);
  const [newName, setNewName] = useState("");
  const [newQuantity, setNewQuantity] = useState("");
  const [search, setSearch] = useState("");
  const getStatus = (quantity: number) => {
  if (quantity === 0) return "OUT_OF_STOCK";
  if (quantity < 10) return "LOW_STOCK";
  return "IN_STOCK";
};

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const data = await getIngredients();
      setItems(data);
    } catch (err) {
      console.error("Load ingredients failed", err);
    } finally {
      setLoading(false);
    }
  };
  const totalItems = items.length;

  const lowStockCount = useMemo(() => {
    return items.filter(i => i.quantity < 10 && i.quantity > 0).length;
  }, [items]);

  const handleUpdate = async () => {
    if (!editingItem) return;

    await api.put(`/ingredients/${editingItem.ingredientId}`, {
      name: newName,
      quantity: Number(newQuantity)
    });

    setEditingItem(null);
    setShowAddRow(false);
    loadData();
  };
  const handleEdit = (item: Ingredient) => {
    setEditingItem(item);
    setNewName(item.name);
    setNewQuantity(item.quantity.toString());
    setShowAddRow(true);
  };

  const filteredItems = useMemo(() => {
    let data = [...items];

    if (filter === "LOW") {
      data = data.filter(i => i.quantity < 10 && i.quantity > 0);
    } else if (filter === "OUT") {
      data = data.filter(i => i.quantity === 0);
    }

    if (search) {
      data = data.filter(i =>
        i.name.toLowerCase().includes(search.toLowerCase())
      );
    }

    return data;
  }, [items, filter, search]);


    const handleAdd = async () => {
      if (!newName || !newQuantity) return;

      await api.post("/ingredients", {
        name: newName,
        quantity: Number(newQuantity)
      });

      // reset
      setNewName("");
      setNewQuantity("");
      setShowAddRow(false);

      loadData(); // reload lại bảng
    };

    const [currentPage, setCurrentPage] = useState(1);

    useEffect(() => {
      setCurrentPage(1);
    }, [filter, search]);


    const itemsPerPage = 5;
    const indexOfLast = currentPage * itemsPerPage;
    const indexOfFirst = indexOfLast - itemsPerPage;
    const currentItems = filteredItems.slice(indexOfFirst, indexOfLast);

    const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const getStatusClass = (status: string) => {
    if (status === "IN_STOCK") return "status green";
    if (status === "LOW_STOCK") return "status orange";
    return "status red";
  };

  const formatStatus = (status: string) => {
    if (status === "IN_STOCK") return "In Stock";
    if (status === "LOW_STOCK") return "Low Stock";
    return "Out of Stock";
  };

  if (loading) return <div>Loading...</div>;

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

        <br></br>
      <div className="cards">
        <div className="card">
          <p>TOTAL ITEMS</p>
          <h2>{totalItems}</h2>
        </div>

        <div className="card">
          <p>LOW STOCK ALERT</p>
          <h2>{lowStockCount}</h2>
        </div>
      </div>

    <div className="actions">

      <div className="search-row">
        <input
          className="search-input"
          placeholder="Search ingredients..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="filter-row">
        <div className="tabs">
          <button 
            className={filter === "ALL" ? "active" : ""}
            onClick={() => setFilter("ALL")}
          >
            All
          </button>

          <button 
            className={filter === "LOW" ? "active" : ""}
            onClick={() => setFilter("LOW")}
          >
            Low Stock
          </button>

          <button 
            className={filter === "OUT" ? "active" : ""}
            onClick={() => setFilter("OUT")}
          >
            Out of Stock
          </button>
        </div>

          <button 
            className="import-btn" 
            onClick={() => {
              setEditingItem(null); 
              setNewName("");        
              setNewQuantity("");
              setShowAddRow(true);
            }}
          >
            + Import Goods
          </button>
      </div>
    </div>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Item Name</th>
              <th>Quantity</th>
              <th>Status</th>
              <th>Last Restocked</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {showAddRow && (
              <tr className="add-row">
                <td>
                  <input
                    placeholder="Tên nguyên liệu"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                </td>

                <td>
                  <input
                    type="number"
                    placeholder="Số lượng"
                    value={newQuantity}
                    onChange={(e) => setNewQuantity(e.target.value)}
                  />
                </td>

                <td>-</td>
                <td>-</td>

                <td>
                  <button 
                    className="add-btn" 
                    onClick={editingItem ? handleUpdate : handleAdd}
                  >
                    {editingItem ? "Cập nhật" : "Thêm vào"}
                  </button>

                  <button 
                    className="cancel-btn" 
                    onClick={() => {
                      setShowAddRow(false);
                      setEditingItem(null);
                      setNewName("");
                      setNewQuantity("");
                    }}
                    >
                      Hủy bỏ
                  </button>
                </td>
              </tr>
                  )}
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: "center" }}>
                        No ingredients found
                      </td>
                    </tr>
                  ) : (
                    currentItems.map((item) => {
                      const status = getStatus(item.quantity);
                      return (
                        <tr key={item.ingredientId}>
                          <td>{item.name}</td>
                          <td>{item.quantity}</td>
                          <td className={getStatusClass(status)}>
                            {formatStatus(status)}
                          </td>
                          <td>{new Date().toLocaleDateString("vi-VN")}</td>
                          <td>
                            <button 
                              className="action-btn edit"
                              onClick={() => handleEdit(item)}
                            >
                              ✏️
                            </button>

                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              <div className="pagination">
                <span>
                  Showing {indexOfFirst + 1} to {Math.min(indexOfLast, filteredItems.length)} of {filteredItems.length} items
                </span>

                <div>
                  <button 
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => prev - 1)}
                  >
                    Previous
                  </button>

                  <button 
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => prev + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
    </div>
  );
}