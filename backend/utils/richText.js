const sanitizeHtml = require("sanitize-html");
const MAX_RICH_TEXT = 20000;
const RICH_FIELDS = ["description", "history", "culturalMeaning", "technique"];
const tags = ["p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "strike", "del", "ul", "ol", "li", "a", "blockquote", "hr", "pre", "code"];
const alignment = { "text-align": [/^(left|center|right|justify)$/] };
const options = {
  allowedTags: tags,
  allowedAttributes: { a: ["href"], p: ["style"], h2: ["style"], h3: ["style"], h4: ["style"], ol: ["start"] },
  allowedStyles: { p: alignment, h2: alignment, h3: alignment, h4: alignment },
  allowedSchemes: ["http", "https"],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => ({ tagName, attribs: /^https?:\/\//i.test(attribs.href || "") ? { href: attribs.href } : {} }),
    ol: (tagName, attribs) => ({ tagName, attribs: /^\d{1,6}$/.test(attribs.start || "") ? { start: attribs.start } : {} }),
  },
};
const visible = value => value.replace(/&(?:nbsp|#160|#x[aA]0|#820[3-5]|#x200[b-d]|#65279|#xfeff);/gi, " ").replace(/[\u200B-\u200D\uFEFF]/g, "").trim();

function richTextError(code, message, params) {
  return Object.assign(new Error(message), { code, params });
}

function cleanRichText(value, label, required = false) {
  if (value === undefined && !required) return "";
  if (typeof value !== "string" || value.length > MAX_RICH_TEXT) throw richTextError("RICH_TEXT_TOO_LONG", `${label}: tối đa 20.000 ký tự HTML.`, { field: label, max: MAX_RICH_TEXT });
  const trimmed = value.trim();
  const markup = /<\/?[a-z][^>]*>/i.test(trimmed);
  let clean = markup ? sanitizeHtml(trimmed, options) : trimmed;
  const text = markup ? sanitizeHtml(clean, { allowedTags: [], allowedAttributes: {} }) : clean;
  if (!visible(text)) {
    if (required) throw richTextError("RICH_TEXT_REQUIRED", `${label} không được để trống.`, { field: label });
    return "";
  }
  if (markup && !/<\/?[a-z][^>]*>/i.test(clean)) clean = `<p>${clean}</p>`;
  if (clean.length > MAX_RICH_TEXT) throw richTextError("RICH_TEXT_TOO_LONG", `${label}: tối đa 20.000 ký tự HTML.`, { field: label, max: MAX_RICH_TEXT });
  return clean;
}

// Chỉ áp dụng vào các field được khai báo, không đụng processSteps.
const sanitizeRichFields = (fields, required = []) => (req, res, next) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) return next();
  try {
    for (const field of fields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        req.body[field] = cleanRichText(req.body[field], field, required.includes(field));
      }
    }
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message, code: error.code || "VALIDATION_FAILED", params: error.params });
  }
  return next();
};
module.exports = { cleanRichText, sanitizeRichFields, RICH_FIELDS };
