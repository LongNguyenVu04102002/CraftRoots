// XỬ LÝ NGHIỆP VỤ TÀI KHOẢN
// cho phép người dùng xem, chỉnh sửa hồ sơ: họ tên, số điện thoại, ảnh đại diện
// sử dụng userController.js, userRoutes.js, userService.js
// gửi đơn trở thành nghệ nhân và xử lý đơn đăng ký (phối hợp Admin).
const mongoose = require("mongoose");
const { parsePagination } = require("../utils/pagination");
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const {
  validateUpdateProfile,
  validateChangePassword,
} = require("../services/validationService");
const {
  createOrRestoreArtisanProfile,
  suspendArtisanProfile,
} = require("../services/artisanService");
const RefreshToken = require("../models/RefreshToken");
//phần xử lý upload ảnh
const fs = require("fs/promises"); //tạo thư mục, xóa file
const path = require("path"); //ghép path
const { randomUUID } = require("crypto"); //tạo tên ngẫu nhiên
const sharp = require("sharp"); //kiểm tra, resize và chuyển định dạng hình ảnh
const RULES = require("../constants/validationRules");
//Lấy thông tin tài khoản
const getMe = (req, res) => {
  //đã qua middleware authenticate nên req.user đã có thông tin user
  const user = req.user; //
  return res.status(200).json({
    success: true,
    message: "Lấy thông tin tài khoản thành công",
    data: {
      user: {
        _id: req.user._id,
        fullName: req.user.fullName,
        email: req.user.email,
        phone: req.user.phone,
        avatarUrl: req.user.avatarUrl,
        role: req.user.role,
        accountStatus: req.user.accountStatus,
      },
    },
  });
};

//Cập nhật thông tin Profile
const updateProfile = async (req, res, next) => {
  try {
    //1.Lấy userId từ middleware authenticate
    const userId = req.user._id;
    //2. Lấy dữ liệu từ frontend gửi lên
    const { fullName, phone } = req.body;
    //3. Validate data = hàm validateUpdateProfile
    const error = validateUpdateProfile(req.body, true);
    if (error) {
      // tức là có lỗi, null là ko có lỗi
      return res.status(400).json({ ...error }); //đã return error lỗi string nên lấy luôn
    }
    //4. Tạo dữ liệu cập nhật
    const updates = {};

    //5. Trường hợp ko gửi đủ field thì field đó thành undefine nên cần kiểm tra mới đc gán
    if (fullName !== undefined) updates.fullName = fullName.trim();
    if (phone !== undefined) updates.phone = phone.trim();

    //kiểm tra 0 có thì trả luôn tránh query không cần thiết
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        code: "PROFILE_NO_CHANGES", message: "Không có dữ liệu cập nhật",
      });
    }
    //6. Cập nhật trong MongoDB
    const updatedUser = await User.findByIdAndUpdate(userId, updates, {
      new: true,
      runValidators: true,
    });

    //7. Return result khi ko tìm thấy
    if (!updatedUser) {
      return res.status(404).json({
        code: "USER_NOT_FOUND", message: "Không tìm thấy người dùng",
      });
    }
    //8. Return khi tìm thấy
    return res.status(200).json({
      success: true,
      message: "Cập nhật thành công",
      data: {
        user: {
          _id: updatedUser._id,
          fullName: updatedUser.fullName,
          email: updatedUser.email,
          phone: updatedUser.phone,
          avatarUrl: updatedUser.avatarUrl,
          role: updatedUser.role,
          accountStatus: updatedUser.accountStatus,
        },
      },
    });
  } catch (error) {
    if (error?.name === "ValidationError" || error?.name === "CastError") {
      return res.status(400).json({
        code: "PROFILE_INVALID", message: "Dữ liệu hồ sơ không hợp lệ.",
      });
    }
    return next(error);
  }
};

