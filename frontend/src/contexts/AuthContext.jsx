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
  const [authError, setAuthError] = useState("");

  const authVersion = useRef(0);
  // Lưu Role của lần render trước
  const previousRoleRef = useRef(null);
  const navigate = useNavigate();
  const [authNotice, setAuthNotice] = useState(null);
  // Backend có thể trả id hoặc _id
  const userId = user?._id ?? user?.id;
  const currentRole = user?.role;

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
          title: "Tài khoản của bạn đã bị khóa",
          description: "Bạn đã được chuyển về trang chủ với tư cách khách.",
        });
      } else {
        setAuthNotice({
          type: "warning",
          title: "Phiên đăng nhập đã kết thúc",
          description: "Bạn vẫn có thể xem nội dung công khai.",
        });
      }

      // Chuyển về trang /user thay vì /login
      navigate("/user", { replace: true });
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

  // ==============================
  // 3. KIỂM TRA PHIÊN BAN ĐẦU
  // ==============================
  useEffect(() => {
    let active = true;
    const version = authVersion.current;

    const checkAuth = async () => {
      try {
        // getMe tự Refresh Token nếu cần
        const data = await getMe();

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
          // Không còn phiên hợp lệ
          sessionStorage.removeItem("token");
          setUser(null);
        } else {
          setAuthError(error.message || "Không thể xác thực");
        }
      } finally {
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
    await logoutUser();

    authVersion.current += 1;

    sessionStorage.removeItem("token");
    setUser(null);
    setAuthError("");
    showAuthSuccess("Đăng xuất thành công!");
  };

  // ==============================
  // 6. NHẬN SỰ KIỆN TỪ AXIOS
  // ==============================
  useEffect(() => {
    const handleAccountInactive = () => {
      forceSignOut("locked");
    };

    window.addEventListener(
      "craftroots:account-inactive",
      handleAccountInactive,
    );

    return () => {
      window.removeEventListener(
        "craftroots:account-inactive",
        handleAccountInactive,
      );
    };
  }, [forceSignOut]);

  // ==============================
  // 7. KIỂM TRA VÀ ĐỒNG BỘ TÀI KHOẢN
  // ==============================
  useEffect(() => {
    // Chưa đăng nhập => không kiểm tra
    if (!userId) return;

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
          forceSignOut("session");
        }
      } finally {
        inFlight = false;
      }
    };

    // Kiểm tra mỗi 15 giây
    const intervalId = window.setInterval(checkAccountStatus, 15000);

    // Kiểm tra khi người dùng quay lại tab
    window.addEventListener("focus", checkAccountStatus);

    return () => {
      active = false;

      window.clearInterval(intervalId);

      window.removeEventListener("focus", checkAccountStatus);
    };
  }, [userId, forceSignOut]);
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
        title: "Bạn đã được cấp quyền nghệ nhân",
        description:
          "Tài khoản của bạn hiện có thể sử dụng các chức năng dành cho nghệ nhân.",
      });
    }

    // 6. ARTISAN bị thu hồi quyền
    else if (previous.role === "ARTISAN" && currentRole === "USER") {
      setAuthNotice({
        type: "warning",
        title: "Quyền nghệ nhân đã bị thu hồi",
        description:
          "Bạn hiện sử dụng CraftRoots với vai trò người dùng thông thường.",
      });
    }
  }, [userId, currentRole]);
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
          type={authNotice.type}
          title={authNotice.title}
          description={authNotice.description}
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
