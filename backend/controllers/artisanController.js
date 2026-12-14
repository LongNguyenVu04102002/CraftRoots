const mongoose = require("mongoose");
const { parsePagination } = require("../utils/pagination");
const Artisan = require("../models/Artisan");
const User = require("../models/User");
const RULES = require("../constants/validationRules");
const { rejectOverdueArtisanChanges } = require("../services/artisanService");

const isStale = (profile, expectedUpdatedAt) =>
  expectedUpdatedAt !== undefined &&
  (!expectedUpdatedAt ||
    new Date(expectedUpdatedAt).getTime() !==
      new Date(profile.updatedAt).getTime());

const validateProfile = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { code: "PROFILE_DATA_INVALID", message: "Dữ liệu hồ sơ không hợp lệ" };
  }
  const { bio, experienceYears, evidenceUrls = [] } = body;
  if (
    typeof bio !== "string" ||
    bio.trim().length < RULES.INTRODUCTION_MIN_LENGTH ||
    bio.trim().length > RULES.INTRODUCTION_MAX_LENGTH
  ) {
    return { code: "BIO_LENGTH", message: `Giới thiệu phải có từ ${RULES.INTRODUCTION_MIN_LENGTH} đến ${RULES.INTRODUCTION_MAX_LENGTH} ký tự`, params: { min: RULES.INTRODUCTION_MIN_LENGTH, max: RULES.INTRODUCTION_MAX_LENGTH } };
  }
  if (
    !Number.isInteger(experienceYears) ||
    experienceYears < RULES.EXPERIENCE_MIN ||
    experienceYears > RULES.EXPERIENCE_MAX
  ) {
    return { code: "EXPERIENCE_INVALID_SHORT", message: "Số năm kinh nghiệm không hợp lệ" };
  }
  if (
    !Array.isArray(evidenceUrls) ||
    evidenceUrls.length > RULES.EVIDENCE_MAX_COUNT
  ) {
    return { code: "EVIDENCE_COUNT_LIMIT", message: `Chỉ được gửi tối đa ${RULES.EVIDENCE_MAX_COUNT} minh chứng`, params: { max: RULES.EVIDENCE_MAX_COUNT } };
  }
  for (const url of evidenceUrls) {
    if (
      typeof url !== "string" ||
      url.trim().length > RULES.EVIDENCE_URL_MAX_LENGTH
    ) {
      return { code: "EVIDENCE_URL_INVALID", message: "Đường dẫn minh chứng không hợp lệ" };
    }
    try {
      if (!["http:", "https:"].includes(new URL(url).protocol)) {
        return { code: "EVIDENCE_PROTOCOL_REQUIRED", message: "Minh chứng phải dùng địa chỉ HTTP hoặc HTTPS" };
      }
    } catch {
      return { code: "EVIDENCE_URL_FORMAT_INVALID", message: "Đường dẫn minh chứng không đúng định dạng URL" };
    }
  }
  return null;
};

const getMyArtisanProfile = async (req, res) => {
  try {
    await rejectOverdueArtisanChanges();
    let profile = await Artisan.findOne({ userId: req.user._id })
      .select("-isPublic")
      .lean();
    if (!profile) {
      return res
        .status(404)
        .json({ success: false, code: "ARTISAN_PROFILE_MISSING", message: "Chưa có hồ sơ nghệ nhân" });
    }
    // Hồ sơ direct-grant cũ từng được đánh dấu VERIFIED dù chưa có nội dung.
    // Đưa các hồ sơ rỗng về nháp để nghệ nhân có thể hoàn thiện và gửi duyệt.
    const hasProfileContent = Boolean(
      profile.bio?.trim() ||
      profile.evidenceUrls?.length ||
      profile.villageIds?.length ||
      profile.craftIds?.length ||
      profile.achievements?.length,
    );
    if (profile.verificationStatus === "VERIFIED" && !hasProfileContent) {
      profile = await Artisan.findOneAndUpdate(
        {
          _id: profile._id,
          updatedAt: profile.updatedAt,
          verificationStatus: "VERIFIED",
        },
        {
          $set: {
            verificationStatus: "DRAFT",
            verifiedBy: null,
            verifiedAt: null,
          },
        },
        { new: true, runValidators: true },
      ).select("-isPublic").lean();
      if (!profile)
        profile = await Artisan.findOne({ userId: req.user._id })
          .select("-isPublic")
          .lean();
      if (!profile)
        return res
          .status(404)
          .json({ success: false, code: "ARTISAN_PROFILE_MISSING", message: "Chưa có hồ sơ nghệ nhân" });
    }
    return res.status(200).json({ success: true, data: { profile } });
  } catch (error) {
    console.error("Get Artisan Profile Error:", error);
    return res
      .status(500)
      .json({ success: false, code: "ARTISAN_PROFILE_LOAD_FAILED", message: "Không thể tải hồ sơ nghệ nhân" });
  }
};

