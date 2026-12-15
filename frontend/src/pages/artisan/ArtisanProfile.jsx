import { apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { Award, Clock3, RefreshCw, Pencil, CircleCheck, AlertCircle, FileText, Send } from "lucide-react";
import { ToastProvider, useToast } from "../../contexts/ToastContext";
import { getMyArtisanProfile, updateMyArtisanProfile } from "../../services/artisanService";
import { ProfileContent, ProfileForm, ProfileStatus } from "../../components/artisanProfile/ProfileParts";
import { toForm, toPayload, validateForm, formatDate, hasActiveRevision, errorMessage } from "../../components/artisanProfile/profileUtils";
import "./ArtisanProfile.css";

const messages = () => ({
  DRAFT: [uiI18n.t("artisan:artisanProfile.completeYourProfile"), uiI18n.t("artisan:artisanProfile.addYourIntroductionExperienceAndEvidenceThenSubmitForVerification")],
  PENDING: [uiI18n.t("artisan:artisanProfile.profilePendingReview"), uiI18n.t("artisan:artisanProfile.youCanViewYourSubmissionButCannotEditItDuring")],
  CHANGES_REQUESTED: [uiI18n.t("artisan:artisanProfile.yourProfileRequiresAdditionalInformation"), uiI18n.t("artisan:artisanProfile.readTheFeedbackBelowAndResubmitWithin48Hours")],
  VERIFIED: [uiI18n.t("artisan:artisanProfile.profileVerified"), uiI18n.t("artisan:artisanProfile.youCanSubmitANewRevisionForAdministratorReview")],
  REJECTED: [uiI18n.t("artisan:artisanProfile.profileRejected"), uiI18n.t("artisan:artisanProfile.contactAnAdministratorIfYouNeedAssistance")],
  SUSPENDED: [uiI18n.t("artisan:artisanProfile.artisanAccessRevoked"), uiI18n.t("artisan:artisanProfile.youNoLongerHaveAccessToArtisanFeaturesContactAn")],
});

function ArtisanProfilePage() {
  const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(() => toForm());
  const [errors, setErrors] = useState({});
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useApiErrorState("");
  const requestId = useRef(0);
  const savingRef = useRef(false);
  const editVersion = useRef(null);
  const load = useCallback(async (initial = false, silent = false) => {
    if (savingRef.current) return;
    const id = ++requestId.current;
    if (initial) setLoading(true);
    else if (!silent) setRefreshing(true);
    try {
      const result = await getMyArtisanProfile();
      if (id !== requestId.current) return;
      setProfile(result);
      setLoadError("");
    } catch (err) {
      if (id === requestId.current) setLoadError(apiErrorInfo(err, "", "artisan:artisanProfile.unableToLoadArtisanProfiles"));
    } finally {
      if (id === requestId.current) { setLoading(false); setRefreshing(false); }
    }
  }, []);
  useEffect(() => { load(true); return () => { requestId.current += 1; }; }, [load]);
  // Tự cập nhật khi đang chờ duyệt/bổ sung, không ghi đè form đang nhập.
  const waitingForReview = ["PENDING", "CHANGES_REQUESTED"].includes(profile?.verificationStatus) ||
    hasActiveRevision(profile);
  useEffect(() => {
    if (!waitingForReview) return undefined;
    const interval = setInterval(() => load(false, true), 30000);
    return () => clearInterval(interval);
  }, [waitingForReview, load]);

  const verified = profile?.verificationStatus === "VERIFIED";
  const revision = verified ? profile.pendingChanges : null;
  const activeRevision = hasActiveRevision(profile);
  const status = activeRevision ? revision.status : profile?.verificationStatus;
  const review = revision || profile;
  const correction = status === "CHANGES_REQUESTED";
  const expired = correction && (!review?.correctionDeadline || new Date(review.correctionDeadline) <= new Date());
  const canEdit = Boolean(profile && (status === "DRAFT" || (correction && !expired) || (verified && !activeRevision)));
  const editSource = activeRevision ? revision : profile;

  const startEdit = () => { editVersion.current = profile.updatedAt; setForm(toForm(editSource)); setErrors({}); setEditing(true); };
  const cancelEdit = () => { setForm(toForm(editSource)); setErrors({}); setEditing(false); };
  // Đóng form nếu hồ sơ chuyển sang trạng thái không được sửa, kể cả khi polling.
  useEffect(() => { if (!canEdit) setEditing(false); }, [canEdit]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (savingRef.current || !canEdit) return;
    const validation = validateForm(form);
    setErrors(validation);
    if (Object.keys(validation).length) return;
    savingRef.current = true;
    setSaving(true);
    requestId.current += 1;
    setRefreshing(false);
    try {
      const updated = await updateMyArtisanProfile({ ...toPayload(form), expectedUpdatedAt: editVersion.current || undefined });
      setProfile(updated);
      setLoadError("");
      setEditing(false);
      showToast({ title: uiI18n.t("artisan:artisanProfile.profileSubmittedSuccessfully"), description: uiI18n.t("artisan:artisanProfile.yourProfileIsAwaitingAdministratorReview") });
    } catch (err) {
      showToast({ type: "warning", title: uiI18n.t("artisan:artisanProfile.unableToSubmitProfile"), description: errorMessage(err, uiI18n.t("artisan:artisanProfile.pleaseTryAgain")) });
    } finally {
      savingRef.current = false;
      setSaving(false);
      load(false, true);
    }
  };

  if (loading) return <div className="ap-page-empty" role="status">{tUI("artisan:artisanProfile.loadingArtisanProfile")}</div>;
  if (!profile) return <div className="ap-page-empty"><AlertCircle size={28} /><h2>{tUI("artisan:artisanProfile.unableToLoadProfile")}</h2><p>{loadError || tUI("artisan:artisanProfile.contactAnAdministrator")}</p><button className="ap-button" onClick={() => load(true)}>{tUI("common:retry")}</button></div>;
  const [heading, description] = messages()[status] || [tUI("common:accountLinks.artisan-profile"), tUI("artisan:artisanProfile.trackYourProfileStatusHere")];
  const StatusIcon = status === "VERIFIED" ? CircleCheck : ["REJECTED", "CHANGES_REQUESTED", "SUSPENDED"].includes(status) ? AlertCircle : status === "PENDING" ? Clock3 : FileText;
  const note = review?.reviewNote;
  return <section className="ap-owner-page">
    <header className="ap-owner-heading"><div><span className="ap-owner-eyebrow">{tUI("artisan:artisanProfile.professionalProfile")}</span><h2>{tUI("common:accountLinks.artisan-profile")}</h2><p>{tUI("artisan:artisanProfile.manageYourCraftExperienceAndTrackVerificationProgress")}</p></div><button type="button" className="ap-button" disabled={refreshing || saving} onClick={() => load()}><RefreshCw size={16} />{refreshing ? tUI("common:loading") : tUI("artisan:artisanProfile.refresh")}</button></header>
    {loadError && <p className="ap-load-error" role="alert">{tUI("artisan:artisanProfile.unableToUpdateTheLatestStatus")}{" "}{loadError}</p>}
    <div className="ap-owner-identity"><div className="ap-owner-avatar"><Award size={28} /></div><div><h3>{profile.displayName}</h3><p>{tUI("artisan:artisanProfile.professionalProfile_289d0")}</p></div><ProfileStatus status={status} /></div>
    <div className={`ap-owner-feedback ap-feedback--${status?.toLowerCase()}`}>
      <div className="ap-feedback-main"><StatusIcon size={24} /><div><h3>{heading}</h3><p>{description}</p>{activeRevision && <p>{tUI("artisan:artisanProfile.theVerifiedVersionRemainsUnchangedWhileTheRevisionIsReviewed")}</p>}{verified && revision?.status === "REJECTED" && <p>{tUI("artisan:artisanProfile.theLatestRevisionWasRejectedTheVerifiedVersionRemainsUnchanged")}</p>}</div></div>
      {correction && <div className="ap-deadline"><Clock3 size={17} /><div><strong>{expired ? tUI("artisan:artisanProfile.supplementDeadlineExpired") : tUI("artisan:artisanProfile.supplementDeadline")}</strong><span>{formatDate(review.correctionDeadline)}</span>{expired && <small>{tUI("artisan:artisanProfile.theSystemAutomaticallyRejectsOverdueRequests")}</small>}</div></div>}
      {note && <div className="ap-review-feedback"><strong>{tUI("artisan:applyArtisan.administratorFeedback")}</strong><p>{note}</p></div>}
      {verified && revision && <div className="ap-revision-result"><span>{tUI("artisan:artisanProfile.latestRevisionResult")}</span><ProfileStatus status={revision.status} /></div>}
      <div className="ap-review-dates"><span>{tUI("artisan:artisanProfile.submittedForReview")}{" "}<strong>{formatDate(review?.submittedAt)}</strong></span><span>{tUI("artisan:artisanProfile.reviewed")}{" "}<strong>{formatDate(review?.reviewedAt || (!revision && profile.verifiedAt))}</strong></span></div>
    </div>
    {canEdit && !editing && <div className="ap-owner-edit-cta"><div><strong>{status === "DRAFT" ? tUI("artisan:artisanProfile.startCompletingProfile") : correction ? tUI("artisan:artisanProfile.updateAsRequestedByAdmin") : tUI("artisan:artisanProfile.wouldYouLikeToUpdateYourProfile")}</strong><p>{verified ? tUI("artisan:artisanProfile.newInformationMustBeApprovedBeforeReplacingTheVerifiedVersion") : tUI("artisan:artisanProfile.checkYourInformationBeforeSubmittingForReview")}</p></div><button type="button" className="ap-button ap-primary" onClick={startEdit}><Pencil size={16} />{correction ? tUI("artisan:artisanProfile.supplementProfile") : status === "DRAFT" ? tUI("artisan:artisanProfile.completeProfile") : tUI("artisan:artisanProfile.editProfile")}</button></div>}
    {editing && canEdit && <section className="ap-owner-form-card"><h3><Send size={19} />{correction ? tUI("artisan:artisanProfile.addInformation") : tUI("artisan:artisanProfile.updateProfile")}</h3><ProfileForm form={form} setForm={updater => { setForm(updater); setErrors({}); }} errors={errors} busy={saving} onSubmit={handleSave} onCancel={cancelEdit} submitLabel={tUI("artisan:artisanProfile.submitForAdminReview")} /></section>}
    {verified && <ProfileContent data={profile} title={tUI("artisan:artisanProfile.verifiedProfile")}><ProfileStatus status="VERIFIED" /></ProfileContent>}
    {verified && revision && ["PENDING", "CHANGES_REQUESTED", "REJECTED"].includes(revision.status) && <ProfileContent data={revision} title={tUI("artisan:artisanProfile.latestRevision")}><ProfileStatus status={revision.status} /></ProfileContent>}
    {!verified && status !== "DRAFT" && <ProfileContent data={profile} title={tUI("artisan:artisanProfile.submittedProfileContent")}><ProfileStatus status={status} /></ProfileContent>}
  </section>;
}

export default function ArtisanProfile() {
  useTranslation(["artisan", "common", "auth", "navbar"]);

  return <ToastProvider><ArtisanProfilePage /></ToastProvider>;
}
