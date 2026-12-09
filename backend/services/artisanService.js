//Giúp 2 controller tái sử dụng chung logic quản lý hồ sơ nghệ nhân
const Artisan = require("../models/Artisan");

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
    profile.verificationStatus = "VERIFIED";
    profile.verifiedBy = access.grantedBy;
    profile.verifiedAt = access.grantedAt;
    profile.isPublic = false;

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

    verificationStatus: "VERIFIED",
    verifiedBy: access.grantedBy,
    verifiedAt: access.grantedAt,

    isPublic: false,
  });
  // 8. Lưu hồ sơ trong cùng Transaction
  await newProfile.save({ session });

  return newProfile;
};

// II. ĐÌNH CHỈ HỒ SƠ NGHỆ NHÂN
const suspendArtisanProfile = async (userId, session) => {
  // 1. Kiểm tra Transaction
  requireTransaction(session);

  // 2. Đình chỉ và ẩn hồ sơ
  return Artisan.findOneAndUpdate(
    { userId },
    {
      $set: {
        verificationStatus: "SUSPENDED",
        isPublic: false,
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
};
