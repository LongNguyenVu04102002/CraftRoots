import { apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import AdminStatCard from "../../components/admin/AdminStatCard";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Eye, Pencil, RefreshCw, Users, UserCheck, Clock3, MessageSquareMore, CircleCheck, CircleX, ShieldBan, X, UserRound } from "lucide-react";
import useModalExit from "../../components/motion/useModalExit";
import { useToast } from "../../contexts/ToastContext";
import { getAdminArtisanProfiles, reviewAdminArtisanProfile, updateAdminArtisanProfile } from "../../services/artisanService";
import Pagination from "../../components/Pagination";
import { ProfileStatus, ProfileContent, ProfileForm } from "../../components/artisanProfile/ProfileParts";
import { getStatusLabel, toForm, toPayload, validateForm, formatDate, hasActiveRevision, errorMessage } from "../../components/artisanProfile/profileUtils";
import "./ManageArtisans.css";

const cards = () => [
  { key: "ALL", count: "total", label: uiI18n.t("admin:manageArtisans.totalProfiles"), icon: Users, tone: "" },
  { key: "PENDING", label: uiI18n.t("admin:manageArtisans.pendingReview"), icon: Clock3, tone: "warning" },
  { key: "DRAFT", label: uiI18n.t("admin:manageArtisans.notSubmitted"), icon: Pencil, tone: "neutral" },
  { key: "CHANGES_REQUESTED", label: uiI18n.t("admin:manageArtisans.awaitingAdditionalInformation"), icon: MessageSquareMore, tone: "changes" },
  { key: "VERIFIED", label: uiI18n.t("admin:manageArtisans.verified"), icon: UserCheck, tone: "success" },
  { key: "REJECTED", label: uiI18n.t("admin:manageArtisans.rejected"), icon: CircleX, tone: "danger" },
  { key: "SUSPENDED", label: uiI18n.t("admin:manageArtisans.accessRevoked"), icon: ShieldBan, tone: "danger" },
];
const normalize = profile => ({ ...profile, displayStatus: hasActiveRevision(profile) ? profile.pendingChanges.status : profile.verificationStatus, reviewData: hasActiveRevision(profile) ? profile.pendingChanges : profile });

