import { useTranslation } from "react-i18next";
// THÀNH PHẦN LOADING
// Hiển thị trạng thái đang tải dữ liệu.
export default function Loading({ text, textKey }) {
  const { t } = useTranslation("common");
  return (
    <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted-7c5c46)' }}>
      <div className="spinner" />
      <p style={{ marginTop: '12px', fontWeight: 500 }}>{text ?? t(textKey ?? "loadingHeritage")}</p>
    </div>
  );
}
