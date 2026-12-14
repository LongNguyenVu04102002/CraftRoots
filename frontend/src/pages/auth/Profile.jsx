import { getPortalNavigation } from "../../utils/portalNavigation";
import { translateApiError } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { useEffect, useRef, useState } from "react";
import viVN from "antd/locale/vi_VN";
import enGB from "antd/locale/en_GB";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import {
  Button,
  Card,
  ConfigProvider,
  Form,
  Input,
  message as antdMessage,
  Upload,
} from "antd";
import {
  UserRound,
  ShieldCheck,
  Pencil,
  KeyRound,
  House,
  LogOut,
  Camera,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import {
  updateProfile,
  changePassword,
  uploadAvatar,
} from "../../services/userService";

import "./Profile.css";

const Profile = () => {
  const { t: tUI, i18n } = useTranslation(["profile", "common", "auth", "navbar"]);

  const [message, messageHolder] = antdMessage.useMessage();
  const { logout } = useAuth();
  const { user, setUser } = useOutletContext();
  const navigate = useNavigate();

  // 1. State cho Update Profile
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // 2. State cho Change Password
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordForm] = Form.useForm();
  const [profileForm] = Form.useForm();
  const language = i18n.resolvedLanguage;
  const previousLanguage = useRef(language);

  // Chỉ cập nhật lỗi đang hiển thị, không reset hoặc gửi form khi đổi ngôn ngữ.
  useEffect(() => {
    if (previousLanguage.current === language) return;
    previousLanguage.current = language;
    for (const form of [isEditing && profileForm, showPasswordForm && passwordForm].filter(Boolean)) {
      const names = form.getFieldsError().filter(field => field.errors.length).map(field => field.name);
      if (names.length) void form.validateFields(names).catch(() => {});
    }
  }, [language, isEditing, showPasswordForm, profileForm, passwordForm]);

  // 3. State cho Logout
  const [loggingOut, setLoggingOut] = useState(false);

  //4. State cho Upload Avatar
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  // Trang chủ theo vai trò
  const { homePath } = getPortalNavigation(user.role);

  // 4. Cập nhật Profile
  const handleUpdateProfile = async (values) => {
    try {
      setSaving(true);

      const updatedUser = await updateProfile({
        fullName: values.fullName.trim(),
        phone: (values.phone ?? "").trim(),
      });

      // Cập nhật state React
      setUser(updatedUser);

      // Khóa chế độ chỉnh sửa sau khi lưu thành công
      setIsEditing(false);

      message.success(uiI18n.t("profile:profile.profileUpdatedSuccessfully"));
    } catch (error) {
      message.error(translateApiError(error, "", "profile:profile.updateFailed"));
    } finally {
      setSaving(false);
    }
  };

  // 5. Đổi mật khẩu
  const handleChangePassword = async (values) => {
    try {
      setChangingPassword(true);

      await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      message.success(uiI18n.t("profile:profile.passwordChangedSuccessfully"));

      passwordForm.resetFields();
      setShowPasswordForm(false);
    } catch (error) {
      message.error(translateApiError(error, "", "profile:profile.unableToChangePassword"));
    } finally {
      setChangingPassword(false);
    }
  };

  // 6. Đăng xuất
  const handleLogout = async () => {
    try {
      setLoggingOut(true);

      await logout();

      message.success(uiI18n.t("profile:profile.loggedOutSuccessfully"));
      navigate("/", { replace: true, state: { pageTop: "smooth" } });
    } catch (error) {
      message.error(translateApiError(error, "", "navbar:logoutFailed"));
    } finally {
      setLoggingOut(false);
    }
  };

  // 7. Xử lý Upload Avatar
  const handleAvatarUpload = async (file) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    // Kiểm tra loại ảnh
    if (!allowedTypes.includes(file.type)) {
      message.error(uiI18n.t("profile:profile.onlyJpgPngOrWebpIsSupported"));
      return;
    }

    // Kiểm tra dung lượng
    if (file.size > 3 * 1024 * 1024) {
      message.error(uiI18n.t("profile:profile.imageMustNotExceed3Mib"));
      return;
    }

    try {
      setUploadingAvatar(true);

      const updatedUser = await uploadAvatar(file);

      // Cập nhật AuthContext
      setUser(updatedUser);

      message.success(uiI18n.t("profile:profile.profilePictureUpdatedSuccessfully"));
    } catch (error) {
      console.error("Upload Avatar Error:", error);
      message.error(translateApiError(error, "", "profile:profile.uploadFailed"));
    } finally {
      setUploadingAvatar(false);
    }
  };

  // 8. Tạo URL ảnh từ đường dẫn Backend
  const avatarSrc = user.avatarUrl
    ? new URL(user.avatarUrl, "http://localhost:5000").href
    : null;
  return (
    <ConfigProvider
      locale={language === "en" ? enGB : viVN}
      theme={{
        token: {
          borderRadius: 5,
        },
      }}
    >
      {messageHolder}
      <div className="profile-page">
        {/* 1. ĐƯỜNG DẪN TRANG CHỦ */}
        <div className="profile-breadcrumb">
          <Link to={homePath}>
            <House size={16} />
            {tUI("navbar:home")}
          </Link>
          <span>/</span>
          <span>{tUI("common:accountLinks.profile")}</span>
        </div>

        {/* 2. GIỚI THIỆU VÀ UPLOAD AVATAR */}
        <div className="profile-heading">
          <Upload
            accept="image/jpeg,image/png,image/webp"
            showUploadList={false}
            disabled={uploadingAvatar}
            beforeUpload={(file) => {
              handleAvatarUpload(file);

              // Không để Ant Design tự gửi request
              return false;
            }}
          >
            <button
              type="button"
              className="profile-avatar"
              disabled={uploadingAvatar}
              title={tUI("profile:profile.clickToChangeYourProfilePicture")}
              aria-label={tUI("profile:profile.changeProfilePicture")}
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={tUI("common:avatar")}
                  className="profile-avatar-image"
                />
              ) : (
                <UserRound size={27} />
              )}
              {/* Lớp phủ hiển thị khi hover */}
              <span className="profile-avatar-overlay">
                <Camera size={26} />
              </span>
            </button>
          </Upload>

          <div>
            <h1>{tUI("profile:profile.myProfile")}</h1>
            <p>{tUI("profile:profile.manageYourPersonalInformationAndAccountSecurity")}</p>
            {uploadingAvatar && <p>{tUI("profile:profile.uploadingImage")}</p>}
          </div>
        </div>

        {/* 3. CARD THÔNG TIN CÁ NHÂN */}
        <Card
          className="profile-card"
          title={
            <span className="profile-card-title">
              <UserRound size={16} />
              {tUI("profile:profile.personalInformation")}
            </span>
          }
          extra={
            !isEditing && (
              <Button
                icon={<Pencil size={15} />}
                onClick={() => setIsEditing(true)}
              >
                {tUI("common:edit")}
              </Button>
            )
          }
        >
          {/* CHẾ ĐỘ XEM THÔNG TIN */}
          {!isEditing && (
            <div className="profile-details">
              <div className="profile-field">
                <span>{tUI("auth:register.fullName")}</span>
                <strong>{user.fullName}</strong>
              </div>

              <div className="profile-field">
                <span>{tUI("auth:register.phone")}</span>
                <strong>{user.phone || tUI("profile:profile.notUpdated")}</strong>
              </div>

              <div className="profile-field">
                <span>Email</span>
                <strong>{user.email}</strong>
              </div>

              <div className="profile-field">
                <span>{tUI("profile:profile.role")}</span>
                <strong>{tUI(`common:roles.${user.role}`, { defaultValue: user.role })}</strong>
              </div>

              <div className="profile-field">
                <span>{tUI("profile:profile.accountStatus")}</span>
                <span className="profile-status">{tUI(`common:accountStatuses.${user.accountStatus}`, { defaultValue: user.accountStatus })}</span>
              </div>
            </div>
          )}

          {/* CHẾ ĐỘ CHỈNH SỬA THÔNG TIN */}
          {isEditing && (
            <Form
              form={profileForm}
              preserve={false}
              layout="vertical"
              initialValues={{
                fullName: user.fullName,
                phone: user.phone || "",
              }}
              onFinish={handleUpdateProfile}
            >
              <Form.Item
                label={tUI("profile:profile.fullName")}
                name="fullName"
                validateTrigger="onBlur"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: tUI("auth:validation.fullNameRequired"),
                  },
                  {
                    transform: (value) => value?.trim(),
                    min: 2,
                    max: 50,
                    message: tUI("profile:profile.fullNameMustBeBetween2And50Characters"),
                  },
                  {
                    transform: (value) => value?.trim(),
                    pattern: /^[\p{L}\p{M}\s.'-]+$/u,
                    message: tUI("auth:validation.fullNameInvalid"),
                  },
                ]}
              >
                <Input placeholder={tUI("profile:profile.enterYourFullName")} />
              </Form.Item>

              <Form.Item label="Email">
                <Input value={user.email} disabled />
              </Form.Item>

              <Form.Item
                label={tUI("auth:register.phone")}
                name="phone"
                validateTrigger="onBlur"
                rules={[
                  {
                    pattern: /^(?:0\d{9})?$/,
                    message:
                      tUI("auth:validation.phoneInvalid"),
                  },
                  {
                    transform: (value) => value?.trim(),
                    pattern: /^(?:0\d{9})?$/,
                    message:
                      tUI("auth:validation.phoneInvalid"),
                  },
                ]}
              >
                <Input placeholder={tUI("profile:profile.enterYourPhoneNumber")} />
              </Form.Item>

              <div className="profile-form-actions">
                <Button disabled={saving} onClick={() => setIsEditing(false)}>
                  {tUI("common:cancel")}
                </Button>

                <Button type="primary" htmlType="submit" loading={saving}>
                  {tUI("profile:profile.saveChanges")}
                </Button>
              </div>
            </Form>
          )}
        </Card>

        {/* 4. CARD BẢO MẬT TÀI KHOẢN */}
        <Card
          className="profile-card"
          title={
            <span className="profile-card-title">
              <ShieldCheck size={19} />
              {tUI("profile:profile.accountSecurity")}
            </span>
          }
          extra={
            !showPasswordForm && (
              <Button
                icon={<KeyRound size={15} />}
                onClick={() => setShowPasswordForm(true)}
              >
                {tUI("profile:profile.changePassword")}
              </Button>
            )
          }
        >
          {/* HIỂN THỊ KHI CHƯA ĐỔI MẬT KHẨU */}
          {!showPasswordForm && (
            <div className="profile-password-preview">
              <div className="profile-field">
                <span>{tUI("auth:login.password")}</span>
                <strong>•••••••••••</strong>
              </div>
            </div>
          )}

          {/* FORM ĐỔI MẬT KHẨU */}
          {showPasswordForm && (
            <Form
              form={passwordForm}
              layout="vertical"
              onFinish={handleChangePassword}
              autoComplete="off"
            >
              <Form.Item
                label={tUI("profile:profile.currentPassword")}
                name="currentPassword"
                rules={[
                  {
                    required: true,
                    message: tUI("profile:profile.pleaseEnterYourCurrentPassword"),
                  },
                ]}
              >
                <Input.Password />
              </Form.Item>

              <Form.Item
                label={tUI("profile:profile.newPassword")}
                name="newPassword"
                rules={[
                  {
                    required: true,
                    message: tUI("profile:profile.pleaseEnterYourNewPassword"),
                  },
                  {
                    min: 8,
                    message: tUI("profile:profile.passwordMustContainAtLeast8Characters"),
                  },
                  {
                    validator(_, value) {
                      if (
                        value &&
                        new TextEncoder().encode(value).length > 72
                      ) {
                        return Promise.reject(
                          new Error(
                            uiI18n.t("profile:profile.passwordMustNotExceed72Utf8Bytes"),
                          ),
                        );
                      }

                      return Promise.resolve();
                    },
                  },
                ]}
              >
                <Input.Password />
              </Form.Item>

              <Form.Item
                label={tUI("profile:profile.confirmNewPassword")}
                name="confirmPassword"
                dependencies={["newPassword"]}
                rules={[
                  {
                    required: true,
                    message: tUI("auth:validation.confirmPasswordRequired"),
                  },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (value === getFieldValue("newPassword")) {
                        return Promise.resolve();
                      }

                      return Promise.reject(
                        new Error(uiI18n.t("auth:validation.confirmPasswordMismatch")),
                      );
                    },
                  }),
                ]}
              >
                <Input.Password />
              </Form.Item>

              <div className="profile-form-actions">
                <Button
                  disabled={changingPassword}
                  onClick={() => {
                    passwordForm.resetFields();
                    setShowPasswordForm(false);
                  }}
                >
                  {tUI("common:cancel")}
                </Button>

                <Button
                  type="primary"
                  htmlType="submit"
                  loading={changingPassword}
                >
                  {tUI("profile:profile.savePassword")}
                </Button>
              </div>
            </Form>
          )}
        </Card>

        {/* 5. ĐĂNG XUẤT */}
        <div className="profile-bottom">
          <Button
            danger
            icon={<LogOut size={16} />}
            loading={loggingOut}
            onClick={handleLogout}
          >
            {tUI("common:logout")}
          </Button>
        </div>
      </div>
    </ConfigProvider>
  );
};

export default Profile;
