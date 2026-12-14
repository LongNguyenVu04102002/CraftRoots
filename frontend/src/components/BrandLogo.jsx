import { useTranslation } from "react-i18next";
// LOGO THƯƠNG HIỆU DÙNG CHUNG
// Navbar đổi logo theo theme; Sidebar và Footer luôn có nền tối.
import { ASSETS_IMAGES } from "../assets/images";
import { useTheme } from "../contexts/ThemeContext";
import "./BrandLogo.css";

export default function BrandLogo({ variant = "auto" }) {
  const { t } = useTranslation("common");
  const { theme } = useTheme();

  const src =
    variant === "footer"
      ? ASSETS_IMAGES.logoFooter
      : variant === "dark" || (variant === "auto" && theme === "dark")
        ? ASSETS_IMAGES.logoHeaderDark
        : ASSETS_IMAGES.logoHeaderLight;

  return (
    <img
      src={src}
      alt={t("brandAlt")}
      className={`brand-logo brand-logo--${variant}`}
      width={1500}
      height={509}
    />
  );
}
