import { Moon, Sun } from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";

// Một component dùng chung cho Navbar, Admin và các trang xác thực.
export default function ThemeToggle({ showLabel = false }) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  const Icon = dark ? Sun : Moon;
  const title = dark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối";

  return (
    <button
      type="button"
      className={`cr-theme-toggle${showLabel ? " cr-theme-toggle-labeled" : ""}`}
      aria-label="Chế độ tối"
      aria-pressed={dark}
      title={title}
      onClick={toggleTheme}
    >
      <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
      {showLabel && <span>Chế độ tối</span>}
      {showLabel && <small>{dark ? "Bật" : "Tắt"}</small>}
    </button>
  );
}
