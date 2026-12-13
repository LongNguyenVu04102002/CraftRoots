// LOGO THƯƠNG HIỆU DÙNG CHUNG
// Navbar đổi logo theo theme; Sidebar và Footer luôn có nền tối.
import { ASSETS_IMAGES } from "../assets/images";
import { useTheme } from "../contexts/ThemeContext";
import "./BrandLogo.css";

export default function BrandLogo({ variant = "auto" }) {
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
      alt="CraftRoots - Tinh hoa đất trời Việt"
      className={`brand-logo brand-logo--${variant}`}
      width={1500}
      height={509}
    />
  );
}
