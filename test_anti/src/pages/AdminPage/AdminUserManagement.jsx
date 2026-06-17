import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SkeletonRows } from './AdminSkeleton';
import api from '../../services/apiService';           // dùng cho uploads (Cloudinary)
import adminApi from '../../services/adminApiService'; // dùng cho các call cần ADMIN
import AdminIcon from './AdminIcon';
import './AdminManagement.css';

const ROLE_FILTERS = ['Tất cả', 'Admin', 'Customer'];
const ITEMS_PER_PAGE = 10;

function formatRole(role) {
  const normalized = String(role || 'CUSTOMER').toUpperCase();
  if (normalized === 'ADMIN') return 'Admin';
  return 'Customer';
}

function getUserId(user) {
  return user.userId || user.userID || user.id || '';
}

function getInitials(name) {
  return String(name || 'User')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map(part => part[0])
    .join('')
    .toUpperCase() || 'U';
}

function normalizeUser(user) {
  const name = user.displayName || user.userName || 'Chưa có tên';
  return {
    id: getUserId(user),
    userName: user.userName || '',
    name,
    email: user.email || 'Chưa có email',
    phone: user.phone || '',
    password: user.password || '',
    originalPassword: user.password || '',
    role: formatRole(user.role),
    backendRole: String(user.role || 'CUSTOMER').toUpperCase(),
    status: user.validToOrder === false ? 'Inactive' : 'Active',
    canOrder: user.validToOrder !== false,
    canReserve: user.validToReserve !== false,
    initials: getInitials(name),
    avatarUrl: user.avatarUrl || user.imageUrl || '',
  };
}

