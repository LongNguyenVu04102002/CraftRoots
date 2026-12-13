export const PROFILE_LIMITS = { bioMin: 20, bioMax: 1000, yearsMax: 80, evidenceMax: 5, urlMax: 500, noteMax: 500 };
export const STATUS_LABELS = { DRAFT: "Chưa gửi hồ sơ", PENDING: "Chờ duyệt", CHANGES_REQUESTED: "Yêu cầu bổ sung", VERIFIED: "Đã xác minh", REJECTED: "Đã từ chối", SUSPENDED: "Đã thu hồi quyền", APPROVED: "Đã duyệt" };
export const toForm = (data = {}) => ({ bio: data.bio || "", experienceYears: String(data.experienceYears ?? ""), evidenceUrls: data.evidenceUrls?.length ? [...data.evidenceUrls] : [""] });
export const isHttpUrl = (value) => { try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; } };
export const validateForm = (form) => {
  const errors = {};
  const years = Number(form.experienceYears);
  const bio = form.bio.trim();
  if (bio.length < PROFILE_LIMITS.bioMin || bio.length > PROFILE_LIMITS.bioMax) errors.bio = "Giới thiệu phải có từ 20 đến 1000 ký tự.";
  if (!form.experienceYears.trim() || !Number.isInteger(years) || years < 0 || years > PROFILE_LIMITS.yearsMax) errors.experienceYears = "Nhập số nguyên từ 0 đến 80.";
  if (form.evidenceUrls.length > PROFILE_LIMITS.evidenceMax) errors.evidence = "Tối đa 5 minh chứng.";
  form.evidenceUrls.forEach((value, index) => { const url = value.trim(); if (url && (url.length > PROFILE_LIMITS.urlMax || !isHttpUrl(url))) errors[`url${index}`] = "Nhập URL HTTP/HTTPS hợp lệ, tối đa 500 ký tự."; });
  return errors;
};
export const toPayload = (form) => ({ bio: form.bio.trim(), experienceYears: Number(form.experienceYears), evidenceUrls: form.evidenceUrls.map(url => url.trim()).filter(Boolean) });
export const formatDate = (value) => value ? new Date(value).toLocaleString("vi-VN") : "Chưa có";
export const hasActiveRevision = (profile) => profile?.verificationStatus === "VERIFIED" && ["PENDING", "CHANGES_REQUESTED"].includes(profile.pendingChanges?.status);
export const errorMessage = (err, fallback) => err.response?.data?.message || err.message || fallback;
