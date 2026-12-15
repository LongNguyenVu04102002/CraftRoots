import TranslationFields from "../../components/heritage/TranslationFields";
import { translationFormData, prepareTranslationForm } from "../../i18n/heritageData";
import { apiErrorInfo, translateApiError, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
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
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const { showToast } = useToast();
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(false);
  const statsRequest = useRef(0);
  const loadStats = async () => {
    const request = ++statsRequest.current;
    setStatsError(false);
    try {
      const all = await regionService.getAll();
      if (!Array.isArray(all)) throw new Error(uiI18n.t("admin:manageRegions.invalidStatisticsData"));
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
  const [error, setError] = useApiErrorState('');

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
      if (request === dataRequest.current) setError(apiErrorInfo(err, "", "admin:manageRegions.unableToLoadRegions"));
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
    setForm({ ...translationFormData("Region", region), name: region.name || '', slug: region.slug || '', description: region.description || '' });
    setShowForm(true);
    setError('');
  };

  const saveRegion = async (event) => {
    event.preventDefault();
    setError('');
    const validation = richTextError(form, ['description']);
    if (validation) { setError(validation); return; }
    const payload = prepareTranslationForm("Region", form, tUI);
    if (!payload) return;
    try {
      if (editingId) await regionService.update(editingId, payload);
      else await regionService.create(payload);
      showToast({ title: editingId ? uiI18n.t("admin:manageRegions.regionUpdatedSuccessfully") : uiI18n.t("admin:manageRegions.regionAddedSuccessfully") });
      closeForm();
      await Promise.all([loadData(), loadStats()]);
    } catch (err) {
      setError(apiErrorInfo(err, "", "admin:manageRegions.unableToSaveRegionCheckForADuplicateSlug"));
    }
  };

  const togglePublished = async (region) => {
    try {
      await regionService.setPublished(region._id, !region.isPublished);
      showToast({ title: region.isPublished ? uiI18n.t("admin:manageRegions.regionHidden") : uiI18n.t("admin:manageRegions.regionPublished") });
      await Promise.all([loadData(), loadStats()]);
    } catch (err) {
      showToast({ type: "warning", title: translateApiError(err, "", "admin:manageRegions.unableToUpdateRegionStatus") });
    }
  };

  const deleteRegion = async (region) => {
    if (!window.confirm(uiI18n.t("admin:manageRegions.softDeleteTheRegionV1", { v1: region.name }))) return;
    try {
      await regionService.remove(region._id);
      showToast({ title: uiI18n.t("admin:manageRegions.regionDeleted") });
      await Promise.all([loadData(), loadStats()]);
    } catch (err) {
      showToast({ type: "warning", title: translateApiError(err, "", "admin:manageRegions.unableToDeleteRegionMoveAnyAssociatedVillagesToAnother") });
    }
  };

  if (loading && regions.length === 0) return <Loading />;

  return (
    <div className="admin-page admin-heritage-page">
      <div className="admin-page-heading">
        <div><h1>{tUI("admin:manageRegions.manageRegions")}</h1><p>{tUI("admin:manageRegions.manageInformationAndPublicationStatusOfCulturalRegions")}</p></div>
        <button type="button" className="btn-primary" onClick={() => { setForm(emptyRegion); setEditingId(null); setShowForm(!showForm); }}><Plus size={17} /> {showForm ? tUI("admin:manageCraftDirectories.closeForm") : tUI("admin:manageRegions.addRegion")}</button>
      </div>

      <div className="admin-stat-grid">
        <AdminStatCard label={tUI("admin:manageRegions.totalRegions")} value={stats?.total} icon={Map} selected={statusFilter === ""} onClick={() => { setStatusFilter(""); setCurrentPage(1); }} />
        <AdminStatCard label={tUI("admin:manageArtifacts.published_f9887")} value={stats?.published} icon={Eye} tone="success" selected={statusFilter === "true"} onClick={() => { setStatusFilter("true"); setCurrentPage(1); }} />
        <AdminStatCard label={tUI("admin:manageArtifacts.unpublished")} value={stats?.hidden} icon={EyeOff} tone="neutral" selected={statusFilter === "false"} onClick={() => { setStatusFilter("false"); setCurrentPage(1); }} />
      </div>
      {statsError && <p className="admin-filter-meta" role="status">{tUI("admin:manageRegions.unableToLoadStatistics")}{" "}<button type="button" className="btn-outline" onClick={loadStats}>{tUI("common:retry")}</button></p>}
      <div className="admin-filter-card admin-heritage-filters admin-region-filters">
        <label className="admin-search"><Search size={17} /><input aria-label={tUI("admin:manageRegions.findRegions")} placeholder={tUI("admin:manageRegions.searchByNameOrDescription")} value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} /></label>
        <select aria-label={tUI("admin:manageRegions.filterRegionStatus")} value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setCurrentPage(1); }}>
          <option value="">{tUI("admin:manageArtifacts.allStatuses")}</option>
          <option value="true">{tUI("admin:manageArtifacts.published_f9887")}</option>
          <option value="false">{tUI("admin:manageArtifacts.unpublished")}</option>
        </select>
      </div>

      {error && <div role="alert" className="alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {showForm && <form onSubmit={saveRegion} className="form-card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h3 style={{ margin: 0 }}>{editingId ? tUI("admin:manageRegions.updateRegion") : tUI("admin:manageRegions.addRegion")}</h3><button type="button" className="btn-icon" aria-label={tUI("admin:manageCraftDirectories.closeForm")} onClick={closeForm}><X size={17} /></button></div>
        <div className="cr-responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 14 }}>
          <input required maxLength={120} placeholder={tUI("admin:manageRegions.regionName")} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <input maxLength={160} placeholder={tUI("admin:manageRegions.slugGeneratedIfBlank")} value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} />
        </div>
        <div style={{ marginTop: 12 }}>{tUI("admin:manageRegions.regionDescription")}<RichTextEditor label={tUI("admin:manageRegions.regionDescription")} value={form.description} onChange={html => setForm(prev => ({ ...prev, description: html }))} /></div>
      <TranslationFields kind="Region" form={form} setForm={setForm} disabled={false}/>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}><button type="button" className="btn-outline" onClick={closeForm}>{tUI("common:cancel")}</button><button type="submit" className="btn-primary">{editingId ? tUI("admin:manageArtifacts.saveUpdates") : tUI("admin:manageRegions.createRegion")}</button></div>
      </form>}

      <div className="admin-table-wrapper admin-heritage-table-wrapper">
        <table role="table" data-responsive-table="true" className="admin-table">
          <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">{tUI("admin:dashboardSections.regions")}</th><th role="columnheader" scope="col">Slug</th><th role="columnheader" scope="col">{tUI("admin:manageArtifacts.status")}</th><th role="columnheader" scope="col">{tUI("admin:manageArtifacts.actions")}</th></tr></thead>
          <tbody role="rowgroup">{visibleRegions.map((region) => <tr role="row" key={region._id} >
            <td role="cell" data-label={uiI18n.t("admin:dashboardSections.regions")}><strong>{region.name}</strong><div style={{ color: 'var(--text-muted)', fontSize: '.88rem', marginTop: 4 }}>{plainRichText(region.description) || uiI18n.t("admin:manageRegions.noDescription")}</div></td>
            <td role="cell" data-label="Slug">{region.slug}</td><td role="cell" data-label={uiI18n.t("admin:manageArtifacts.status")}><span className={`admin-publication-badge ${region.isPublished ? "is-published" : ""}` }>{region.isPublished ? uiI18n.t("admin:manageArtifacts.published_f9887") : uiI18n.t("admin:manageCrafts.hidden")}</span></td>
            <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.actions")} data-mobile-wide="true"><div style={{ display: 'flex', gap: 8 }}><button type="button" className="btn-outline" onClick={() => editRegion(region)}><Pencil size={14} />{" "}{uiI18n.t("admin:manageArtifacts.edit")}</button><button type="button" className="btn-outline" onClick={() => togglePublished(region)}>{region.isPublished ? uiI18n.t("admin:manageArtifacts.hide") : uiI18n.t("admin:manageArtifacts.published_cde25")}</button><button type="button" className="btn-outline" style={{ color: 'var(--cr-danger-c62828)', borderColor: 'var(--cr-danger-border-f5c2c7)' }} onClick={() => deleteRegion(region)}><Trash2 size={14} />{" "}{uiI18n.t("common:delete")}</button></div></td>
          </tr>)}</tbody>
        </table>
        {!loading && filteredRegions.length === 0 && <p style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>{tUI("admin:manageRegions.noRegionsFound")}</p>}
      </div>
      {filteredRegions.length > 0 && (
        <div className="admin-pagination admin-heritage-pagination">
          <span style={{ color: 'var(--text-muted)', fontSize: '.9rem' }}>
            {tUI("admin:manageRegions.showing")}{" "}<strong style={{ color: 'var(--text-dark)' }}>{(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredRegions.length)}</strong> / {filteredRegions.length}{" "}{tUI("admin:manageRegions.regions")}
          </span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '5px 8px 5px 13px', border: '1px solid var(--border)', borderRadius: 11, background: 'var(--card-bg-faf7f3)', color: 'var(--text-muted)', fontSize: '.88rem' }}>
            {tUI("common:pagination.size")}
            <input type="number" min="1" step="1" value={pageSizeInput} onChange={(event) => handlePageSizeChange(event.target.value)} onBlur={normalizePageSizeInput} aria-label={tUI("admin:manageRegions.regionsPerPage")} style={{ width: 68, height: 34, padding: '0 8px', border: '1px solid var(--border-dccabb)', borderRadius: 8, background: 'var(--card-bg)', textAlign: 'center', fontWeight: 600, color: 'var(--text-dark)' }} />
          </label>
          <div className="admin-pagination-buttons">
            <button type="button" className="btn-outline" disabled={currentPage <= 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} style={{ minWidth: 74, height: 34, justifyContent: 'center', padding: '0 10px', borderRadius: 8, opacity: currentPage <= 1 ? .5 : 1 }}>{tUI("common:pagination.previous")}</button>
            <span style={{ minWidth: 88, textAlign: 'center', color: 'var(--text-dark)', fontSize: '.88rem', fontWeight: 600 }}>{tUI("admin:manageRegions.page")}{" "}{currentPage} / {totalPages}</span>
            <button type="button" className="btn-outline" disabled={currentPage >= totalPages} onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} style={{ minWidth: 74, height: 34, justifyContent: 'center', padding: '0 10px', borderRadius: 8, opacity: currentPage >= totalPages ? .5 : 1 }}>{tUI("common:pagination.next")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
