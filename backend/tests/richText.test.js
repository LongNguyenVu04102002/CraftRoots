const { test } = require("node:test");
const assert = require("node:assert/strict");
const { cleanRichText, sanitizeRichFields } = require("../utils/richText");

test("preserves legacy text and line breaks", () => {
  assert.equal(cleanRichText("Mô tả\nLịch sử", "Mô tả"), "Mô tả\nLịch sử");
});
test("keeps rich text and alignment", () => {
  const out = cleanRichText('<p style="text-align: center"><strong>Gốm</strong> <em>Việt</em></p>', "Mô tả");
  assert.match(out, /text-align:\s*center/);
  assert.match(out, /<strong>Gốm<\/strong>/);
  assert.match(out, /<em>Việt<\/em>/);
});
test("removes unsafe elements, attributes, URLs and styles", () => {
  const out = cleanRichText('<p onclick="alert(1)" style="position:fixed;text-align:right">A<img src=x onerror=alert(1)><a href="javascript:alert(1)">B</a><script>alert(1)</script></p>', "Mô tả");
  assert.doesNotMatch(out, /onclick|onerror|javascript:|position:|<script|<img|alert\(1\)/i);
  assert.match(out, /text-align:\s*right/);
});
test("rejects visually empty required fields and overlong values", () => {
  assert.throws(() => cleanRichText("<p><br></p>", "Mô tả", true));
  assert.throws(() => cleanRichText("<p>&nbsp;</p>", "Mô tả", true));
  assert.throws(() => cleanRichText("a".repeat(20001), "Mô tả"));
});
test("sanitization is idempotent at proposal creation and approval", () => {
  const input = '<p style="text-align:center"><a href="https://example.com">Liên kết</a></p>';
  const clean = cleanRichText(input, "Mô tả");
  assert.equal(cleanRichText(clean, "Mô tả"), clean);
});
test("middleware does not modify processSteps", () => {
  const req = { body: { description: "<p>Gốm</p>", processSteps: [{ description: "Bước 1" }] } };
  let continued = false;
  sanitizeRichFields(["description"])(req, {}, () => { continued = true; });
  assert.equal(continued, true);
  assert.equal(req.body.processSteps[0].description, "Bước 1");
});
