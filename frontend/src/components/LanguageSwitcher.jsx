import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";

import "./LanguageSwitcher.css";

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation("common");

  //I. Xác định ngôn ngữ hiện tại
  const isVietnamese = i18n.resolvedLanguage !== "en";

  //II. Xác định ngôn ngữ tiếp theo
  const nextLanguage = isVietnamese ? "en" : "vi";
  //III. Chuyển đổi ngôn ngữ
  const toggleLanguage = () => {
    i18n.changeLanguage(nextLanguage);
  };

  const label = t(isVietnamese ? "language.toEn" : "language.toVi");

  return (
    <button
      type="button"
      className="cr-language-switcher"
      onClick={toggleLanguage}
      title={label}
      aria-label={label}
    >
      <Globe size={18} strokeWidth={1.8} aria-hidden="true" />
      <span>{isVietnamese ? "VI" : "EN"}</span>
    </button>
  );
}