//Đổi mật khẩu
const changePassword = async (req, res) => {
  try {
    //1.Lấy userId từ middleware authenticate(authenticate đã biết ai đang đăng nhập)
    const userId = req.user._id;
    //2. Nhận 2 biến từ frontend
    const { currentPassword, newPassword } = req.body;
    //3. gọi validateChangePassword
    const error = validateChangePassword(req.body, true);
    if (error) {
      return res.status(400).json({
        ...error,
      });
    }
    //4. Tìm user và kiểm tra mật khẩu cũ
    const user = await User.findById(userId).select("+passwordHash");
    if (!user) {
      return res.status(404).json({ code: "USER_NOT_FOUND", message: "Không tìm thấy người dùng" });
    }
    //5. Kiểm tra mật khẩu hiện tại(currentPassword) có đúng ko
    // compare(plainPassword,hashedPassword) ko được đổi vị trí
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return res
        .status(400)
        .json({ code: "CURRENT_PASSWORD_INVALID", message: "Mật khẩu hiện tại không chính xác" });
    }
    //6. Băm và lưu mật khẩu mới
    const hashedNewPassword = await bcrypt.hash(newPassword, 12);

    //7. Cập nhật mật khẩu và vô hiệu hóa Reset Token cũ
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        passwordHash: user.passwordHash,
        accountStatus: "ACTIVE",
      },
      {
        $set: {
          passwordHash: hashedNewPassword,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!updatedUser) {
      return res.status(409).json({
        success: false,
        code: "ACCOUNT_CHANGED_RETRY", message: "Thông tin tài khoản đã thay đổi. Vui lòng thử lại.",
      });
    }
    //9. Trả về kết quả thành công cho frontend
    return res.status(200).json({ message: "Đổi mật khẩu thành công" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ code: "SERVER_ERROR_SHORT", message: "Lỗi server" });
  }
};

// Chỉ xóa ảnh WebP do luồng upload avatar của hệ thống tạo ra.
// Không xóa ảnh seed, URL bên ngoài hoặc đường dẫn do client cung cấp.
const removeOldAvatar = async (avatarUrl, avatarDirectory) => {
  const match = typeof avatarUrl === "string" && avatarUrl.match(
    /^\/uploads\/avatars\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp)$/i,
  );
  if (!match) return;

  try {
    // Giữ ảnh nếu vẫn được tài khoản khác sử dụng.
    if (await User.exists({ avatarUrl })) return;
    await fs.unlink(path.join(avatarDirectory, match[1]));
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Không thể dọn ảnh đại diện cũ:", error);
    }
    // Dọn ảnh cũ thất bại không làm hỏng cập nhật avatar đã thành công.
  }
};

const uploadAvatar = async (req, res) => {
  let savedFilePath = null;
  let updateAttempted = false;
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        code: "AVATAR_REQUIRED", message: "Vui lòng chọn ảnh đại diện",
      });
    }

    const imageBuffer = req.file.buffer;
    let processedImage;
    try {
      const metadata = await sharp(imageBuffer, {
        limitInputPixels: 16000000,
      }).metadata();
      const allowedFormats = ["jpeg", "png", "webp"];
      const frames = metadata.pages || 1;
      const frameHeight = metadata.pageHeight || metadata.height;

      if (
        !allowedFormats.includes(metadata.format) ||
        !metadata.width ||
        !frameHeight ||
        metadata.width > 4000 ||
        frameHeight > 4000 ||
        metadata.width * frameHeight * frames > 16000000
      ) {
        return res.status(400).json({
          success: false,
          code: "AVATAR_INVALID_OR_LARGE", message: "Ảnh không hợp lệ hoặc kích thước quá lớn",
        });
      }

      // Giải mã và mã hóa lại trước khi ghi file. Avatar vẫn là ảnh tĩnh.
      processedImage = await sharp(imageBuffer, {
        limitInputPixels: 16000000,
        failOn: "warning",
      })
        .rotate()
        .resize(256, 256, { fit: "cover" })
        .webp({ quality: 80 })
        .toBuffer();
    } catch {
      return res.status(400).json({
        success: false,
        code: "AVATAR_FILE_INVALID", message: "File ảnh không hợp lệ",
      });
    }

    if (processedImage.length > 3 * 1024 * 1024) {
      return res.status(413).json({
        success: false,
        code: "AVATAR_PROCESSED_TOO_LARGE", message: "Ảnh đại diện sau xử lý không được vượt quá 3 MiB",
      });
    }

    const avatarDirectory = path.join(__dirname, "..", "uploads", "avatars");
    await fs.mkdir(avatarDirectory, { recursive: true });
    const filename = `${randomUUID()}.webp`;
    savedFilePath = path.join(avatarDirectory, filename);
    await fs.writeFile(savedFilePath, processedImage);
    const avatarUrl = `/uploads/avatars/${filename}`;

    // Lấy đúng avatar trước cập nhật từ thao tác atomic, không dùng req.user.avatarUrl
    // vì req.user có thể đã cũ khi hai lượt upload diễn ra đồng thời.
    updateAttempted = true;
    const previousUser = await User.findByIdAndUpdate(
      req.user._id,
      { avatarUrl },
      { new: false, runValidators: true },
    );
    if (!previousUser) {
      await fs.unlink(savedFilePath).catch(() => {});
      savedFilePath = null;
      return res.status(404).json({
        success: false,
        code: "USER_NOT_FOUND", message: "Không tìm thấy người dùng",
      });
    }

    // DB đã trỏ tới ảnh mới; chỉ dọn ảnh cũ thuộc hệ thống.
    if (previousUser.avatarUrl !== avatarUrl) {
      await removeOldAvatar(previousUser.avatarUrl, avatarDirectory);
    }

    return res.status(200).json({
      success: true,
      message: "Cập nhật ảnh đại diện thành công",
      data: {
        user: {
          _id: previousUser._id,
          fullName: previousUser.fullName,
          email: previousUser.email,
          phone: previousUser.phone,
          avatarUrl,
          role: previousUser.role,
          accountStatus: previousUser.accountStatus,
        },
      },
    });
  } catch (error) {
    console.error(error);
    // Chỉ dọn ảnh mới nếu chắc chắn chưa gửi cập nhật DB. Nếu DB lỗi mạng
    // sau khi gửi cập nhật, giữ file để tránh xóa ảnh có thể đã được tham chiếu.
    if (savedFilePath && !updateAttempted) {
      await fs.unlink(savedFilePath).catch(() => {});
    }
    return res.status(500).json({
      success: false,
      code: "AVATAR_UPLOAD_FAILED", message: "Lỗi server khi tải ảnh đại diện",
    });
  }
};

