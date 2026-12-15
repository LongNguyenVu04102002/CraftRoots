//Giúp hiển thị HTML được tạo ra từ RichTextEditor
import { useMemo } from "react";
import { cleanRichHtml } from "./richText";
import "./RichText.css";

export default function RichTextContent({ value = "", className = "", style }) {
  const html = useMemo(() => cleanRichHtml(value), [value]);
  return (
    <div
      className={`richtext-content ${className}`}
      style={style}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
