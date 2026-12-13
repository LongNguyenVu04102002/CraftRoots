import RichTextEditor from "../../components/richtext/RichTextEditor";
import { richTextError, plainRichText } from "../../components/richtext/richText";
import AdminStatCard from "../../components/admin/AdminStatCard";
import { Eye, EyeOff, Search } from "lucide-react";
import { useToast } from "../../contexts/ToastContext";
import { useEffect, useRef, useState } from 'react';
import { Map, Pencil, Plus, Trash2, X } from 'lucide-react';
import { regionService } from '../../services/regionService';
import Loading from '../../components/Loading';

const emptyRegion = { name: '', slug: '', description: '' };

export default function ManageRegions() {
  const { showToast } = useToast();
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(false);
  const statsRequest = useRef(0);
  const loadStats = async () => {
    const request = ++statsRequest.current;
    setStatsError(false);
    try {
      const all = await regionService.getAll();
      if (!Array.isArray(all)) throw new Error("Dữ liệu thống kê không hợp lệ");
      const published = all.filter((item) => item.isPublished).length;
      if (request === statsRequest.current) {
        setStats({ total: all.length, published, hidden: all.length - published });
      }
    } catch {
      if (request !== statsRequest.current) return;
      setStats(null);
      setStatsError(true);
    }
  };
  useEffect(() => {
    void loadStats();
    return () => { statsRequest.current += 1; };
  }, []);
  const [regions, setRegions] = useState([]);
  const [form, setForm] = useState(emptyRegion);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pageSizeInput, setPageSizeInput] = useState('10');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const filteredRegions = regions.filter(region => !statusFilter || Boolean(region.isPublished) === (statusFilter === "true"));
  const totalPages = Math.max(1, Math.ceil(filteredRegions.length / pageSize));
  const visibleRegions = filteredRegions.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handlePageSizeChange = (value) => {
    setPageSizeInput(value);
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      setPageSize(parsed);
      setCurrentPage(1);
    }
  };

  const normalizePageSizeInput = () => {
    if (!Number.isSafeInteger(Number(pageSizeInput)) || Number(pageSizeInput) < 1) {
      setPageSizeInput(String(pageSize));
    }
  };

  const dataRequest = useRef(0);
  const loadData = async () => {
    const request = ++dataRequest.current;
    setLoading(true);
    setError('');
    try {
      const data = await regionService.getAll({ search: search.trim() || undefined });
      if (request === dataRequest.current) setRegions(data);
    } catch (err) {
      if (request === dataRequest.current) setError(err.response?.data?.message || 'Không tải được danh sách vùng miền.');
    } finally {
      if (request === dataRequest.current) setLoading(false);
    }
  };

  useEffect(() => { loadData(); return () => { dataRequest.current += 1; }; }, [search]);

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyRegion);
  };

  const editRegion = (region) => {
    setEditingId(region._id);
    setForm({ name: region.name || '', slug: region.slug || '', description: region.description || '' });
    setShowForm(true);
    setError('');
  };

  const saveRegion = async (event) => {
    event.preventDefault();
    setError('');
    const validation = richTextError(form, ['description']);
    if (validation) { setError(validation); return; }
    try {
      if (editingId) await regionService.update(editingId, form);
      else await regionService.create(form);
      showToast({ title: editingId ? "Cập nhật vùng miền thành công" : "Thêm vùng miền thành công" });
      closeForm();
      await Promise.all([loadData(), loadStats()]);
    } catch (err) {
      setError(err.response?.data?.message || 'Không lưu được vùng miền. Kiểm tra slug có bị trùng không.');
    }
  };

  const togglePublished = async (region) => {
    try {
      await regionService.setPublished(region._id, !region.isPublished);
      showToast({ title: region.isPublished ? "Đã ẩn vùng miền" : "Đã công khai vùng miền" });
      await Promise.all([loadData(), loadStats()]);
    } catch (err) {
      showToast({ type: "warning", title: err.response?.data?.message || 'Không cập nhật được trạng thái vùng miền.' });
    }
  };

  const deleteRegion = async (region) => {
    if (!window.confirm(`Xóa mềm vùng miền “${region.name}”?`)) return;
    try {
      await regionService.remove(region._id);
      showToast({ title: "Đã xóa vùng miền" });
      await Promise.all([loadData(), loadStats()]);
    } catch (err) {
      showToast({ type: "warning", title: err.response?.data?.message || 'Không xóa được vùng miền. Nếu còn làng nghề thuộc vùng này, hãy chuyển làng sang vùng khác trước.' });
    }
  };

  if (loading && regions.length === 0) return <Loading />;

  return (
    <div className="admin-page admin-heritage-page">
      <div className="admin-page-heading">
        <div><h1>Quản lý vùng miền</h1><p>Quản lý thông tin và trạng thái công khai của các vùng văn hóa.</p></div>
        <button type="button" className="btn-primary" onClick={() => { setForm(emptyRegion); setEditingId(null); setShowForm(!showForm); }}><Plus size={17} /> {showForm ? 'Đóng biểu mẫu' : 'Thêm vùng miền'}</button>
      </div>

      <div className="admin-stat-grid">
        <AdminStatCard label="Tổng số vùng miền" value={stats?.total} icon={Map} selected={statusFilter === ""} onClick={() => { setStatusFilter(""); setCurrentPage(1); }} />
        <AdminStatCard label="Đang công khai" value={stats?.published} icon={Eye} tone="success" selected={statusFilter === "true"} onClick={() => { setStatusFilter("true"); setCurrentPage(1); }} />
        <AdminStatCard label="Chưa công khai" value={stats?.hidden} icon={EyeOff} tone="neutral" selected={statusFilter === "false"} onClick={() => { setStatusFilter("false"); setCurrentPage(1); }} />
      </div>
      {statsError && <p className="admin-filter-meta" role="status">Không tải được thống kê. <button type="button" className="btn-outline" onClick={loadStats}>Thử lại</button></p>}
      <div className="admin-filter-card admin-heritage-filters admin-region-filters">
        <label className="admin-search"><Search size={17} /><input aria-label="Tìm vùng miền" placeholder="Tìm theo tên hoặc mô tả..." value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} /></label>
        <select aria-label="Lọc trạng thái vùng miền" value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setCurrentPage(1); }}>
          <option value="">Tất cả trạng thái</option>
          <option value="true">Đang công khai</option>
          <option value="false">Chưa công khai</option>
        </select>
      </div>

      {error && <div role="alert" className="alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {showForm && <form onSubmit={saveRegion} className="form-card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h3 style={{ margin: 0 }}>{editingId ? 'Cập nhật vùng miền' : 'Thêm vùng miền'}</h3><button type="button" className="btn-icon" aria-label="Đóng biểu mẫu" onClick={closeForm}><X size={17} /></button></div>
        <div className="cr-responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 14 }}>
          <input required maxLength={120} placeholder="Tên vùng miền *" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <input maxLength={160} placeholder="Slug (tự tạo nếu để trống)" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} />
        </div>
        <div style={{ marginTop: 12 }}>Mô tả vùng miền<RichTextEditor label="Mô tả vùng miền" value={form.description} onChange={html => setForm(prev => ({ ...prev, description: html }))} /></div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}><button type="button" className="btn-outline" onClick={closeForm}>Hủy</button><button type="submit" className="btn-primary">{editingId ? 'Lưu cập nhật' : 'Tạo vùng miền'}</button></div>
      </form>}

      <div className="admin-table-wrapper admin-heritage-table-wrapper">
        <table role="table" data-responsive-table="true" className="admin-table">
          <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Vùng miền</th><th role="columnheader" scope="col">Slug</th><th role="columnheader" scope="col">Trạng thái</th><th role="columnheader" scope="col">Thao tác</th></tr></thead>
          <tbody role="rowgroup">{visibleRegions.map((region) => <tr role="row" key={region._id} >
            <td role="cell" data-label="Vùng miền"><strong>{region.name}</strong><div style={{ color: 'var(--text-muted)', fontSize: '.88rem', marginTop: 4 }}>{plainRichText(region.description) || 'Chưa có mô tả'}</div></td>
            <td role="cell" data-label="Slug">{region.slug}</td><td role="cell" data-label="Trạng thái"><span className={`admin-publication-badge ${region.isPublished ? "is-published" : ""}` }>{region.isPublished ? 'Đang công khai' : 'Đang ẩn'}</span></td>
            <td role="cell" data-label="Thao tác" data-mobile-wide="true"><div style={{ display: 'flex', gap: 8 }}><button type="button" className="btn-outline" onClick={() => editRegion(region)}><Pencil size={14} /> Sửa</button><button type="button" className="btn-outline" onClick={() => togglePublished(region)}>{region.isPublished ? 'Ẩn' : 'Công khai'}</button><button type="button" className="btn-outline" style={{ color: 'var(--cr-danger-c62828)', borderColor: 'var(--cr-danger-border-f5c2c7)' }} onClick={() => deleteRegion(region)}><Trash2 size={14} /> Xóa</button></div></td>
          </tr>)}</tbody>
        </table>
        {!loading && filteredRegions.length === 0 && <p style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>Không tìm thấy vùng miền.</p>}
      </div>
      {filteredRegions.length > 0 && (
        <div className="admin-pagination admin-heritage-pagination">
          <span style={{ color: 'var(--text-muted)', fontSize: '.9rem' }}>
            Hiển thị <strong style={{ color: 'var(--text-dark)' }}>{(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredRegions.length)}</strong> / {filteredRegions.length} vùng
          </span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '5px 8px 5px 13px', border: '1px solid var(--border)', borderRadius: 11, background: 'var(--card-bg-faf7f3)', color: 'var(--text-muted)', fontSize: '.88rem' }}>
            Số mục mỗi trang
            <input type="number" min="1" step="1" value={pageSizeInput} onChange={(event) => handlePageSizeChange(event.target.value)} onBlur={normalizePageSizeInput} aria-label="Số vùng mỗi trang" style={{ width: 68, height: 34, padding: '0 8px', border: '1px solid var(--border-dccabb)', borderRadius: 8, background: 'var(--card-bg)', textAlign: 'center', fontWeight: 600, color: 'var(--text-dark)' }} />
          </label>
          <div className="admin-pagination-buttons">
            <button type="button" className="btn-outline" disabled={currentPage <= 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} style={{ minWidth: 74, height: 34, justifyContent: 'center', padding: '0 10px', borderRadius: 8, opacity: currentPage <= 1 ? .5 : 1 }}>Trước</button>
            <span style={{ minWidth: 88, textAlign: 'center', color: 'var(--text-dark)', fontSize: '.88rem', fontWeight: 600 }}>Trang {currentPage} / {totalPages}</span>
            <button type="button" className="btn-outline" disabled={currentPage >= totalPages} onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} style={{ minWidth: 74, height: 34, justifyContent: 'center', padding: '0 10px', borderRadius: 8, opacity: currentPage >= totalPages ? .5 : 1 }}>Sau</button>
          </div>
        </div>
      )}
    </div>
  );
}