//User management

//ADMIN: Lấy danh sách tài khoản có phân trang
const getAllUsers = async (req, res, next) => {
  try {
    //1. Kiểm tra và chuẩn hóa phân trang
    const pagination = parsePagination(req.query, {
      defaultLimit: 10,
      maxLimit: 20,
    });
    if (!pagination) {
      return res.status(400).json({
        success: false,
        code: "PAGINATION_INVALID", message: "Tham số phân trang không hợp lệ.",
      });
    }
    const { page, limit, skip } = pagination;
    let filter;
    try {
      filter = buildUserFilter(req.query);
    } catch (error) {
      if (error instanceof UserFilterError) {
        return res.status(400).json({ success: false, code: error.code, message: error.message });
      }
      throw error;
    }

    //3. Lấy danh sách và thống kê bằng các truy vấn đọc độc lập
    const [
      users,
      total,
      totalAccounts,
      activeAccounts,
      artisanAccounts,
      lockedAccounts,
    ] = await Promise.all([
      User.find(filter)
        .select(
          "fullName email phone avatarUrl role artisanApplication.status accountStatus lastLoginAt createdAt",
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
      User.countDocuments({}),
      User.countDocuments({ accountStatus: "ACTIVE" }),
      User.countDocuments({ role: "ARTISAN" }),
      User.countDocuments({ accountStatus: "LOCKED" }),
    ]);

    //5. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Lấy danh sách người dùng thành công",
      data: {
        users,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
        // Thống kê tổng quan tài khoản
        statistics: {
          totalAccounts,
          activeAccounts,
          artisanAccounts,
          lockedAccounts,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};
// ADMIN: Tìm kiếm theo tên, role, trạng thái tài khoản
class UserFilterError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

const buildUserFilter = ({ search, role, accountStatus }) => {
  const filter = {};

  //Lọc theo vai trò
  if (role !== undefined) {
    if (
      typeof role !== "string" ||
      !["USER", "ARTISAN", "ADMIN"].includes(role.trim().toUpperCase())
    ) {
      throw new UserFilterError("Role không hợp lệ", "USER_ROLE_FILTER_INVALID");
    }
    filter.role = role.trim().toUpperCase();
  }

  //Lọc theo trạng thái tài khoản
  if (accountStatus !== undefined) {
    if (
      typeof accountStatus !== "string" ||
      !["ACTIVE", "LOCKED", "DISABLED"].includes(
        accountStatus.trim().toUpperCase(),
      )
    ) {
      throw new UserFilterError("Trạng thái tài khoản không hợp lệ", "USER_STATUS_FILTER_INVALID");
    }

    filter.accountStatus = accountStatus.trim().toUpperCase();
  }

  //Tìm theo tên, email , số điện thoại
  if (search !== undefined) {
    if (typeof search !== "string" || search.length > 100) {
      throw new UserFilterError("Từ khóa tìm kiếm không hợp lệ", "SEARCH_INVALID");
    }
    const keyword = search.trim();
    if (keyword) {
      //biến ký tự đặc biệt thành thông thường
      const safeKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { fullName: { $regex: safeKeyword, $options: "i" } }, //case-insensitive: không phân biệt hoa thường
        { email: { $regex: safeKeyword, $options: "i" } },
        { phone: { $regex: safeKeyword, $options: "i" } },
      ];
    }
  }
  return filter;
};
// ADMIN: Lấy chi tiết thông tin 1 user
const getUserById = async (req, res) => {
  try {
    //1. Lấy ID từ URL
    const { id } = req.params;
    //2. Kiểm tra định dạng MongoDB ObjectId
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        code: "ACCOUNT_ID_INVALID_LEGACY", message: "ID tài khoản ko hợp lệ",
      });
    }
    //3. Tìm người dùng theo ID
    const user = await User.findById(id)
      .select(
        "fullName email phone avatarUrl role accountStatus lastLoginAt createdAt updatedAt",
      )
      .lean(); // chỉ đọc data dùng .lean() để tối ưu
    //4. Không tìm thấy tài khoản
    if (!user) {
      return res.status(404).json({
        success: false,
        code: "ACCOUNT_NOT_FOUND", message: "Không tìm thấy tài khoản",
      });
    }
    //5. Trả thông tin tài khoản
    return res.status(200).json({
      success: true,
      message: "Lấy chi tiết tài khoản thành công",
      data: {
        user,
      },
    });
  } catch (error) {
    console.error("Get User By ID Error:", error);
    return res.status(500).json({
      success: false,
      code: "ACCOUNT_DETAIL_FAILED", message: "Lỗi server khi lấy chi tiết tài khoản",
    });
  }
};
// ADMIN: Khóa hoặc mở khóa tài khoản
const changeUserStatus = async (req, res) => {
  try {
    //1. Lấy ID tài khoản từ URL
    const { id } = req.params;

    //2. Lấy trạng thái mới từ request body
    const { accountStatus } = req.body ?? {};
    //3. Kiểm tra định dạng ObjectId
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        code: "ACCOUNT_ID_INVALID", message: "ID tài khoản không hợp lệ",
      });
    }
    // 4. Validate trạng thái mới
    if (
      typeof accountStatus !== "string" ||
      !["ACTIVE", "LOCKED"].includes(accountStatus.trim().toUpperCase())
    ) {
      return res.status(400).json({
        success: false,
        code: "ACCOUNT_STATUS_INVALID", message: "Trạng thái chỉ được là ACTIVE hoặc LOCKED",
      });
    }
    const newStatus = accountStatus.trim().toUpperCase();

    //5. Tìm tài khoản cần cập nhật
    const user = await User.findById(id).select(
      "fullName email role accountStatus",
    );
    if (!user) {
      return res.status(404).json({
        success: false,
        code: "ACCOUNT_NOT_FOUND", message: "Không tìm thấy tài khoản",
      });
    }
    //6. Không cho ADMIN tự khóa chính mình
    if (
      user._id.toString() === req.user._id.toString() &&
      newStatus === "LOCKED"
    ) {
      return res.status(403).json({
        success: false,
        code: "ACCOUNT_SELF_LOCK", message: "Bạn không thể tự khóa tài khoản của mình",
      });
    }
    // 7. Tạm thời không cho khóa tài khoản ADMIN khác
    if (user.role === "ADMIN" && newStatus === "LOCKED") {
      return res.status(403).json({
        success: false,
        code: "ADMIN_LOCK_FORBIDDEN", message: "Không được khóa tài khoản ADMIN",
      });
    }
    // 8. Không thay đổi trạng thái của tài khoản DISABLED
    if (user.accountStatus === "DISABLED") {
      return res.status(409).json({
        success: false,
        code: "ACCOUNT_DISABLED_UPDATE", message: "Không thể thay đổi tài khoản đã bị vô hiệu hóa",
      });
    }
    // 9. Nếu trạng thái không thay đổi
    if (user.accountStatus === newStatus) {
      return res.status(200).json({
        success: true,
        message: "Tài khoản đã ở trạng thái này",
        data: { user },
      });
    }
    // 10. Cập nhật trạng thái trong MongoDB
    const updatedUser = await User.findByIdAndUpdate(
      id,
      { $set: { accountStatus: newStatus } },
      { new: true, runValidators: true }, //runValidators giúp chạy validate trong MongoDB
    ).select("fullName email phone avatarUrl role accountStatus updatedAt");
    //12.(Phần thêm) Nếu tài khoản bị khóa, thu hồi toàn bộ Refresh Token
    if (newStatus === "LOCKED") {
      await RefreshToken.updateMany(
        //updateMany vì 1 user có thể có nhiều refresh token trên nhiều thiết bị
        {
          userId: updatedUser._id,
          revokedAt: null,
        },
        {
          $set: {
            revokedAt: new Date(),
          },
        },
      );
    }
    //11. Trả kết quả
    return res.status(200).json({
      success: true,
      message:
        newStatus === "LOCKED"
          ? "Khóa tài khoản thành công"
          : "Mở khóa tài khoản thành công",
      data: {
        user: updatedUser,
      },
    });
  } catch (error) {
    console.error("Change User Status Error:", error);
    return res.status(500).json({
      success: false,
      code: "ACCOUNT_STATUS_UPDATE_FAILED", message: "Lỗi server khi thay đổi trạng thái tài khoản",
    });
  }
};
// ADMIN: Thay đổi vai trò tài khoản
const changeUserRole = async (req, res) => {
  try {
    //1. Lấy ID từ URL
    const { id } = req.params;
    //2. Lấy role mới và lý do cấp quyền
    const { role, grantNote = "" } = req.body ?? {};
    //3. Validate ObjectId
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        code: "ACCOUNT_ID_INVALID", message: "ID tài khoản không hợp lệ",
      });
    }
    //4. Validate role mới
    if (
      typeof role !== "string" ||
      !["USER", "ARTISAN"].includes(role.trim().toUpperCase())
    ) {
      return res.status(400).json({
        success: false,
        code: "ACCOUNT_ROLE_INVALID", message: "Chỉ được thay đổi role thành USER hoặc ARTISAN",
      });
    }
    const newRole = role.trim().toUpperCase();

    //5. Tìm tài khoản cần cập nhật
    const user = await User.findById(id).select(
      "fullName email role accountStatus artisanApplication.status",
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        code: "ACCOUNT_MISSING", message: "Tài khoản không tồn tại",
      });
    }
    //6. Không cho ADMIN tự đổi role
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        code: "ACCOUNT_SELF_ROLE", message: "Bạn không thể tự thay đổi vai trò",
      });
    }
    //7. Không cho đổi role của ADMIN khác
    if (user.role === "ADMIN") {
      return res.status(403).json({
        success: false,
        code: "ADMIN_ROLE_FORBIDDEN", message: "Không được thay đổi vai trò tài khoản ADMIN",
      });
    }
    //8. Không sửa tài khoản DISABLED
    if (user.accountStatus === "DISABLED") {
      return res.status(409).json({
        success: false,
        code: "ACCOUNT_DISABLED_ROLE", message: "Không thể thay đổi tài khoản đã vô hiệu hóa",
      });
    }
    //9. Kiểm tra role có thay đổi không tránh lặp thao tác ghi ko cần thiết
    if (user.role === newRole) {
      return res.status(200).json({
        success: true,
        message: "Tài khoản đã có vai trò này",
        data: { user },
      });
    }
    //10. Xác định trạng thái đơn đăng ký
    const applicationStatus =
      user.artisanApplication?.status ?? "NOT_REQUESTED";

    // Dữ liệu cần cập nhật
    const updates = {
      role: newRole,
    };

    // Kiểm tra nghiệp vụ khi cấp quyền ARTISAN
    if (newRole === "ARTISAN") {
      //10.1. Chỉ cấp quyền cho tài khoản đang hoạt động
      if (user.accountStatus !== "ACTIVE") {
        return res.status(409).json({
          success: false,
          code: "ARTISAN_GRANT_ACTIVE_ONLY", message: "Chỉ được cấp quyền nghệ nhân cho tài khoản đang hoạt động",
        });
      }

      //10.2. Kiểm tra trạng thái đơn đủ điều kiện
      if (
        !["NOT_REQUESTED", "REJECTED", "APPROVED"].includes(applicationStatus)
      ) {
        return res.status(409).json({
          success: false,
          code: "ARTISAN_GRANT_CONFLICT", message:
            "Đơn đăng ký đang chờ xét duyệt hoặc không đủ điều kiện cấp quyền",
        });
      }

      //10.3. Xác định có phải cấp quyền trực tiếp không
      const isDirectGrant = applicationStatus !== "APPROVED";

      //10.4. Validate ghi chú cấp quyền
      if (
        typeof grantNote !== "string" ||
        grantNote.trim().length > RULES.GRANT_NOTE_MAX_LENGTH
      ) {
        return res.status(400).json({
          success: false,
          code: "ARTISAN_GRANT_NOTE_TOO_LONG", params: { max: RULES.GRANT_NOTE_MAX_LENGTH }, message: `Ghi chú cấp quyền không được vượt quá ${RULES.GRANT_NOTE_MAX_LENGTH} ký tự`,
        });
      }

      //10.5. Bắt buộc nhập lý do nếu cấp quyền trực tiếp
      if (isDirectGrant && !grantNote.trim()) {
        return res.status(400).json({
          success: false,
          code: "ARTISAN_GRANT_REASON_REQUIRED", message: "Vui lòng nhập lý do cấp quyền nghệ nhân trực tiếp",
        });
      }

      //10.6. Lưu thông tin cấp quyền
      updates.artisanAccess = {
        source: isDirectGrant ? "ADMIN_DIRECT" : "APPLICATION",

        grantedAt: new Date(),

        grantedBy: req.user._id,

        grantNote: grantNote.trim(),
      };
    }
    //10.7. Lưu thời điểm thu hồi quyền nghệ nhân
    if (user.role === "ARTISAN" && newRole === "USER") {
      updates.artisanRevokedAt = new Date();
    }
    //11. Tạo điều kiện cập nhật
    const updateFilter = {
      _id: id,

      // Đảm bảo Role chưa thay đổi
      role: user.role,

      // Đảm bảo trạng thái tài khoản chưa thay đổi
      accountStatus: user.accountStatus,
    };

    // Kiểm tra trạng thái đơn khi cấp quyền ARTISAN
    if (newRole === "ARTISAN") {
      if (applicationStatus === "NOT_REQUESTED") {
        // Hỗ trợ cả tài khoản cũ chưa có trường trạng thái đơn
        updateFilter.$or = [
          {
            "artisanApplication.status": "NOT_REQUESTED",
          },
          {
            "artisanApplication.status": {
              $exists: false,
            },
          },
        ];
      } else {
        updateFilter["artisanApplication.status"] = applicationStatus;
      }
    }

    // Cập nhật User và Artisan trong cùng Transaction
    let updatedUser = null;
    await mongoose.connection.transaction(async (session) => {
      //1. Cập nhật Role và thông tin tài khoản
      updatedUser = await User.findOneAndUpdate(
        updateFilter,
        { $set: updates },
        { new: true, runValidators: true, session },
      ).select(
        "fullName email phone avatarUrl role accountStatus " +
          "artisanApplication.status " +
          "artisanApplication.introduction " +
          "artisanApplication.experienceYears " +
          "artisanAccess artisanRevokedAt updatedAt",
      );
      // 2. Tài khoản không còn đủ điều kiện cập nhật
      if (!updatedUser) return;
      // 3. Cấp hoặc khôi phục quyền nghệ nhân
      if (newRole === "ARTISAN") {
        await createOrRestoreArtisanProfile(updatedUser, session);
      }
      // 4. Thu hồi quyền nghệ nhân
      else if (newRole === "USER") {
        await suspendArtisanProfile(updatedUser._id, session);
      }
    });

    if (!updatedUser) {
      return res.status(409).json({
        success: false,
        code: "ACCOUNT_CONCURRENT_CHANGE", message: "Tài khoản vừa thay đổi. Vui lòng tải lại và thử lại",
      });
    }
    // 12. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Thay đổi vai trò tài khoản thành công",
      data: {
        user: updatedUser,
      },
    });
  } catch (error) {
    console.error("Change User Role Error:", error);
    return res.status(500).json({
      success: false,
      code: "ACCOUNT_ROLE_UPDATE_FAILED", message: "Lỗi server khi thay đổi vai trò tài khoản",
    });
  }
};

module.exports = {
  updateProfile,
  getMe,
  changePassword,
  uploadAvatar,
  getAllUsers,
  getUserById,
  changeUserStatus,
  changeUserRole,
};
