// ĐĂNG KÝ NGHỆ NHÂN

import { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  Send,
  Clock,
  RefreshCw,
  CircleCheck,
  CircleX,
  Pencil,
  House,
  BadgeCheck,
  ShieldCheck,
  ShieldAlert,
  Mail,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ASSETS_IMAGES } from "../../assets/images";

import {
  getMyArtisanApplication,
  applyForArtisan,
} from "../../services/artisanApplicationService";
import { useAuth } from "../../contexts/AuthContext";
import { ARTISAN_APPLICATION_LABEL, getPortalNavigation } from "../../utils/portalNavigation";
import { IMMEDIATE_SCROLL_STATE } from "../../components/motion/NavigationScroll";
import "./ApplyArtisan.css";
import NotificationToast from "../../components/NotificationToast";
import ApplicationTimeline from "../../components/artisanApplication/ApplicationTimeline";

import ApplicationDetails from "../../components/artisanApplication/ApplicationDetails";
const ApplyArtisan = () => {
  //1. State quản lý dữ liệu form
  const [introduction, setIntroduction] = useState("");
  const [experienceYears, setExperienceYears] = useState("");
  const [evidenceUrls, setEvidenceUrls] = useState([""]);
  //(Phần thêm)
  //a.Thông tin tài khoản hiện tại
  const { user } = useAuth();
  const userId = user?._id ?? user?.id;
  // Xác định trang chủ theo vai trò
  const { homePath } = getPortalNavigation(user?.role);
  //b. State quản lý đơn đăng ký
  // State quản lý thông tin đăng ký và cấp quyền
  const [applicationInfo, setApplicationInfo] = useState(null);

  // Lấy từng nhóm thông tin từ State
  const application = applicationInfo?.artisanApplication ?? null;

  const artisanAccess = applicationInfo?.artisanAccess ?? null;

  const currentRole = applicationInfo?.role;
  const revokedAt = applicationInfo?.artisanRevokedAt;
  const revokedDate = revokedAt ? new Date(revokedAt) : null;
  const revokedDateLabel = revokedDate && !Number.isNaN(revokedDate.getTime())
    ? revokedDate.toLocaleDateString("vi-VN")
    : "Chưa ghi nhận";
  const isArtisanRevoked = applicationInfo?.isArtisanRevoked === true;

  //c. State quản lý quá trình gọi API
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  //d. State dùng để gọi lại API
  const [reloadKey, setReloadKey] = useState(0);
  //e. State quản lý quá trình gửi đơn
  const [submitting, setSubmitting] = useState(false);
  //f. State quản lý thông báo
  const [notice, setNotice] = useState(null);
  // Chỉ hiện lỗi nhập liệu sau lần bấm gửi đầu tiên
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  // Lỗi trả về từ API, hiển thị trong thẻ đăng ký
  const [submitError, setSubmitError] = useState("");
  // Quản lý chế độ chỉnh sửa đơn bị từ chối
  const [isEditingRejected, setIsEditingRejected] = useState(false);
  //Lấy thông tin đơn đăng ký khi mở trang
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const fetchApplication = async () => {
      try {
        setLoading(true);
        setError("");
        //Gọi API lấy thông tin đơn
        const data = await getMyArtisanApplication();
        if (!active) return;
        //Lưu data vào state
        // Kiểm tra cấu trúc API GET của bước 7.6
        if (
          !data?.artisanApplication ||
          !["USER", "ARTISAN"].includes(data.role)
        ) {
          throw new Error(
            "Dữ liệu hồ sơ không hợp lệ. Vui lòng kiểm tra API lấy thông tin đơn đăng ký.",
          );
        }
        setApplicationInfo(data);
        // Thoát chế độ chỉnh sửa nếu không còn đủ điều kiện
        if (
          data.role !== "USER" ||
          data.isArtisanRevoked ||
          !["REJECTED", "CHANGES_REQUESTED"].includes(data.artisanApplication?.status)
        ) {
          setIsEditingRejected(false);
        }
        // Không giữ lỗi gửi đơn cũ khi đã chuyển sang giao diện trạng thái
        if (
          data.role !== "USER" ||
          data.isArtisanRevoked ||
          !["NOT_REQUESTED", "REJECTED", "CHANGES_REQUESTED"].includes(
            data.artisanApplication.status,
          )
        ) {
          setSubmitError("");
        }
      } catch (error) {
        if (!active) return;

        setError(error.message || "Không thể lấy thông tin đơn đăng ký");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    fetchApplication();
    return () => {
      active = false;
    };
  }, [userId, user?.role, reloadKey]);

  useEffect(() => {
    if (application?.status !== "CHANGES_REQUESTED") return undefined;
    const timer = setInterval(() => setReloadKey((prev) => prev + 1), 60 * 1000);
    return () => clearInterval(timer);
  }, [application?.status]);
  // Tự động ẩn thông báo sau 5 giây
  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => {
      setNotice(null);
    }, 5000);

    return () => clearTimeout(timer);
  }, [notice]);
  //2. Thêm ô nhập ảnh chứng minh
  const handleAddEvidence = () => {
    if (evidenceUrls.length >= 5) return;
    setEvidenceUrls([...evidenceUrls, ""]);
  };
  //3. Cập nhật đường dẫn chứng minh
  const handleChangeEvidence = (index, value) => {
    const newUrls = [...evidenceUrls];
    newUrls[index] = value;
    setEvidenceUrls(newUrls);
  };
  //4. Xóa ô nhập chứng minh
  const handleRemoveEvidence = (index) => {
    const newUrls = evidenceUrls.filter((_, i) => i !== index);
    setEvidenceUrls(newUrls);
  };
  // Mở Form chỉnh sửa đơn bị từ chối
  const handleEditRejected = () => {
    // 1. Kiểm tra điều kiện
    if (!canEditRejected || submitting || loading) {
      return;
    }

    // 2. Điền lại thông tin hồ sơ cũ
    setIntroduction(application.introduction ?? "");

    setExperienceYears(String(application.experienceYears ?? ""));

    setEvidenceUrls(
      application.evidenceUrls?.length ? [...application.evidenceUrls] : [""],
    );

    // 3. Xóa lỗi validation cũ
    setHasAttemptedSubmit(false);
    setSubmitError("");

    // 4. Mở Form chỉnh sửa
    setIsEditingRejected(true);
  };
  // Hủy chỉnh sửa đơn đăng ký
  const handleCancelEdit = () => {
    if (submitting) return;

    setIsEditingRejected(false);
    setHasAttemptedSubmit(false);
    setSubmitError("");
  };
  // Kiểm tra tất cả trường, trả về object chứa lỗi theo từng trường
  const validateForm = () => {
    const errors = {};
    const trimmedIntroduction = introduction.trim();

    if (!trimmedIntroduction) {
      errors.introduction = "Vui lòng nhập giới thiệu bản thân";
    } else if (
      trimmedIntroduction.length < 20 ||
      trimmedIntroduction.length > 1000
    ) {
      errors.introduction = "Phần giới thiệu phải có từ 20 đến 1000 ký tự";
    }

    const years = Number(experienceYears);
    if (experienceYears.trim() === "") {
      errors.experienceYears = "Vui lòng nhập số năm kinh nghiệm";
    } else if (!Number.isInteger(years) || years < 0 || years > 80) {
      errors.experienceYears =
        "Số năm kinh nghiệm phải là số nguyên từ 0 đến 80";
    }

    const urls = evidenceUrls.map((url) => url.trim()).filter(Boolean);
    if (urls.length > 5) {
      errors.evidenceUrls = "Chỉ được cung cấp tối đa 5 đường dẫn minh chứng";
    }

    // Giữ index gốc để hiện lỗi đúng dưới ô nhập bị sai
    evidenceUrls.forEach((value, index) => {
      const url = value.trim();
      const key = `evidenceUrl${index}`;
      if (!url) return; // Minh chứng không bắt buộc

      if (url.length > 500) {
        errors[key] = "Đường dẫn minh chứng không được vượt quá 500 ký tự";
        return;
      }

      try {
        const parsedUrl = new URL(url);
        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          errors[key] = "Đường dẫn minh chứng phải sử dụng HTTP hoặc HTTPS";
        }
      } catch {
        errors[key] = "Đường dẫn minh chứng không đúng định dạng URL";
      }
    });

    return errors;
  };

  // Tính lại lỗi từ dữ liệu hiện tại mỗi lần render sau khi đã bấm gửi.
  // Khi sửa đúng hoặc xóa một ô minh chứng, lỗi tự cập nhật theo index mới.
  const formErrors = hasAttemptedSubmit ? validateForm() : {};

  // Xử lý submit
  const handleSubmit = async (e) => {
    //1. Ngăn trình duyệt tải lại trang
    e.preventDefault();
    //2. Kiểm tra điều kiện gửi đơn
    if (submitting || loading || error || !showApplicationForm) {
      return;
    }
    //3. Hiện lỗi ngay dưới từng trường, không sử dụng Toast
    setHasAttemptedSubmit(true);
    setSubmitError("");
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      return;
    }

    //Chuẩn bị data gửi backend
    const values = {
      introduction: introduction.trim(),
      experienceYears: Number(experienceYears),
      evidenceUrls: evidenceUrls
        .map((url) => url.trim())
        .filter((url) => url !== ""),
    };
    try {
      //Bắt đầu gửi đơn
      setSubmitting(true);
      //Gọi API POST
      const data = await applyForArtisan(values);

      setApplicationInfo((prev) => ({
        ...prev,
        artisanApplication: data,
      }));
      setHasAttemptedSubmit(false);
      // Thoát chế độ chỉnh sửa sau khi gửi thành công
      setIsEditingRejected(false);
      setNotice({
        type: "success",
      title: data.status === "SUPPLEMENTED" ? "Đã gửi thông tin bổ sung" : "Gửi đơn đăng ký thành công",
      description: "Thông tin của bạn đã được gửi đến quản trị viên để tiếp tục xét duyệt.",
      });
    } catch (error) {
      // ACCOUNT_INACTIVE đã được api.js và AuthContext xử lý tập trung
      if (error.response?.data?.code === "ACCOUNT_INACTIVE") return;

      // Backend hiện chỉ trả message, chưa trả tên trường lỗi.
      // Hiển thị lỗi chung trong thẻ đăng ký, không dùng Toast.
      setSubmitError(
        error.response?.data?.message ||
          error.message ||
          "Đã xảy ra lỗi. Vui lòng thử lại.",
      );

      const httpStatus = error.response?.status ?? error.status;

      if ([403, 409].includes(httpStatus)) {
        setReloadKey((prev) => prev + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  //5. Xác định trạng thái đơn đăng ký
  const status = application?.status;
  // Xác định kết quả xét duyệt
  const isApproved = status === "APPROVED";
  const isRejected = status === "REJECTED";

  //1. Nguồn cấp quyền trực tiếp
  const isDirectGrant = artisanAccess?.source === "ADMIN_DIRECT";

  //2. Nghệ nhân không đi qua quy trình duyệt đơn
  const showGrantedAccess =
    currentRole === "ARTISAN" && !isArtisanRevoked && (isDirectGrant || !isApproved);

  //3. Kiểm tra quyền chỉnh sửa đơn
  const isChangesRequested = status === "CHANGES_REQUESTED";
  const correctionOpen = isChangesRequested && application?.correctionDeadline &&
    new Date(application.correctionDeadline) > new Date();
  const canEditRejected =
    user?.role === "USER" && currentRole === "USER" && !isArtisanRevoked && (isRejected || correctionOpen);

  //4. Kiểm tra điều kiện hiển thị Form
  const showApplicationForm =
    user?.role === "USER" &&
    currentRole === "USER" &&
    !isArtisanRevoked &&
    (status === "NOT_REQUESTED" || (canEditRejected && isEditingRejected));
  //5. Tên trạng thái hiển thị trên giao diện
  const statusLabels = {
    NOT_REQUESTED: "Chưa đăng ký",
    PENDING: "Đang chờ xét duyệt",
    CHANGES_REQUESTED: "Yêu cầu bổ sung",
    SUPPLEMENTED: "Đã bổ sung, chờ xét duyệt",
    APPROVED: "Đã được phê duyệt",
    REJECTED: "Đơn đăng ký bị từ chối",
  };
  return (
    <div className="apply-artisan-page">
      {/* 1. Breadcrumb và tiêu đề trang */}
      <div className="container apply-artisan-header">
        {/* Breadcrumb */}
        <nav className="apply-artisan-breadcrumb" aria-label="Breadcrumb">
          <Link to={homePath}>
            <House size={16} />
            Trang chủ
          </Link>

          <span>/</span>

          <span aria-current="page">{ARTISAN_APPLICATION_LABEL}</span>
        </nav>

        {/* Tiêu đề trang */}
        <div className="apply-artisan-heading">
          {/* Icon */}
          <div className="apply-artisan-heading-icon">
            <BadgeCheck size={30} />
          </div>

          {/* Nội dung */}
          <div>
            <h1>{ARTISAN_APPLICATION_LABEL}</h1>

            <p>
              {isArtisanRevoked
                ? "Theo dõi trạng thái quyền nghệ nhân và liên hệ quản trị viên để được hỗ trợ."
                : "Đăng ký, theo dõi kết quả xét duyệt và quản lý thông tin cấp quyền nghệ nhân."}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Nội dung chính */}
      <div className="container apply-artisan-content">
        {/* CỘT TRÁI */}
        <div className="apply-artisan-info">
          <img
            src={ASSETS_IMAGES.defaultArtisan}
            alt="Nghệ nhân thủ công"
            className="apply-artisan-image"
          />

          <div className="apply-artisan-info-body">
            <h2>Cộng đồng nghệ nhân CraftRoots</h2>

            <p>
              Nơi kết nối, tôn vinh và lan tỏa những giá trị nghề thủ công
              truyền thống Việt Nam.
            </p>

            <hr />

            {isArtisanRevoked ? (
              <>
                <h3>Hỗ trợ quyền nghệ nhân</h3>
                <div className="apply-artisan-step">
                  <span>1</span>
                  <div><strong>Liên hệ quản trị viên</strong><p>Gửi phản hồi về tình trạng quyền nghệ nhân của bạn.</p></div>
                </div>
                <div className="apply-artisan-step">
                  <span>2</span>
                  <div><strong>Chờ quản trị viên xem xét</strong><p>Quyền chỉ được cấp lại khi quản trị viên quyết định.</p></div>
                </div>
              </>
            ) : (
              <>
                <h3>Quy trình xét duyệt</h3>

                <div className="apply-artisan-step">
                  <span>1</span>
                  <div>
                    <strong>Gửi đơn đăng ký</strong>
                    <p>Cung cấp thông tin và minh chứng về kinh nghiệm làm nghề.</p>
                  </div>
                </div>

                <div className="apply-artisan-step">
                  <span>2</span>
                  <div>
                    <strong>Quản trị viên xét duyệt</strong>
                    <p>
                      Quản trị viên kiểm tra và đánh giá thông tin hồ sơ của bạn.
                    </p>
                  </div>
                </div>

                <div className="apply-artisan-step">
                  <span>3</span>
                  <div>
                    <strong>Nhận kết quả</strong>
                    <p>Được cấp quyền nghệ nhân nếu hồ sơ được phê duyệt.</p>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* CỘT PHẢI */}
        <div className="apply-artisan-card">
          {/* TRƯỜNG HỢP 1: Đang tải dữ liệu */}
          {loading ? (
            <p>Đang tải thông tin đơn đăng ký...</p>
          ) : error ? (
            /* TRƯỜNG HỢP 2: Gọi API thất bại */
            <div>
              <h2>Không thể tải thông tin</h2>

              <p>{error}</p>

              <button
                type="button"
                className="apply-artisan-add"
                onClick={() => setReloadKey((prev) => prev + 1)}
              >
                Thử lại
              </button>
            </div>
          ) : isArtisanRevoked ? (
            /* Trạng thái quyền hiện tại được ưu tiên hơn kết quả xét duyệt cũ. */
            <div className="apply-artisan-status">
              <div className="apply-artisan-status-icon pending" aria-hidden="true">
                <ShieldAlert size={38} />
              </div>
              <h2 className="apply-artisan-status-title">Quyền nghệ nhân đã bị thu hồi</h2>
              <p className="apply-artisan-status-description">
                Bạn hiện sử dụng CraftRoots với vai trò người dùng thông thường.
                Bạn không thể gửi lại đơn đăng ký. Vui lòng liên hệ quản trị viên để được xem xét cấp lại quyền.
              </p>
              <div className="apply-artisan-summary">
                <div className="apply-artisan-summary-row"><span>Vai trò hiện tại</span><strong>USER</strong></div>
                <div className="apply-artisan-summary-row"><span>Quyền nghệ nhân</span><span className="apply-artisan-status-badge pending">Đã thu hồi</span></div>
                <div className="apply-artisan-summary-row"><span>Ngày thu hồi</span><strong>{revokedDateLabel}</strong></div>
                <div className="apply-artisan-summary-row"><span>Đăng ký lại</span><strong>Không khả dụng</strong></div>
              </div>
              {status && status !== "NOT_REQUESTED" && (
                <div className="apply-artisan-revoked-history">
                  <h3>Lịch sử hồ sơ đăng ký</h3>
                  <p>Kết quả xét duyệt trước đây không đồng nghĩa với quyền nghệ nhân hiện tại.</p>
                  <ApplicationTimeline status={status} />
                  <ApplicationDetails application={application} />
                  {application?.reviewNote && (
                    <div className="apply-artisan-review-note revoked">
                      <h3>Phản hồi xét duyệt trước đây</h3>
                      <p>{application.reviewNote}</p>
                    </div>
                  )}
                </div>
              )}
              <div className="apply-artisan-revoked-actions">
                <Link to="/contact" state={IMMEDIATE_SCROLL_STATE} className="apply-artisan-refresh"><Mail size={18} /> Liên hệ quản trị viên</Link>
                <button type="button" className="apply-artisan-add" onClick={() => setReloadKey((prev) => prev + 1)}>
                  <RefreshCw size={18} /> Kiểm tra trạng thái
                </button>
              </div>
            </div>
          ) : showApplicationForm ? (
            /* TRƯỜNG HỢP 3: Chưa đăng ký */
            <>
              <h2>Hồ sơ đăng ký nghệ nhân</h2>

              <p className="apply-artisan-description">
                Vui lòng cung cấp thông tin chính xác để quá trình xét duyệt
                được thuận lợi.
              </p>

              <form
                className="apply-artisan-form"
                onSubmit={handleSubmit}
                noValidate
              >
                {/* Giới thiệu bản thân */}
                <div className="apply-artisan-field">
                  <label htmlFor="introduction">
                    Giới thiệu bản thân <b>*</b>
                  </label>

                  <textarea
                    id="introduction"
                    aria-invalid={Boolean(formErrors.introduction)}
                    aria-describedby={
                      formErrors.introduction ? "introduction-error" : undefined
                    }
                    value={introduction}
                    onChange={(e) => setIntroduction(e.target.value)}
                    placeholder="Chia sẻ về bản thân, quá trình làm nghề và kinh nghiệm của bạn..."
                    minLength={20}
                    maxLength={1000}
                    rows={6}
                    required
                  />

                  {formErrors.introduction && (
                    <p
                      id="introduction-error"
                      className="apply-artisan-field-error"
                    >
                      {formErrors.introduction}
                    </p>
                  )}

                  <div className="apply-artisan-counter">
                    {introduction.length}/1000 ký tự
                  </div>
                </div>

                {/* Số năm kinh nghiệm */}
                <div className="apply-artisan-field">
                  <label htmlFor="experienceYears">
                    Số năm kinh nghiệm <b>*</b>
                  </label>

                  <input
                    id="experienceYears"
                    aria-invalid={Boolean(formErrors.experienceYears)}
                    aria-describedby={
                      formErrors.experienceYears
                        ? "experience-years-error"
                        : undefined
                    }
                    type="number"
                    min={0}
                    max={80}
                    step={1}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    placeholder="Ví dụ: 5"
                    required
                  />
                  {formErrors.experienceYears && (
                    <p
                      id="experience-years-error"
                      className="apply-artisan-field-error"
                    >
                      {formErrors.experienceYears}
                    </p>
                  )}
                </div>

                {/* Đường dẫn minh chứng */}
                <div className="apply-artisan-field">
                  <label>Đường dẫn minh chứng</label>

                  <p className="apply-artisan-hint">
                    Hình ảnh, video hoặc tư liệu liên quan đến quá trình làm
                    nghề của bạn.
                  </p>

                  {evidenceUrls.map((url, index) => (
                    <div className="apply-artisan-evidence-item" key={index}>
                      <div className="apply-artisan-evidence-row">
                        <input
                          type="url"
                          aria-label={`Minh chứng ${index + 1}`}
                          aria-invalid={Boolean(
                            formErrors[`evidenceUrl${index}`],
                          )}
                          aria-describedby={
                            formErrors[`evidenceUrl${index}`]
                              ? `evidence-error-${index}`
                              : undefined
                          }
                          placeholder="https://..."
                          maxLength={500}
                          value={url}
                          onChange={(e) =>
                            handleChangeEvidence(index, e.target.value)
                          }
                        />
                        <button
                          type="button"
                          className="apply-artisan-remove"
                          onClick={() => handleRemoveEvidence(index)}
                          aria-label="Xóa minh chứng"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                      {formErrors[`evidenceUrl${index}`] && (
                        <p
                          id={`evidence-error-${index}`}
                          className="apply-artisan-field-error"
                        >
                          {formErrors[`evidenceUrl${index}`]}
                        </p>
                      )}
                    </div>
                  ))}
                  {formErrors.evidenceUrls && (
                    <p className="apply-artisan-field-error">
                      {formErrors.evidenceUrls}
                    </p>
                  )}

                  {evidenceUrls.length < 5 && (
                    <button
                      type="button"
                      className="apply-artisan-add"
                      onClick={handleAddEvidence}
                    >
                      <Plus size={17} />
                      Thêm minh chứng
                    </button>
                  )}

                  <small className="apply-artisan-hint">
                    Tối đa 5 đường dẫn minh chứng.
                  </small>
                </div>

                {/* Nút gửi đơn */}
                <button
                  type="submit"
                  className="apply-artisan-submit"
                  disabled={submitting}
                >
                  <Send size={18} />
                  {submitting
                    ? "Đang gửi đơn..."
                    : isEditingRejected
                      ? isChangesRequested
                        ? "Gửi bổ sung để xét duyệt"
                        : "Gửi lại đơn đăng ký"
                      : "Gửi đơn đăng ký"}
                </button>
                {/* Nút hủy chỉ xuất hiện khi chỉnh sửa */}
                {isEditingRejected && (
                  <button
                    type="button"
                    className="apply-artisan-add"
                    onClick={handleCancelEdit}
                    disabled={submitting}
                  >
                    Hủy chỉnh sửa
                  </button>
                )}
              </form>
            </>
          ) : showGrantedAccess ? (
            /* TRƯỜNG HỢP 4: Được cấp quyền nghệ nhân */
            <div className="apply-artisan-status">
              <div className="apply-artisan-status-icon approved">
                <ShieldCheck size={38} />
              </div>

              <h2 className="apply-artisan-status-title">
                Bạn đã được cấp quyền nghệ nhân
              </h2>

              <p className="apply-artisan-status-description">
                {isDirectGrant
                  ? "Tài khoản của bạn đã được quản trị viên CraftRoots cấp quyền trực tiếp."
                  : "Tài khoản của bạn hiện có quyền sử dụng các chức năng dành cho nghệ nhân."}
              </p>

              <div className="apply-artisan-summary">
                <div className="apply-artisan-summary-row">
                  <span>Vai trò hiện tại</span>
                  <span className="apply-artisan-status-badge approved">
                    ARTISAN
                  </span>
                </div>

                <div className="apply-artisan-summary-row">
                  <span>Hình thức cấp quyền</span>
                  <strong>
                    {isDirectGrant ? "ADMIN cấp trực tiếp" : "Chưa ghi nhận"}
                  </strong>
                </div>

                <div className="apply-artisan-summary-row">
                  <span>Ngày cấp quyền</span>
                  <strong>
                    {artisanAccess?.grantedAt
                      ? new Date(artisanAccess.grantedAt).toLocaleDateString(
                          "vi-VN",
                        )
                      : "Chưa cập nhật"}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                className="apply-artisan-refresh"
                onClick={() => setReloadKey((prev) => prev + 1)}
              >
                <RefreshCw size={18} />
                Kiểm tra trạng thái
              </button>
            </div>
          ) : ["PENDING", "SUPPLEMENTED"].includes(status) ? (
            /* TRƯỜNG HỢP 5: Đang chờ xét duyệt */
            <div className="apply-artisan-status">
              {/* Icon trạng thái */}
              <div className="apply-artisan-status-icon pending">
                <Clock size={38} />
              </div>

              {/* Tiêu đề và mô tả */}
              <h2 className="apply-artisan-status-title">
                {status === "SUPPLEMENTED" ? "Đã bổ sung, đang chờ xét duyệt" : "Đơn đăng ký đang được xét duyệt"}
              </h2>

              <p className="apply-artisan-status-description">
                Hồ sơ của bạn đã được gửi đến quản trị viên. Vui lòng theo dõi
                kết quả xét duyệt tại đây.
              </p>

              {/* Thông tin đơn đăng ký */}
              {/* Tiến trình xét duyệt */}
              <ApplicationTimeline status={status} />

              {/* Thông tin hồ sơ đã gửi */}
              <ApplicationDetails application={application} />

              {/* Kiểm tra trạng thái */}
              <button
                type="button"
                className="apply-artisan-refresh"
                onClick={() => setReloadKey((prev) => prev + 1)}
              >
                <RefreshCw size={18} />
                Kiểm tra trạng thái
              </button>
            </div>
          ) : isApproved || isRejected || isChangesRequested ? (
            /* TRƯỜNG HỢP 6: Kết quả xét duyệt */
            <div className="apply-artisan-status">
              {/* 1. Icon trạng thái */}
              <div
                className={`apply-artisan-status-icon ${
                  isChangesRequested
                    ? "pending"
                    : isApproved
                      ? "approved"
                      : "rejected"
                }`}
              >
                {isApproved ? (
                  <CircleCheck size={38} />
                ) : isChangesRequested ? (
                  <Clock size={38} />
                ) : (
                  <CircleX size={38} />
                )}
              </div>

              {/* 2. Tiêu đề */}
              <h2 className="apply-artisan-status-title">
                {isApproved
                  ? "Đơn đăng ký đã được phê duyệt"
                  : isChangesRequested
                    ? "Đơn đăng ký cần bổ sung thông tin"
                    : "Đơn đăng ký chưa được chấp thuận"}
              </h2>

              {/* 3. Mô tả */}
              <p className="apply-artisan-status-description">
                {isApproved
                  ? "Chúc mừng! Hồ sơ đăng ký nghệ nhân của bạn đã được quản trị viên chấp thuận."
                  : isChangesRequested
                    ? "Admin yêu cầu bổ sung thông tin. Bạn có 2 ngày kể từ lúc nhận yêu cầu để gửi lại đơn."
                    : "Bạn có thể bổ sung thông tin theo phản hồi của quản trị viên và gửi lại đơn."}
              </p>

              {isChangesRequested && application?.correctionDeadline && (
                <p className="apply-artisan-status-description">
                  Hạn bổ sung: <strong>{new Date(application.correctionDeadline).toLocaleString("vi-VN")}</strong>
                </p>
              )}

              {(isApproved || isRejected || isChangesRequested) && (
                <>
                  {/* 4. Tiến trình xét duyệt */}
                  <ApplicationTimeline status={status} />
                  {/* 4.1. Thông tin hồ sơ đã gửi */}
                  <ApplicationDetails application={application} />
                </>
              )}
              {/* 5. Phản hồi của quản trị viên */}
              {(application?.reviewNote || isRejected || isChangesRequested) && (
                <div
                  className={`apply-artisan-review-note ${
                    isApproved ? "approved" : "rejected"
                  }`}
                >
                  <h3>
                    {isApproved ? "Phản hồi của quản trị viên" : isChangesRequested ? "Nội dung cần bổ sung" : "Lý do từ chối"}
                  </h3>

                  <p>{application?.reviewNote || "Không có ghi chú"}</p>
                </div>
              )}

              {/* 6. Nút thao tác */}
              {canEditRejected ? (
                <button
                  type="button"
                  className="apply-artisan-refresh"
                  onClick={handleEditRejected}
                >
                  <Pencil size={18} />
                  {isChangesRequested ? "Bổ sung và gửi lại" : "Chỉnh sửa và gửi lại"}
                </button>
              ) : (
                <button
                  type="button"
                  className="apply-artisan-refresh"
                  onClick={() => setReloadKey((prev) => prev + 1)}
                >
                  <RefreshCw size={18} />
                  Kiểm tra trạng thái
                </button>
              )}
            </div>
          ) : (
            /* TRƯỜNG HỢP 7: Trạng thái khác */
            <div>
              <h2>
                {statusLabels[status] || "Không xác định được trạng thái đơn"}
              </h2>

              <button
                type="button"
                className="apply-artisan-add"
                onClick={() => setReloadKey((prev) => prev + 1)}
              >
                Kiểm tra trạng thái
              </button>
            </div>
          )}
          {submitError && (
            <p className="apply-artisan-submit-error" role="alert">
              {submitError}
            </p>
          )}
        </div>
      </div>
      {/* Thông báo gửi đơn đăng ký thành công */}
      {notice && (
        <NotificationToast
          noticeKey={notice}
          durationMs={5000}
          type={notice.type}
          title={notice.title}
          description={notice.description}
          onClose={() => setNotice(null)}
        />
      )}
    </div>
  );
};

export default ApplyArtisan;