function PermissionSwitch({ checked, disabled, onToggle, label }) {
  return (
    <button
      type="button"
      className={`adm-user-switch ${checked ? 'on' : 'off'}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
    >
      <span className="adm-user-switch-knob" />
    </button>
  );
}

function StatCard({ icon, label, value }) {
  return (
    <article className="adm-user-stat-card">
      <span className="adm-user-stat-icon">{icon}</span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </article>
  );
}

function RoleBadge({ role }) {
  return <span className={`adm-user-role ${role.toLowerCase()}`}>{role}</span>;
}

function StatusBadge({ status }) {
  return (
    <span className={`adm-user-status ${status.toLowerCase()}`}>
      <i />
      {status}
    </span>
  );
}

function UserEditModal({ user, saving, onClose, onSave }) {
  const fileInputRef = useRef(null);
  const [form, setForm] = useState(() => ({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    password: '',
    avatarUrl: user?.avatarUrl || '',
  }));
  const [showPassword, setShowPassword] = useState(false);
  const [fileError, setFileError] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!user) return null;

  const updateField = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSave({ ...form, user });
  };

  const handleAvatarFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFileError('Vui lòng chọn tệp ảnh JPG, PNG hoặc GIF.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFileError('Ảnh vượt quá 5MB.');
      return;
    }

    setUploadingAvatar(true);
    setFileError('');
    try {
      const url = await api.uploads.uploadImage(file);
      updateField('avatarUrl', url);
    } catch (err) {
      setFileError('Upload thất bại: ' + err.message);
    } finally {
      setUploadingAvatar(false);
      event.target.value = '';
    }
  };

  return (
    <div className="adm-user-modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="adm-user-modal" onSubmit={handleSubmit}>
        <button type="button" className="adm-user-modal-close" onClick={onClose} aria-label="Đóng">×</button>

        <header className="adm-user-modal-header">
          <span className="adm-user-modal-icon"><AdminIcon name="userEdit" size={22} /></span>
          <div>
            <h2>Chỉnh sửa người dùng</h2>
            <p>Cập nhật thông tin chi tiết và phân quyền tài khoản</p>
          </div>
        </header>

        <section className="adm-user-avatar-section">
          <div className="adm-user-avatar-large">
            {form.avatarUrl ? <img src={form.avatarUrl} alt={form.name} /> : <span>{getInitials(form.name)}</span>}
          </div>
          <div>
            <p>Hỗ trợ JPG, PNG hoặc GIF. Tối đa 5MB.</p>
            <div className="adm-user-avatar-links">
              <button type="button" disabled={uploadingAvatar} onClick={() => fileInputRef.current?.click()}>
                {uploadingAvatar ? 'Đang tải lên...' : 'Tải lên ảnh mới'}
              </button>
              <span>|</span>
              <button type="button" className="danger" disabled={uploadingAvatar} onClick={() => updateField('avatarUrl', '')}>Gỡ bỏ</button>
            </div>
            {fileError && <small className="adm-user-file-error">{fileError}</small>}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif"
              hidden
              onChange={handleAvatarFile}
            />
          </div>
        </section>

        <section className="adm-user-form-grid">
          <label>
            Tên hiển thị
            <div className="adm-user-input-wrap">
              <AdminIcon name="user" />
              <input value={form.name} onChange={event => updateField('name', event.target.value)} />
            </div>
          </label>

          <label>
            Địa chỉ Email
            <div className="adm-user-input-wrap readonly">
              <AdminIcon name="mail" />
              <input value={form.email} readOnly />
            </div>
            <small>Email là định danh duy nhất và không thể thay đổi.</small>
          </label>

          <label>
            Mật khẩu mới
            <div className="adm-user-input-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={event => updateField('password', event.target.value)}
                placeholder="••••••••"
              />
              <button type="button" onClick={() => setShowPassword(prev => !prev)} aria-label="Ẩn/hiện mật khẩu">
                <AdminIcon name={showPassword ? 'eyeOff' : 'eye'} />
              </button>
            </div>
          </label>

          <label>
            Số điện thoại
            <div className="adm-user-input-wrap">
              <AdminIcon name="phone" />
              <input value={form.phone} onChange={event => updateField('phone', event.target.value)} />
            </div>
          </label>
        </section>

        <footer className="adm-user-modal-footer">
          <button type="button" className="adm-user-cancel-btn" onClick={onClose}>Huỷ</button>
          <button type="submit" className="adm-user-save-btn" disabled={saving}>
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </footer>
      </form>
    </div>
  );
}

export default function AdminUserManagement() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('Tất cả');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [savingUser, setSavingUser] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [togglingFlag, setTogglingFlag] = useState(null); // `${userId}:${field}`

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await adminApi.users.getAll();
      const content = Array.isArray(response) ? response : (response?.content ?? []);
      setUsers(content.map(normalizeUser));
    } catch (err) {
      setError(err.message || 'Không tải được danh sách người dùng.');
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  // Client-side filter + pagination (BE trả về plain list, không có server-side pagination)
  const filteredUsers = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return users.filter(user => {
      const matchesKeyword = !keyword ||
        user.name.toLowerCase().includes(keyword) ||
        user.email.toLowerCase().includes(keyword);
      const matchesRole = roleFilter === 'Tất cả' || user.role === roleFilter;
      return matchesKeyword && matchesRole;
    });
  }, [roleFilter, search, users]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / ITEMS_PER_PAGE));

  const pagedUsers = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE;
    return filteredUsers.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredUsers, page]);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    const start = Math.max(1, Math.min(page - half, totalPages - maxButtons + 1));
    const end = Math.min(totalPages, start + maxButtons - 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  useEffect(() => { setPage(1); }, [roleFilter, search]);

  const totalElements = filteredUsers.length;
  const firstVisible = totalElements === 0 ? 0 : (page - 1) * ITEMS_PER_PAGE + 1;
  const lastVisible = Math.min(page * ITEMS_PER_PAGE, totalElements);

  const saveUser = async ({ user, name, phone, password, avatarUrl }) => {
    const nextPassword = password.trim();
    const payload = {
      userName: user.userName,
      displayName: name.trim(),
      phone: phone.trim(),
      avatarUrl,
      ...(nextPassword ? { password: nextPassword } : {}),
    };

    setSavingUser(true);
    setError('');
    try {
      // adminApi.users.update gọi PATCH /users/{userId} — BE xác định user theo ID, không phải JWT
      const updated = await adminApi.users.update(user.id, payload);
      const normalized = normalizeUser(updated);
      setUsers(prev => prev.map(item => item.id === user.id ? normalized : item));
      setEditingUser(null);
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 3000);
    } catch (err) {
      setError(err.message || 'Cập nhật người dùng thất bại.');
    } finally {
      setSavingUser(false);
    }
  };

  // Bật/tắt cờ phân quyền (đặt bàn / gọi món) cho một user — gọi PATCH /users/{id} với field tương ứng
  const togglePermission = async (user, field, apiField) => {
    const key = `${user.id}:${field}`;
    const nextValue = !user[field];
    setTogglingFlag(key);
    setError('');
    try {
      const updated = await adminApi.users.update(user.id, { [apiField]: nextValue });
      const normalized = normalizeUser(updated);
      setUsers(prev => prev.map(item => item.id === user.id ? normalized : item));
    } catch (err) {
      setError(err.message || 'Cập nhật quyền thất bại.');
    } finally {
      setTogglingFlag(null);
    }
  };

  return (
    <main className="adm-page adm-user-page">
      {/* <section className="adm-user-header">
        <div>
          <h1>Quản lý người dùng</h1>
          <p>Quản lý danh sách tài khoản và phân quyền hệ thống</p>
        </div>

      </section> */}

      {/* <section className="adm-user-stats">
        <StatCard icon="🧑‍🤝‍🧑" label="Tổng người dùng" value={stats.total.toLocaleString('vi-VN')} />
        <StatCard icon="🛡️" label="Admin" value={stats.admin.toLocaleString('vi-VN')} />
      </section> */}

      {error && <div className="adm-alert">{error}</div>}

      <section className="adm-panel adm-user-table-panel">
        <div className="adm-user-filterbar">
          <div className="adm-search adm-user-search">
            <span className="adm-search-icon"><AdminIcon name="search" /></span>
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Tìm theo tên hoặc email..."
            />
          </div>

          <div className="adm-user-role-tabs" aria-label="Lọc theo vai trò">
            {ROLE_FILTERS.map(role => (
              <button
                key={role}
                type="button"
                className={roleFilter === role ? 'active' : ''}
                onClick={() => setRoleFilter(role)}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table adm-user-table">
            <thead>
              <tr>
                <th>Người dùng</th>
                <th>Email</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Đặt bàn</th>
                <th>Gọi món</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows rows={8} cols={7} />
              ) : pagedUsers.map(user => (
                <tr key={user.id}>
                  <td>
                    <div className="adm-user-cell">
                      <span className="adm-user-avatar">{user.initials}</span>
                      <div>
                        <strong>{user.name}</strong>
                        <span>{user.userName}</span>
                      </div>
                    </div>
                  </td>
                  <td>{user.email}</td>
                  <td><RoleBadge role={user.role} /></td>
                  <td><StatusBadge status={user.status} /></td>
                  <td>
                    <PermissionSwitch
                      checked={user.canReserve}
                      disabled={togglingFlag === `${user.id}:canReserve`}
                      label={`Cho phép ${user.name} đặt bàn`}
                      onToggle={() => togglePermission(user, 'canReserve', 'validToReserve')}
                    />
                  </td>
                  <td>
                    <PermissionSwitch
                      checked={user.canOrder}
                      disabled={togglingFlag === `${user.id}:canOrder`}
                      label={`Cho phép ${user.name} gọi món`}
                      onToggle={() => togglePermission(user, 'canOrder', 'validToOrder')}
                    />
                  </td>
                  <td>
                    <div className="adm-user-actions">
                      <button title="Sửa người dùng" aria-label="Sửa người dùng" onClick={() => setEditingUser(user)}>
                        <AdminIcon name="edit" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && pagedUsers.length === 0 && (
                <tr>
                  <td colSpan="7" className="adm-empty">Không có người dùng phù hợp.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="adm-user-table-footer">
          <span>
            Đang hiển thị {firstVisible}–{lastVisible} trên {totalElements.toLocaleString('vi-VN')} người dùng
          </span>
          <div className="adm-pagination adm-user-pagination">
            <button type="button" onClick={() => setPage(prev => Math.max(1, prev - 1))} disabled={page === 1}>‹</button>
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
            {totalPages > pageNumbers[pageNumbers.length - 1] && (
              <>
                <span>...</span>
                <button type="button" onClick={() => setPage(totalPages)}>{totalPages}</button>
              </>
            )}
            <button type="button" onClick={() => setPage(prev => Math.min(totalPages, prev + 1))} disabled={page === totalPages}>›</button>
          </div>
        </footer>
      </section>

      {/* <section className="adm-user-security">
        <div className="adm-user-security-icon">
          <AdminIcon name="shield" size={22} />
        </div>
        <div>
          <strong>Bảo mật hệ thống</strong>
          <p>Luôn kiểm tra kỹ quyền hạn trước khi phân vai trò mới...</p>
        </div>
        <a href="#security">Tìm hiểu thêm</a>
      </section> */}

      {editingUser && (
        <UserEditModal
          user={editingUser}
          saving={savingUser}
          onClose={() => setEditingUser(null)}
          onSave={saveUser}
        />
      )}

      {toastVisible && (
        <div className="adm-user-toast">
          <span>✓</span>
          Cập nhật thành công!
        </div>
      )}
    </main>
  );
}