const updateMyArtisanProfile = async (req, res) => {
  try {
    const validationError = validateProfile(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, ...validationError });
    }
    const { bio, experienceYears, evidenceUrls = [] } = req.body;
    await rejectOverdueArtisanChanges();
    const now = new Date();
    const current = await Artisan.findOne({ userId: req.user._id })
      .select("_id updatedAt verificationStatus correctionDeadline pendingChanges.status pendingChanges.correctionDeadline")
      .lean();
    if (!current)
      return res
        .status(404)
        .json({ success: false, code: "ARTISAN_PROFILE_MISSING", message: "Chưa có hồ sơ nghệ nhân" });
    if (isStale(current, req.body.expectedUpdatedAt)) {
      return res
        .status(409)
        .json({
          success: false,
          code: "ARTISAN_PROFILE_STALE_FORM", message:
            "Hồ sơ đã thay đổi. Vui lòng làm mới, hủy form và mở lại trước khi gửi.",
        });
    }
    let profile = null;
    const proposedContent = {
      bio: bio.trim(),
      experienceYears,
      evidenceUrls: evidenceUrls.map((url) => url.trim()),
    };
    if (["DRAFT", "CHANGES_REQUESTED"].includes(current?.verificationStatus)) {
      const isOpenCorrection =
        current.verificationStatus === "CHANGES_REQUESTED" &&
        current.correctionDeadline &&
        current.correctionDeadline > now;
      if (current.verificationStatus === "DRAFT" || isOpenCorrection) {
        profile = await Artisan.findOneAndUpdate(
          {
            _id: current._id,
            updatedAt: current.updatedAt,
            verificationStatus: current.verificationStatus,
            ...(isOpenCorrection ? { correctionDeadline: { $gt: now } } : {}),
          },
          {
            $set: {
              ...proposedContent,
              verificationStatus: "PENDING",
              submittedAt: now,
              reviewNote: "",
              correctionDeadline: null,
              reviewedAt: null,
              reviewedBy: null,
            },
          },
          { new: true, runValidators: true },
        ).select("-isPublic");
      }
    } else if (current?.verificationStatus === "VERIFIED") {
      const pending = current.pendingChanges;
      const pendingIsOpen =
        pending?.status === "CHANGES_REQUESTED" &&
        pending.correctionDeadline &&
        pending.correctionDeadline > now;
      const canStartOrResubmit =
        !pending ||
        ["APPROVED", "REJECTED"].includes(pending.status) ||
        pendingIsOpen;
      if (canStartOrResubmit) {
        profile = await Artisan.findOneAndUpdate(
          {
            _id: current._id,
            updatedAt: current.updatedAt,
            verificationStatus: "VERIFIED",
            "pendingChanges.status": pending?.status ?? null,
            ...(pendingIsOpen
              ? { "pendingChanges.correctionDeadline": { $gt: now } }
              : {}),
          },
          {
            $set: {
              "pendingChanges.bio": proposedContent.bio,
              "pendingChanges.experienceYears": proposedContent.experienceYears,
              "pendingChanges.evidenceUrls": proposedContent.evidenceUrls,
              "pendingChanges.status": "PENDING",
              "pendingChanges.submittedAt": now,
              "pendingChanges.correctionDeadline": null,
              "pendingChanges.reviewNote": "",
              "pendingChanges.reviewedAt": null,
              "pendingChanges.reviewedBy": null,
            },
          },
          { new: true, runValidators: true },
        ).select("-isPublic");
      }
    }
    if (!profile) {
      return res.status(409).json({
        success: false,
        code: "ARTISAN_PROFILE_REVISION_EXPIRED", message:
          "Hồ sơ đã hết hạn bổ sung hoặc không ở trạng thái được chỉnh sửa",
      });
    }
    return res
      .status(200)
      .json({
        success: true,
        message: "Đã gửi hồ sơ chờ admin duyệt",
        data: { profile },
      });
  } catch (error) {
    console.error("Update Artisan Profile Error:", error);
    return res
      .status(500)
      .json({ success: false, code: "ARTISAN_PROFILE_SUBMIT_FAILED", message: "Không thể gửi hồ sơ nghệ nhân" });
  }
};

