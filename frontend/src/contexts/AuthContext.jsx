import i18n from "../i18n/index";
import { apiErrorInfo, useApiErrorState } from "../i18n/apiErrors";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";

import { useNavigate } from "react-router-dom";
import { getMe } from "../services/userService";
import { logoutUser } from "../services/authService";
import NotificationToast from "../components/NotificationToast";
// Tạo Context
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  // ==============================
  // 1. STATE & REF
  // ==============================
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authError, setAuthError] = useApiErrorState("");

  const authVersion = useRef(0);
  // Lưu Role của lần render trước
  // Kênh đồng bộ phiên giữa các tab
  const authChannelRef = useRef(null);
  const previousRoleRef = useRef(null);
  const navigate = useNavigate();
  const [authNotice, setAuthNotice] = useState(null);
  // Backend có thể trả id hoặc _id
  const userId = user?._id ?? user?.id;
  const currentRole = user?.role;

  const initialAuthRequestRef = useRef(null);
  // ==============================
  // 2. BUỘC ĐĂNG XUẤT
  // ==============================
  // Khai báo TRƯỚC các useEffect sử dụng nó
  // Buộc kết thúc phiên khi tài khoản bị khóa hoặc phiên hết hạn
  const forceSignOut = useCallback(
    (reason = "locked") => {
      // Vô hiệu hóa kết quả checkAuth cũ
      authVersion.current += 1;

      // Xóa Access Token
      sessionStorage.removeItem("token");

      // Xóa trạng thái đăng nhập
      setUser(null);
      setAuthError("");
      setCheckingAuth(false);

      // Chuẩn bị thông báo
      if (reason === "locked") {
        setAuthNotice({
          type: "warning",
          titleKey: "errors:AUTH_LOCKED_TITLE",
          descriptionKey: "errors:AUTH_LOCKED_DESCRIPTION",
        });
      } else {
        setAuthNotice({
          type: "warning",
          titleKey: "errors:SESSION_REVOKED",
          descriptionKey: "errors:AUTH_SESSION_DESCRIPTION",
        });
      }

      // Trở về trang chủ công khai khi phiên hết hiệu lực
      navigate("/", { replace: true, state: { pageTop: "instant" } });
    },
    [navigate],
  );
  // Tự động ẩn thông báo sau 5 giây
  useEffect(() => {
    if (!authNotice) return;

    const timer = setTimeout(() => {
      setAuthNotice(null);
    }, 5000);

    return () => clearTimeout(timer);
  }, [authNotice]);
  // Đồng bộ phiên đăng nhập giữa các tab
  useEffect(() => {
    // Kiểm tra trình duyệt có hỗ trợ không
    if (typeof BroadcastChannel === "undefined") return;

    // Tạo kênh giao tiếp chung
    const channel = new BroadcastChannel("craftroots-auth");

    authChannelRef.current = channel;

    // Lắng nghe tín hiệu từ tab khác
    channel.onmessage = (event) => {
      if (event.data?.type !== "AUTH_CHANGED") return;

      // Xóa Access Token của phiên cũ
      sessionStorage.removeItem("token");

      // Khởi động lại quá trình xác thực
      window.location.reload();
    };

    // Dọn dẹp khi AuthProvider unmount
    return () => {
      channel.close();
      authChannelRef.current = null;
    };
  }, []);
  // ==============================
  // 3. KIỂM TRA PHIÊN BAN ĐẦU
  // ==============================
  useEffect(() => {
    let active = true;
    const version = authVersion.current;
    // Kiểm tra tab có Access Token từ trước hay không
    const hadToken = !!sessionStorage.getItem("token");
    const checkAuth = async () => {
      // Tạo request nếu chưa có request cho phiên này
      if (initialAuthRequestRef.current?.version !== version) {
        initialAuthRequestRef.current = {
          version,
          promise: getMe(),
        };
      }
      // Dùng chung request đang chạy
      const request = initialAuthRequestRef.current;
      try {
        // getMe tự Refresh Token nếu cần
        const data = await request.promise;

        if (active && version === authVersion.current) {
          setUser(data);
          setAuthError("");
        }
      } catch (error) {
        if (!active || version !== authVersion.current) {
          return;
        }

        const status = error.status ?? error.response?.status;

        const code = error.code ?? error.response?.data?.code;

        if (code === "ACCOUNT_INACTIVE") {
          forceSignOut("locked");
        } else if (status === 401) {
          if (hadToken) {
            // Đã có Token nhưng phiên không còn hợp lệ
            forceSignOut("session");
          } else {
            // Không tìm thấy phiên đăng nhập hợp lệ
            sessionStorage.removeItem("token");
            setUser(null);
            setAuthError("");
          }
        } else {
          setAuthError(apiErrorInfo(error));
        }
      } finally {
        // Dọn dẹp request sau khi hoàn thành
        if (initialAuthRequestRef.current === request) {
          initialAuthRequestRef.current = null;
        }
        if (active && version === authVersion.current) {
          setCheckingAuth(false);
        }
      }
    };

    checkAuth();

    return () => {
      active = false;
    };
  }, [forceSignOut]);

  // ==============================
  // 4. ĐĂNG NHẬP
  // ==============================
  const signIn = (newUser) => {
    authVersion.current += 1;

    setUser(newUser);
    setAuthError("");
    setCheckingAuth(false);
    // Thông báo các tab khác khi đăng nhập thành công
    if (newUser) {
      authChannelRef.current?.postMessage({
        type: "AUTH_CHANGED",
      });
    }
  };
  // Hiển thị thông báo thành công cho Authentication
  const showAuthSuccess = (title, description = "") => {
    setAuthNotice({
      type: "success",
      title,
      description,
    });
  };
  // ==============================
  // 5. ĐĂNG XUẤT THÔNG THƯỜNG
  // ==============================
  const logout = async () => {
    const token = sessionStorage.getItem("token");
    const version = authVersion.current;

    try {
      await logoutUser(token);
    } catch (error) {
      // Chỉ xử lý nếu trạng thái đăng nhập chưa thay đổi
      if (version === authVersion.current) {
        if (
          error.code === "SESSION_MISMATCH" ||
          error.code === "SESSION_INVALIDATED"
        ) {
          forceSignOut("session");
        }
      }

      throw error;
    }

    // Bỏ qua kết quả logout cũ nếu vừa chuyển phiên
    if (version !== authVersion.current) {
      throw Object.assign(new Error("Phiên đăng nhập đã thay đổi"), { code: "AUTH_CHANGED", status: 409 });
    }

    authVersion.current += 1;

    sessionStorage.removeItem("token");
    setUser(null);
    setAuthError("");
    setCheckingAuth(false);

    // Thông báo các tab khác đã thay đổi phiên
    authChannelRef.current?.postMessage({
      type: "AUTH_CHANGED",
    });

    setAuthNotice({ type: "success", titleKey: "errors:AUTH_LOGOUT_SUCCESS" });
  };

  // ==============================
  // 6. NHẬN SỰ KIỆN TỪ AXIOS
  // ==============================
  useEffect(() => {
    const handleAccountInactive = () => {
      forceSignOut("locked");
    };

    const handleSessionInvalidated = () => {
      forceSignOut("session");
    };

    window.addEventListener(
      "craftroots:account-inactive",
      handleAccountInactive,
    );

    window.addEventListener(
      "craftroots:session-invalidated",
      handleSessionInvalidated,
    );

    return () => {
      window.removeEventListener(
        "craftroots:account-inactive",
        handleAccountInactive,
      );

      window.removeEventListener(
        "craftroots:session-invalidated",
        handleSessionInvalidated,
      );
    };
  }, [forceSignOut]);

  // ==============================
  // 7. KIỂM TRA VÀ ĐỒNG BỘ TÀI KHOẢN
  // ==============================
  useEffect(() => {
    // Chưa đăng nhập => không kiểm tra
    if (checkingAuth) return;

    let active = true;

    // Ngăn nhiều request kiểm tra chạy cùng lúc
    let inFlight = false;

    const checkAccountStatus = async () => {
      if (!active || inFlight) return;

      inFlight = true;

      // Ghi nhận phiên đăng nhập hiện tại
      const version = authVersion.current;

      try {
        // 1. Lấy thông tin mới nhất từ Backend
        const data = await getMe();

        // 2. Bỏ qua kết quả nếu phiên đã thay đổi
        if (!active || version !== authVersion.current) {
          return;
        }
        // Khôi phục phiên cho tab đang là khách
        if (!userId) {
          setUser(data);
          setAuthError("");
          return;
        }

        // 3. Kiểm tra dữ liệu tài khoản trả về
        const responseUserId = data?._id ?? data?.id;

        if (
          responseUserId !== userId ||
          !["USER", "ARTISAN", "ADMIN"].includes(data?.role)
        ) {
          return;
        }

        // 4. Đồng bộ Role vào AuthContext
        setUser((prev) => {
          // Đã đăng xuất
          if (!prev) return prev;

          // Đã chuyển sang tài khoản khác
          if ((prev._id ?? prev.id) !== userId) {
            return prev;
          }

          // Role không thay đổi
          if (prev.role === data.role) {
            return prev;
          }

          // Cập nhật Role mới, giữ nguyên thông tin khác
          return {
            ...prev,
            role: data.role,
          };
        });
      } catch (error) {
        if (!active || version !== authVersion.current) {
          return;
        }

        const status = error.status ?? error.response?.status;

        const code = error.code ?? error.response?.data?.code;

        // Tài khoản bị ADMIN khóa
        if (code === "ACCOUNT_INACTIVE") {
          forceSignOut("locked");
        }
        // Phiên hết hiệu lực
        else if (status === 401) {
          if (userId) {
            forceSignOut("session");
          } else {
            setAuthError("");
          }
        }
      } finally {
        inFlight = false;
      }
    };

    // Kiểm tra mỗi 15 giây
    const intervalId = userId
      ? window.setInterval(checkAccountStatus, 15000)
      : null;

    // Kiểm tra khi người dùng quay lại tab
    window.addEventListener("focus", checkAccountStatus);

    return () => {
      active = false;

      window.clearInterval(intervalId);

      window.removeEventListener("focus", checkAccountStatus);
    };
  }, [checkingAuth, userId, forceSignOut]);
  // Theo dõi sự thay đổi Role
  useEffect(() => {
    // 1. Lấy thông tin Role trước đó
    const previous = previousRoleRef.current;

    // 2. Lưu thông tin Role hiện tại
    previousRoleRef.current = userId
      ? {
          userId,
          role: currentRole,
          version: authVersion.current,
        }
      : null;

    // 3. Bỏ qua lần đăng nhập đầu tiên,
    // đăng xuất hoặc chuyển tài khoản
    if (
      !previous ||
      !userId ||
      previous.userId !== userId ||
      previous.version !== authVersion.current
    ) {
      return;
    }

    // 4. Role không thay đổi
    if (previous.role === currentRole) {
      return;
    }

    // 5. USER được cấp quyền ARTISAN
    if (previous.role === "USER" && currentRole === "ARTISAN") {
      setAuthNotice({
        type: "success",
        titleKey: "errors:AUTH_ARTISAN_GRANTED_TITLE",
        descriptionKey: "errors:AUTH_ARTISAN_GRANTED_DESCRIPTION",
      });
    }

    // 6. ARTISAN bị thu hồi quyền
    else if (previous.role === "ARTISAN" && currentRole === "USER") {
      setAuthNotice({
        type: "warning",
        titleKey: "errors:AUTH_ARTISAN_REVOKED_TITLE",
        descriptionKey: "errors:AUTH_ARTISAN_REVOKED_DESCRIPTION",
      });
    }
  }, [userId, checkingAuth, currentRole]);
  // ==============================
  // 8. CUNG CẤP CONTEXT
  // ==============================
  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        checkingAuth,
        authError,
        signIn,
        logout,
        showAuthSuccess,
      }}
    >
      {children}
      {/* Thông báo khi phiên bị kết thúc */}
      {authNotice && (
        <NotificationToast
          noticeKey={authNotice}
          durationMs={5000}
          type={authNotice.type}
          title={authNotice.titleKey ? i18n.t(authNotice.titleKey) : authNotice.title}
          description={authNotice.descriptionKey ? i18n.t(authNotice.descriptionKey) : authNotice.description}
          onClose={() => setAuthNotice(null)}
        />
      )}
    </AuthContext.Provider>
  );
};

// ==============================
// 9. CUSTOM HOOK useAuth
// ==============================
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth phải được sử dụng trong AuthProvider");
  }

  return context;
};
