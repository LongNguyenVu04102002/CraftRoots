// THEME CONTEXT — Quản lý giao diện sáng/tối, độc lập với AuthContext.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ConfigProvider, theme as antdTheme } from "antd";

const ThemeContext = createContext(null);
const STORAGE_KEY = "craftroots_theme";

// Ant Design cần giá trị màu thực tế để tính các token dẫn xuất.
// Đọc từ CSS Variables, không tạo bảng màu JavaScript thứ hai.
function getAntTheme(mode) {
  const css = getComputedStyle(document.documentElement);
  const color = (key) => css.getPropertyValue(key).trim();
  return {
    algorithm: mode === "dark" ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: color("--action"),
      colorLink: color("--primary"),
      colorLinkHover: color("--primary-dark"),
      colorBgBase: color("--bg-warm"),
      colorBgLayout: color("--bg-warm"),
      colorBgContainer: color("--card-bg"),
      colorBgElevated: color("--card-bg"),
      colorText: color("--text-dark"),
      colorTextSecondary: color("--text-muted"),
      colorTextPlaceholder: color("--text-muted"),
      colorBorder: color("--border"),
      colorBorderSecondary: color("--border"),
    },
  };
}

export function ThemeProvider({ children }) {
  // index.html đã khôi phục theme trước khi React mount.
  const [theme, setThemeState] = useState(() =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  );
  const timerRef = useRef(null);

  const applyTheme = useCallback((value, persist = true) => {
    const next = value === "dark" ? "dark" : "light";
    const root = document.documentElement;
    if (root.dataset.theme !== next) {
      clearTimeout(timerRef.current);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        root.dataset.themeChanging = "true";
        timerRef.current = window.setTimeout(() => {
          delete root.dataset.themeChanging;
        }, 220);
      }
      // Đồng bộ CSS trước khi Ant Design đọc bảng màu mới.
      root.dataset.theme = next;
    }
    setThemeState(next);
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, next); } catch { /* Vẫn đổi được theme. */ }
    }
  }, []);

  const toggleTheme = useCallback(() => {
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  }, [applyTheme]);

  // Đồng bộ giữa các tab cùng trình duyệt; không liên quan phiên đăng nhập.
  useEffect(() => {
    function onStorage(event) {
      if (event.key === STORAGE_KEY || event.key === null) {
        applyTheme(event.newValue, false);
      }
    }
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      clearTimeout(timerRef.current);
      delete document.documentElement.dataset.themeChanging;
    };
  }, [applyTheme]);

  const config = useMemo(() => getAntTheme(theme), [theme]);
  const value = useMemo(() => ({ theme, toggleTheme, setTheme: applyTheme }), [theme, toggleTheme, applyTheme]);

  return (
    <ThemeContext.Provider value={value}>
      <ConfigProvider theme={config}>{children}</ConfigProvider>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme phải nằm trong ThemeProvider");
  return context;
}
