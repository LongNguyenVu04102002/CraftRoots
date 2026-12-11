//Giúp 2 controller tái sử dụng chung logic quản lý hồ sơ nghệ nhân
const Artisan = require("../models/Artisan");
const User = require("../models/User");

//Kiểm tra Transaction
const requireTransaction = (session) => {
  if (!session || !session.inTransaction()) {
    throw new Error("Nghiệp vụ nghệ nhân phải nằm trong Transaction");
  }
};

// I. TẠO HOẶC KHÔI PHỤC HỒ SƠ NGHỆ NHÂN
const createOrRestoreArtisanProfile = async (user, session) => {
  //1. Kiểm tra Transaction
  requireTransaction(session);
  //2. Kiểm tra điều kiện tài khoản
  if (
    !user?._id ||
    user.role !== "ARTISAN" ||
    user.accountStatus !== "ACTIVE"
  ) {
    throw new Error("Tài khoản không đủ điều kiện tạo hồ sơ nghệ nhân");
  }
  //3. Lấy thông tin cấp quyền
  const access = user.artisanAccess;
  const application = user.artisanApplication;

  if (
    !access?.grantedBy ||
    !access?.grantedAt ||
    !["APPLICATION", "ADMIN_DIRECT"].includes(access.source)
  ) {
    throw new Error("Thông tin cấp quyền không hợp lệ");
  }

  // 4. Kiểm tra nguồn cấp quyền
  const fromApplication = access.source === "APPLICATION";

  if (fromApplication && application?.status !== "APPROVED") {
    throw new Error("Đơn đăng ký chưa được duyệt");
  }

  // 5. Tìm hồ sơ nghệ nhân hiện có
  const profile = await Artisan.findOne({
    userId: user._id,
  }).session(session);

  // 6. Nếu đã có hồ sơ thì khôi phục
  if (profile) {
    const approvedApplication = access.source === "APPLICATION";
    profile.verificationStatus = approvedApplication ? "VERIFIED" : "DRAFT";
    profile.verifiedBy = approvedApplication ? access.grantedBy : null;
    profile.verifiedAt = approvedApplication ? access.grantedAt : null;
    profile.reviewNote = "";
    profile.correctionDeadline = null;
    profile.pendingChanges = undefined;
    profile.submittedAt = null;
    profile.reviewedAt = null;
    profile.reviewedBy = null;

    await profile.save({ session });

    return profile;
  }

  // 7. Nếu chưa có thì tạo hồ sơ mới
  const newProfile = new Artisan({
    userId: user._id,
    displayName: user.fullName,
    avatarUrl: user.avatarUrl || "",

    bio: fromApplication ? application.introduction || "" : "",

    experienceYears: fromApplication ? (application.experienceYears ?? 0) : 0,
    evidenceUrls: fromApplication ? application.evidenceUrls || [] : [],

    verificationStatus: fromApplication ? "VERIFIED" : "DRAFT",
    verifiedBy: fromApplication ? access.grantedBy : null,
    verifiedAt: fromApplication ? access.grantedAt : null,

  });
  // 8. Lưu hồ sơ trong cùng Transaction
  await newProfile.save({ session });

  return newProfile;
};

// Tự từ chối hồ sơ yêu cầu bổ sung đã quá hạn 48 giờ.
const rejectOverdueArtisanChanges = async () => {
  const now = new Date();
  const reason = "Tự động từ chối vì quá hạn bổ sung hồ sơ 2 ngày.";
  const [profiles, pendingUpdates, applications] = await Promise.all([
    Artisan.updateMany(
      {
        verificationStatus: "CHANGES_REQUESTED",
        correctionDeadline: { $lte: now },
      },
      { $set: { verificationStatus: "REJECTED", reviewNote: reason, reviewedAt: now, reviewedBy: null } },
    ),
    Artisan.updateMany(
      { "pendingChanges.status": "CHANGES_REQUESTED", "pendingChanges.correctionDeadline": { $lte: now } },
      {
        $set: {
          "pendingChanges.status": "REJECTED",
          "pendingChanges.reviewNote": reason,
          "pendingChanges.reviewedAt": now,
          "pendingChanges.reviewedBy": null,
          "pendingChanges.correctionDeadline": null,
        },
      },
    ),
    User.updateMany(
      { "artisanApplication.status": "CHANGES_REQUESTED", "artisanApplication.correctionDeadline": { $lte: now } },
      { $set: { "artisanApplication.status": "REJECTED", "artisanApplication.reviewNote": reason, "artisanApplication.reviewedAt": now, "artisanApplication.reviewedBy": null, "artisanApplication.correctionDeadline": null } },
    ),
  ]);
  return { profiles, pendingUpdates, applications };
};

// II. ĐÌNH CHỈ HỒ SƠ NGHỆ NHÂN
const suspendArtisanProfile = async (userId, session) => {
  // 1. Kiểm tra Transaction
  requireTransaction(session);

  // 2. Đánh dấu hồ sơ đã bị thu hồi quyền nghệ nhân
  return Artisan.findOneAndUpdate(
    { userId },
    {
      $set: {
        verificationStatus: "SUSPENDED",
      },
    },
    {
      new: true,
      runValidators: true,
      session,
    },
  );
};

module.exports = {
  createOrRestoreArtisanProfile,
  suspendArtisanProfile,
  rejectOverdueArtisanChanges,
};
