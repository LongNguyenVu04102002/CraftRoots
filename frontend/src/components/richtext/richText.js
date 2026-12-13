import DOMPurify from "dompurify";

export const MAX_RICH_TEXT = 20000;
const tags = ["p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "strike", "del", "ul", "ol", "li", "a", "blockquote", "hr", "pre", "code"];
const hasMarkup = value => /<\/?[a-z][^>]*>/i.test(value);
const escape = value => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function cleanRichHtml(value = "") {
  const text = String(value ?? "");
  if (!hasMarkup(text)) return text.trim() ? `<p>${escape(text).replace(/\r\n?|\n/g, "<br>")}</p>` : "";
  const fragment = DOMPurify.sanitize(text, {
    ALLOWED_TAGS: tags,
    ALLOWED_ATTR: ["href", "style", "start"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  });
  for (const el of fragment.querySelectorAll("*")) {
    if (el.hasAttribute("style")) {
      const align = el.style.textAlign;
      el.removeAttribute("style");
      if (["P","H2","H3","H4"].includes(el.tagName) && ["left","center","right","justify"].includes(align)) {
        el.style.textAlign = align;
      }
    }
    if (el.hasAttribute("href") && (el.tagName !== "A" || !/^https?:\/\//i.test(el.getAttribute("href")))) el.removeAttribute("href");
    if (el.hasAttribute("start") && (el.tagName !== "OL" || !/^\d{1,6}$/.test(el.getAttribute("start")))) el.removeAttribute("start");
  }
  const box = document.createElement("div");
  box.append(fragment);
  return box.innerHTML;
}

export function plainRichText(value = "") {
  const text = String(value ?? "");
  if (!hasMarkup(text)) return text.trim();
  const box = document.createElement("div");
  box.innerHTML = cleanRichHtml(text);
  for (const el of box.querySelectorAll("br,p,h2,h3,h4,li,blockquote,pre,hr")) el.after(document.createTextNode(" "));
  return (box.textContent || "").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\s+/g, " ").trim();
}

export function richTextError(form, fields, required = []) {
  for (const key of fields) {
    const value = form[key] ?? "";
    if (required.includes(key) && !plainRichText(value)) return "Vui lòng nhập mô tả tổng quan.";
    if (value.length > MAX_RICH_TEXT) return "Nội dung định dạng không được vượt quá 20.000 ký tự HTML.";
  }
  return "";
}
