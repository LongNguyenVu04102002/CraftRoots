import { useTranslation } from "react-i18next";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";

// Một component dùng chung cho Navbar, Admin và các trang xác thực.
export default function ThemeToggle({ showLabel = false }) {
  const { t } = useTranslation("common");
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  const Icon = dark ? Sun : Moon;
  const title = t(dark ? "theme.toLight" : "theme.toDark");

  return (
    <button
      type="button"
      className={`cr-theme-toggle${showLabel ? " cr-theme-toggle-labeled" : ""}`}
      aria-label={t("theme.darkMode")}
      aria-pressed={dark}
      title={title}
      onClick={toggleTheme}
    >
      <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
      {showLabel && <span>{t("theme.darkMode")}</span>}
      {showLabel && <small>{t(dark ? "theme.on" : "theme.off")}</small>}
    </button>
  );
}