const getAdminArtisanProfiles = async (req, res) => {
  try {
    const pagination = parsePagination(req.query, {
      defaultLimit: 20,
      maxLimit: 50,
    });
    if (!pagination) {
      return res.status(400).json({
        success: false,
        code: "PAGINATION_INVALID", message: "Tham số phân trang không hợp lệ.",
      });
    }
    const { page, limit, skip } = pagination;
    await rejectOverdueArtisanChanges();
    const allowedStatuses = [
      "DRAFT",
      "PENDING",
      "CHANGES_REQUESTED",
      "VERIFIED",
      "REJECTED",
      "SUSPENDED",
    ];
    const status = req.query.status || "PENDING";
    if (status !== "ALL" && !allowedStatuses.includes(status)) {
      return res
        .status(400)
        .json({ success: false, code: "STATUS_FILTER_INVALID", message: "Trạng thái lọc không hợp lệ" });
    }
    const statusFilter = {
      PENDING: {
        $or: [
          { verificationStatus: "PENDING" },
          {
            verificationStatus: "VERIFIED",
            "pendingChanges.status": "PENDING",
          },
        ],
      },
      CHANGES_REQUESTED: {
        $or: [
          { verificationStatus: "CHANGES_REQUESTED" },
          {
            verificationStatus: "VERIFIED",
            "pendingChanges.status": "CHANGES_REQUESTED",
          },
        ],
      },
      VERIFIED: {
        verificationStatus: "VERIFIED",
        "pendingChanges.status": { $nin: ["PENDING", "CHANGES_REQUESTED"] },
      },
      DRAFT: { verificationStatus: "DRAFT" },
      REJECTED: { verificationStatus: "REJECTED" },
      SUSPENDED: { verificationStatus: "SUSPENDED" },
    };
    const filter = status === "ALL" ? {} : statusFilter[status];
    const [profiles, total] = await Promise.all([
      Artisan.find(filter)
        .select("-isPublic")
        .populate("userId", "fullName email role accountStatus")
        .populate("verifiedBy", "fullName email")
        .populate("lastAdminEditedBy", "fullName email")
        .sort({ submittedAt: -1, updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Artisan.countDocuments(filter),
    ]);
    const normalizedProfiles = profiles.map((profile) => {
      const hasPendingUpdate =
        profile.verificationStatus === "VERIFIED" &&
        ["PENDING", "CHANGES_REQUESTED"].includes(
          profile.pendingChanges?.status,
        );
      return {
        ...profile,
        displayStatus: hasPendingUpdate
          ? profile.pendingChanges.status
          : profile.verificationStatus,
        reviewData: hasPendingUpdate ? profile.pendingChanges : profile,
      };
    });
    const countFilter = (value) => statusFilter[value];
    const [
      totalCount,
      draftCount,
      pendingCount,
      changesCount,
      verifiedCount,
      rejectedCount,
      suspendedCount,
    ] = await Promise.all([
      Artisan.countDocuments({}),
      Artisan.countDocuments(countFilter("DRAFT")),
      Artisan.countDocuments(countFilter("PENDING")),
      Artisan.countDocuments(countFilter("CHANGES_REQUESTED")),
      Artisan.countDocuments(countFilter("VERIFIED")),
      Artisan.countDocuments(countFilter("REJECTED")),
      Artisan.countDocuments(countFilter("SUSPENDED")),
    ]);
    return res.status(200).json({
      success: true,
      data: {
        profiles: normalizedProfiles,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
        statistics: {
          total: totalCount,
          DRAFT: draftCount,
          PENDING: pendingCount,
          CHANGES_REQUESTED: changesCount,
          VERIFIED: verifiedCount,
          REJECTED: rejectedCount,
          SUSPENDED: suspendedCount,
        },
      },
    });
  } catch (error) {
    console.error("Get Admin Artisan Profiles Error:", error);
    return res
      .status(500)
      .json({
        success: false,
        code: "ARTISAN_PROFILE_LIST_FAILED", message: "Không thể tải danh sách hồ sơ nghệ nhân",
      });
  }
};

const reviewArtisanProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    const { decision, reviewNote = "", expectedUpdatedAt } = req.body || {};
    if (!mongoose.isValidObjectId(userId)) {
      return res
        .status(400)
        .json({ success: false, code: "ACCOUNT_ID_INVALID", message: "ID tài khoản không hợp lệ" });
    }
    if (!["APPROVED", "REQUEST_CHANGES"].includes(decision)) {
      return res
        .status(400)
        .json({
          success: false,
          code: "ARTISAN_REVIEW_DECISION_INVALID", message: "Quyết định duyệt hồ sơ không hợp lệ",
        });
    }
    if (
      typeof reviewNote !== "string" ||
      reviewNote.trim().length > RULES.REVIEW_NOTE_MAX_LENGTH
    ) {
      return res
        .status(400)
        .json({ success: false, code: "REVIEW_NOTE_INVALID", message: "Ghi chú không hợp lệ hoặc quá dài" });
    }
    if (decision === "REQUEST_CHANGES" && !reviewNote.trim()) {
      return res
        .status(400)
        .json({ success: false, code: "REVISION_NOTE_REQUIRED", message: "Vui lòng ghi nội dung cần bổ sung" });
    }
    const user = await User.exists({
      _id: userId,
      role: "ARTISAN",
      accountStatus: "ACTIVE",
    });
    if (!user) {
      return res
        .status(409)
        .json({
          success: false,
          code: "ARTISAN_NOT_ACTIVE", message: "Tài khoản không còn là nghệ nhân đang hoạt động",
        });
    }
    const now = new Date();
    const current = await Artisan.findOne({
      userId,
      $or: [
        { verificationStatus: "PENDING" },
        { verificationStatus: "VERIFIED", "pendingChanges.status": "PENDING" },
      ],
    }).select("_id updatedAt verificationStatus pendingChanges.status pendingChanges.bio pendingChanges.experienceYears pendingChanges.evidenceUrls").lean();
    if (!current) {
      return res
        .status(409)
        .json({
          success: false,
          code: "ARTISAN_PROFILE_NOT_PENDING", message: "Hồ sơ không còn ở trạng thái chờ duyệt",
        });
    }
    if (isStale(current, expectedUpdatedAt)) {
      return res
        .status(409)
        .json({
          success: false,
          code: "ARTISAN_PROFILE_STALE_REVIEW", message:
            "Hồ sơ đã thay đổi. Vui lòng đóng chi tiết và mở lại hồ sơ mới nhất.",
        });
    }
    const isUpdateReview =
      current.verificationStatus === "VERIFIED" &&
      current.pendingChanges?.status === "PENDING";
    const set = isUpdateReview
      ? {
          "pendingChanges.reviewNote": reviewNote.trim(),
          "pendingChanges.reviewedAt": now,
          "pendingChanges.reviewedBy": req.user._id,
          ...(decision === "APPROVED"
            ? {
                bio: current.pendingChanges.bio,
                experienceYears: current.pendingChanges.experienceYears,
                evidenceUrls: current.pendingChanges.evidenceUrls,
                "pendingChanges.status": "APPROVED",
                "pendingChanges.correctionDeadline": null,
                verifiedAt: now,
                verifiedBy: req.user._id,
              }
            : {
                "pendingChanges.status": "CHANGES_REQUESTED",
                "pendingChanges.correctionDeadline": new Date(
                  now.getTime() + 48 * 60 * 60 * 1000,
                ),
              }),
        }
      : decision === "APPROVED"
        ? {
            verificationStatus: "VERIFIED",
            verifiedAt: now,
            verifiedBy: req.user._id,
            correctionDeadline: null,
            reviewNote: reviewNote.trim(),
            reviewedAt: now,
            reviewedBy: req.user._id,
          }
        : {
            verificationStatus: "CHANGES_REQUESTED",
            correctionDeadline: new Date(now.getTime() + 48 * 60 * 60 * 1000),
            reviewNote: reviewNote.trim(),
            reviewedAt: now,
            reviewedBy: req.user._id,
            verifiedAt: null,
            verifiedBy: null,
          };
    const condition = isUpdateReview
      ? {
          _id: current._id,
          updatedAt: current.updatedAt,
          verificationStatus: "VERIFIED",
          "pendingChanges.status": "PENDING",
        }
      : {
          _id: current._id,
          updatedAt: current.updatedAt,
          verificationStatus: "PENDING",
        };
    const profile = await Artisan.findOneAndUpdate(
      condition,
      { $set: set },
      { new: true, runValidators: true },
    )
      .select("-isPublic")
      .populate("userId", "fullName email role accountStatus");
    if (!profile) {
      return res
        .status(409)
        .json({
          success: false,
          code: "ARTISAN_PROFILE_NOT_PENDING", message: "Hồ sơ không còn ở trạng thái chờ duyệt",
        });
    }
    return res
      .status(200)
      .json({
        success: true,
        message: "Đã cập nhật kết quả duyệt hồ sơ",
        data: { profile },
      });
  } catch (error) {
    console.error("Review Artisan Profile Error:", error);
    return res
      .status(500)
      .json({
        success: false,
        code: "ARTISAN_PROFILE_REVIEW_FAILED", message: "Không thể cập nhật kết quả duyệt hồ sơ",
      });
  }
};

const updateAdminArtisanProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.isValidObjectId(userId)) {
      return res
        .status(400)
        .json({ success: false, code: "ACCOUNT_ID_INVALID", message: "ID tài khoản không hợp lệ" });
    }
    const validationError = validateProfile(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, ...validationError });
    }
    const { bio, experienceYears, evidenceUrls = [] } = req.body;
    await rejectOverdueArtisanChanges();
    const activeUser = await User.exists({
      _id: userId,
      role: "ARTISAN",
      accountStatus: "ACTIVE",
    });
    if (!activeUser)
      return res
        .status(409)
        .json({
          success: false,
          code: "ARTISAN_NOT_ACTIVE", message: "Tài khoản không còn là nghệ nhân đang hoạt động",
        });
    const current = await Artisan.findOne({ userId })
      .select("_id updatedAt verificationStatus pendingChanges.status")
      .lean();
    if (!current)
      return res
        .status(404)
        .json({ success: false, code: "ARTISAN_PROFILE_NOT_FOUND", message: "Không tìm thấy hồ sơ nghệ nhân" });
    if (
      !["DRAFT", "PENDING", "CHANGES_REQUESTED", "VERIFIED"].includes(
        current.verificationStatus,
      ) ||
      isStale(current, req.body.expectedUpdatedAt)
    ) {
      return res
        .status(409)
        .json({
          success: false,
          code: "ARTISAN_PROFILE_EDIT_CONFLICT", message:
            "Hồ sơ không còn ở trạng thái được sửa hoặc đã thay đổi. Vui lòng đóng chi tiết và mở lại.",
        });
    }
    const isEditingPendingUpdate =
      current.verificationStatus === "VERIFIED" &&
      ["PENDING", "CHANGES_REQUESTED"].includes(current.pendingChanges?.status);
    const prefix = isEditingPendingUpdate ? "pendingChanges." : "";
    const profile = await Artisan.findOneAndUpdate(
      {
        _id: current._id,
        updatedAt: current.updatedAt,
        verificationStatus: current.verificationStatus,
      },
      {
        $set: {
          [`${prefix}bio`]: bio.trim(),
          [`${prefix}experienceYears`]: experienceYears,
          [`${prefix}evidenceUrls`]: evidenceUrls.map((item) => item.trim()),
          lastAdminEditedBy: req.user._id,
          lastAdminEditedAt: new Date(),
        },
      },
      { new: true, runValidators: true },
    )
      .select("-isPublic")
      .populate("userId", "fullName email role accountStatus")
      .populate("lastAdminEditedBy", "fullName email");
    if (!profile)
      return res
        .status(409)
        .json({
          success: false,
          code: "ARTISAN_PROFILE_CHANGED", message: "Hồ sơ vừa thay đổi. Vui lòng mở lại chi tiết.",
        });
    return res
      .status(200)
      .json({
        success: true,
        message: "Đã cập nhật thông tin quản trị hồ sơ",
        data: { profile },
      });
  } catch (error) {
    console.error("Update Admin Artisan Profile Error:", error);
    return res
      .status(500)
      .json({ success: false, code: "ARTISAN_PROFILE_UPDATE_FAILED", message: "Không thể cập nhật hồ sơ nghệ nhân" });
  }
};

module.exports = {
  getMyArtisanProfile,
  updateMyArtisanProfile,
  getAdminArtisanProfiles,
  reviewArtisanProfile,
  updateAdminArtisanProfile,
};