export default function ManageArtisans() {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const { showToast } = useToast();
  const [profiles, setProfiles] = useState([]);
  const [status, setStatus] = useState("PENDING");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [statistics, setStatistics] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useApiErrorState("");
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => toForm());
  const [errors, setErrors] = useState({});
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const [actionError, setActionError] = useApiErrorState("");
  const [confirm, setConfirm] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const busyRef = useRef(false);
  const dialogRef = useRef(null);
  const exitModal = useModalExit(dialogRef);
  const changeStatus = next => { setStatus(next); setPage(1); };

  const loadProfiles = () => {
    setLoading(true);
    setRefreshKey(key => key + 1);
  };
  useEffect(() => {
    const controller = new AbortController();
    const fetchProfiles = async () => {
      try {
        setLoading(true);
        setError("");
        const result = await getAdminArtisanProfiles({ status, page, limit: 20 }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, result.pagination.totalPages);
        if (page > lastPage) { setPage(lastPage); return; }
        setPagination(result.pagination);
        setProfiles(result.profiles || []);
        setStatistics(result.statistics || {});
      } catch (err) {
        if (!controller.signal.aborted) setError(apiErrorInfo(err, "", "admin:manageArtisans.unableToLoadArtisanProfiles"));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void fetchProfiles();
    return () => controller.abort();
  }, [status, page, refreshKey]);
  const selectedId = selected?._id;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!selectedId || !dialog) return undefined;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, [selectedId]);

  const openDetails = profile => {
    setSelected(profile); setEditing(false); setErrors({}); setNote(""); setNoteError(""); setActionError(""); setConfirm("");
  };
  const closeDetails = () => { if (!busyRef.current) exitModal(() => setSelected(null)); };
  const activeRevision = hasActiveRevision(selected);
  const reviewData = selected?.reviewData || selected;
  const activeAccount = selected?.userId?.role === "ARTISAN" && selected?.userId?.accountStatus === "ACTIVE";
  const canReview = activeAccount && selected?.displayStatus === "PENDING";
  const canEdit = activeAccount && ["DRAFT", "PENDING", "CHANGES_REQUESTED", "VERIFIED"].includes(selected?.displayStatus);
  const beginEdit = () => { setForm(toForm(reviewData)); setEditing(true); setErrors({}); setActionError(""); setConfirm(""); };
  const prepareReview = decision => {
    if (!canReview || busyRef.current) return;
    if (decision === "REQUEST_CHANGES" && !note.trim()) { setNoteError(uiI18n.t("admin:manageArtisans.specifyTheAdditionalInformationRequired")); return; }
    setNoteError(""); setActionError(""); setConfirm(decision);
  };
  const handleReview = async () => {
    if (!canReview || !confirm || busyRef.current) return;
    const decision = confirm;
    busyRef.current = true; setBusy(true); setActionError("");
    try {
      await reviewAdminArtisanProfile(selected.userId._id, decision, note.trim(), selected.updatedAt);
      showToast({ title: decision === "APPROVED" ? uiI18n.t("admin:manageArtisans.profileApprovedSuccessfully") : uiI18n.t("admin:manageArtisanApplications.additionalInformationRequested"), description: decision === "APPROVED" ? uiI18n.t("admin:manageArtisans.profileContentVerified") : uiI18n.t("admin:manageArtisans.theArtisanHas48HoursToProvideAdditionalInformation") });
      exitModal(() => setSelected(null));
      loadProfiles();
    } catch (err) {
      setConfirm(""); setActionError(apiErrorInfo(err, "", "admin:manageArtisans.unableToProcessProfile"));
      if (err.response?.status === 409) loadProfiles();
    } finally { busyRef.current = false; setBusy(false); }
  };
  const handleAdminEdit = async event => {
    event.preventDefault();
    if (!canEdit || busyRef.current) return;
    const validation = validateForm(form); setErrors(validation);
    if (Object.keys(validation).length) return;
    busyRef.current = true; setBusy(true); setActionError("");
    try {
      const updated = await updateAdminArtisanProfile(selected.userId._id, { ...toPayload(form), expectedUpdatedAt: selected.updatedAt });
      setSelected(current => normalize({ ...current, ...updated, userId: current.userId }));
      setEditing(false);
      showToast({ title: uiI18n.t("admin:manageArtisans.profileUpdatedSuccessfully"), description: uiI18n.t("admin:manageArtisans.administrativeChangesSaved") }, dialogRef.current);
      loadProfiles();
    } catch (err) {
      setActionError(apiErrorInfo(err, "", "admin:manageArtisans.unableToUpdateProfile"));
      if (err.response?.status === 409) loadProfiles();
    } finally { busyRef.current = false; setBusy(false); }
  };

  return <div className="admin-page manage-artisans-page">
    <header className="admin-page-heading"><div><h1>{tUI("admin:manageArtisans.manageArtisanProfiles")}</h1><p>{tUI("admin:manageArtisans.reviewProfessionalProfilesTrackRevisionsAndManageArtisanInformation")}</p></div><BadgeCheck aria-hidden="true" /></header>
    <div className="admin-stat-grid artisan-overview-grid" aria-busy={loading}>
      {cards().map(({ key, count, label, icon, tone }) => (
        <AdminStatCard key={key} label={label} value={statistics[count || key]} icon={icon} tone={tone || "primary"}
          selected={status === key} onClick={() => changeStatus(key)} />
      ))}
    </div>
    <div className="admin-filter-card"><div className="admin-filter-row artisan-filter-row"><label htmlFor="artisanProfileStatus">{tUI("admin:manageArtisans.profileStatus")}</label><select id="artisanProfileStatus" value={status} onChange={e => changeStatus(e.target.value)}>{cards().map(card => <option value={card.key} key={card.key}>{card.key === "ALL" ? uiI18n.t("admin:manageArtifacts.allStatuses") : card.label}</option>)}</select><button type="button" className="admin-reset-button artisan-refresh" disabled={loading} onClick={loadProfiles}><RefreshCw size={15} />{" "}{tUI("admin:manageArtifacts.reload")}</button></div><p className="admin-filter-meta" role="status">{loading ? tUI("admin:manageArtisans.updatingList") : error ? tUI("admin:manageArtisans.unableToUpdateData") : tUI("admin:manageArtisans.profilesFoundV1V2", { v1: pagination.total, v2: getStatusLabel(status) || tUI("admin:manageArtifacts.allStatuses") })}</p></div>
    {error && <p className="artisan-list-error" role="alert">{error}</p>}
    <div className="admin-table-wrapper artisan-table-wrapper" aria-busy={loading}>
      <table role="table" data-responsive-table="true" className="admin-table artisan-table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">{tUI("common:rowNumber")}</th><th role="columnheader" scope="col">{tUI("common:roles.ARTISAN")}</th><th role="columnheader" scope="col">{tUI("admin:manageArtisanApplications.experience")}</th><th role="columnheader" scope="col">{tUI("admin:manageArtisans.profileStatus")}</th><th role="columnheader" scope="col">{tUI("admin:manageArtisans.submissionDate")}</th><th role="columnheader" scope="col">{tUI("admin:manageArtifacts.actions")}</th></tr></thead><tbody role="rowgroup">
        {profiles.map((profile, index) => { const user = profile.userId || {}; const data = profile.reviewData || profile; return <tr role="row" key={profile._id}><td role="cell" data-label={tUI("common:rowNumber")}>{(pagination.page - 1) * pagination.limit + index + 1}</td><td role="cell" data-label={uiI18n.t("common:roles.ARTISAN")}><div className="artisan-table-person"><span className="artisan-table-avatar"><UserRound size={20} /></span><div><strong>{user.fullName || profile.displayName}</strong><small>{user.email || uiI18n.t("admin:manageArtisans.accountNotFound")}</small></div></div></td><td role="cell" data-label={uiI18n.t("admin:manageArtisanApplications.experience")}>{data.experienceYears ?? 0}{" "}{uiI18n.t("admin:manageArtisans.years")}</td><td role="cell" data-label={uiI18n.t("admin:manageArtisans.profileStatus")}><ProfileStatus status={profile.displayStatus} />{hasActiveRevision(profile) && <small className="artisan-table-hint">{uiI18n.t("admin:manageArtisans.profileRevision")}</small>}</td><td role="cell" data-label={uiI18n.t("admin:manageArtisans.submissionDate")}>{formatDate(data.submittedAt)}</td><td role="cell" data-label={uiI18n.t("admin:manageArtifacts.actions")} data-mobile-wide="true"><button type="button" className="ap-button artisan-row-action" disabled={loading || Boolean(error)} onClick={() => openDetails(profile)}><Eye size={16} />{" "}{uiI18n.t("admin:manageArtisans.details")}</button></td></tr>; })}
        {!profiles.length && <tr role="row"><td role="cell" colSpan={6} className="admin-table-empty">{loading ? tUI("admin:manageArtisans.loadingProfiles") : error ? tUI("admin:manageArtisans.noDataToDisplay") : tUI("admin:manageArtisans.noProfilesMatchTheFilters")}</td></tr>}
      </tbody></table>
    </div>
    <Pagination pagination={pagination} loading={loading || Boolean(error)} onPageChange={setPage} itemLabelKey="items.profile" />
    {selected && <dialog ref={dialogRef} className="artisan-detail-dialog" aria-labelledby="artisan-detail-title" onCancel={event => { event.preventDefault(); closeDetails(); }}>
      <header className="artisan-detail-header"><div><span className="artisan-modal-eyebrow">{tUI("admin:manageArtisans.profileManagement")}</span><h2 id="artisan-detail-title">{tUI("admin:manageArtisans.artisanProfileDetails")}</h2><p>{selected.userId?.fullName || selected.displayName} · {selected.userId?.email || tUI("admin:manageArtisans.noEmail")}</p></div><button type="button" className="ap-button" aria-label={tUI("admin:manageArtisanApplications.close")} disabled={busy} onClick={closeDetails}><X size={20} /></button></header>
      <div className="artisan-detail-body">
        <div className="artisan-detail-summary"><div><small>{tUI("admin:manageArtisans.reviewStatus")}</small><ProfileStatus status={selected.displayStatus} /></div><div><small>{tUI("common:account")}</small><strong>{selected.verificationStatus === "SUSPENDED" ? tUI("admin:manageArtisans.artisanAccessRevoked") : activeAccount ? tUI("admin:manageArtisans.activeArtisan") : tUI("admin:manageArtisans.notEligibleForReview")}</strong></div></div>
        {actionError && <p className="artisan-list-error" role="alert">{actionError}</p>}
        {editing ? <section className="artisan-modal-section"><h3>{tUI("admin:manageArtisans.editAdministrativeInformation")}</h3><p className="ap-muted">{activeRevision ? tUI("admin:manageArtisans.editingTheProposedRevisionWithoutChangingTheVerifiedVersion") : tUI("admin:manageArtisans.directlyEditTheCurrentProfileContent")}</p><ProfileForm form={form} setForm={updater => { setForm(updater); setErrors({}); }} errors={errors} busy={busy} onSubmit={handleAdminEdit} onCancel={() => { setEditing(false); setActionError(""); }} submitLabel={tUI("admin:manageArtisans.saveChanges")} /></section> : <>
          {activeRevision && <ProfileContent data={selected} title={tUI("admin:manageArtisans.verifiedVersion")}><ProfileStatus status="VERIFIED" /></ProfileContent>}
          <ProfileContent data={reviewData} title={activeRevision ? tUI("admin:manageArtisans.revisionAwaitingReview") : tUI("admin:manageArtifacts.profileContent")}><ProfileStatus status={selected.displayStatus} /></ProfileContent>
          <section className="artisan-modal-section"><h3>{tUI("admin:manageArtisans.reviewInformation")}</h3><dl className="artisan-review-meta"><div><dt>{tUI("admin:manageArtisans.submissionDate_39318")}</dt><dd>{formatDate(reviewData?.submittedAt)}</dd></div><div><dt>{tUI("admin:manageArtisanApplications.reviewDate")}</dt><dd>{formatDate(reviewData?.reviewedAt || (!activeRevision && selected.verifiedAt))}</dd></div>{reviewData?.correctionDeadline && <div><dt>{tUI("admin:manageArtisans.supplementDeadline")}</dt><dd>{formatDate(reviewData.correctionDeadline)}</dd></div>}</dl>{reviewData?.reviewNote && <div className="artisan-review-comment"><strong>{tUI("admin:manageArtisans.adminFeedback")}</strong><p>{reviewData.reviewNote}</p></div>}{selected.verificationStatus === "VERIFIED" && !activeRevision && selected.pendingChanges && <div className="artisan-review-comment"><strong>{tUI("admin:manageArtisans.latestRevisionResult")}</strong> <ProfileStatus status={selected.pendingChanges.status} />{selected.pendingChanges.reviewNote && <p>{selected.pendingChanges.reviewNote}</p>}</div>}{selected.lastAdminEditedAt && <p className="artisan-audit">{tUI("admin:manageArtisans.lastAdministrativeEdit")}{" "}{selected.lastAdminEditedBy?.fullName || "Admin"} · {formatDate(selected.lastAdminEditedAt)}</p>}</section>
          {selected.verificationStatus === "VERIFIED" && selected.pendingChanges?.status === "REJECTED" && <ProfileContent data={selected.pendingChanges} title={tUI("admin:manageArtisans.revisionRejected")}><ProfileStatus status="REJECTED" /></ProfileContent>}
          {canEdit && <div className="ap-actions"><button type="button" className="ap-button" disabled={busy || Boolean(confirm)} onClick={beginEdit}><Pencil size={16} />{" "}{tUI("admin:manageArtisans.editAdministrativeInformation")}</button></div>}
          {canReview && <section className="artisan-modal-section artisan-review-box"><h3>{tUI("admin:manageArtisans.reviewProfile")}</h3><label className="ap-field"><span>{tUI("admin:manageArtisans.feedbackNotes")}</span><textarea className="ap-review-note" rows={3} maxLength={500} disabled={busy || Boolean(confirm)} aria-invalid={Boolean(noteError)} value={note} onChange={e => { setNote(e.target.value); setNoteError(""); }} placeholder={tUI("admin:manageArtisans.requiredWhenRequestingAdditionalInformation")} /><span className="ap-field-meta"><small>{tUI("admin:manageArtisans.requestsForAdditionalInformationExpireAfter48Hours")}</small><small>{note.length}/500</small></span>{noteError && <small className="ap-field-error" role="alert">{noteError}</small>}</label>{confirm ? <div className="artisan-confirm" role="group" aria-label={tUI("admin:manageArtisans.confirmDecision")}><strong>{confirm === "APPROVED" ? tUI("admin:manageArtisans.confirmProfileApproval") : tUI("admin:manageArtisans.confirmRequestForAdditionalInformation")}</strong><p>{confirm === "APPROVED" ? tUI("admin:manageArtisans.verifiedContentReplacesTheOldVersionIfThisIsA") : tUI("admin:manageArtisans.theArtisanHas48HoursToResubmitAnyVerifiedVersion")}</p><div className="ap-actions"><button type="button" className="ap-button" disabled={busy} onClick={() => setConfirm("")}>{tUI("admin:manageArtisans.back")}</button><button type="button" className="ap-button ap-primary" disabled={busy} onClick={handleReview}>{busy ? tUI("admin:manageArtisanApplications.processing") : tUI("admin:manageArtisans.confirm")}</button></div></div> : <div className="ap-actions"><button type="button" className="ap-button" onClick={() => prepareReview("REQUEST_CHANGES")}><MessageSquareMore size={16} />{" "}{tUI("admin:manageArtisanApplications.requestAdditionalInformation")}</button><button type="button" className="ap-button ap-primary" onClick={() => prepareReview("APPROVED")}><CircleCheck size={16} />{" "}{tUI("admin:manageArtisans.approveProfile")}</button></div>}</section>}
          {!activeAccount && <p className="artisan-list-error">{tUI("admin:manageArtisans.theAccountIsNoLongerAnActiveArtisanEditingAnd")}</p>}
        </>}
      </div>
      <footer className="artisan-detail-footer"><button type="button" className="ap-button" disabled={busy} onClick={closeDetails}>{tUI("admin:manageArtisanApplications.close")}</button></footer>
    </dialog>}
  </div>;
}
