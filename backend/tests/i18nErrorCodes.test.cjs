// Kiểm thử độc lập, không cần MongoDB hoặc server đang chạy.
// Mô phỏng model, bcrypt, Zod (chỉ khởi tạo schema) và bộ tra cứu bản dịch.
// Không thay thế test tích hợp Express/MongoDB hoặc React thực tế.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { pathToFileURL } = require("node:url");
const root = path.resolve(__dirname, "../..");
const frontend = path.join(root, "frontend/src");
const vi = require(path.join(frontend, "i18n/locales/vi/errors.json"));
const en = require(path.join(frontend, "i18n/locales/en/errors.json"));
const codes = { vi, en };
const rules = require("../constants/validationRules");

function loadBackend(file, mocks) {
  const filename = path.join(root, "backend", file);
  const mod = { exports: {} };
  vm.runInNewContext(fs.readFileSync(filename, "utf8"), {
    module: mod, exports: mod.exports, console, process, URL, Buffer,
    require: name => Object.hasOwn(mocks, name) ? mocks[name] : require(name),
  }, { filename });
  return mod.exports;
}
const zod = new Proxy({}, { get: () => () => zod });
const bcrypt = { truncates: value => Buffer.byteLength(value, "utf8") > 72, hash: async () => "test-hash" };
const validation = loadBackend("services/validationService.js", {
  bcryptjs: bcrypt, zod: { z: zod }, "../constants/validationRules": rules,
});
const sample = { fullName: "Test User", email: "test@example.test", password: "samplePass123", confirmPassword: "samplePass123", phone: "" };

function controller(user) {
  return loadBackend("controllers/authController.js", {
    "../models/User": user, "../models/RefreshToken": {}, bcryptjs: bcrypt,
    jsonwebtoken: {}, mongoose: {}, "../services/validationService": validation,
    "../services/emailService": {},
  });
}
async function register(user, body = sample) {
  let status, data;
  await controller(user).register({ body }, {
    status(value) { status = value; return this; },
    json(value) { data = value; return this; },
  });
  return { status, data };
}
const apiErrorModule = import(pathToFileURL(path.join(frontend, "services/apiError.js")).href);

function translator() {
  let lang = "vi";
  const mockI18n = {
    exists: key => Object.hasOwn(codes[lang], key.replace(/^errors:/, "")),
    t: (key, params = {}) => codes[lang][key.replace(/^errors:/, "")]?.replace(/\{\{(.*?)\}\}/g, (_, name) => String(params[name] ?? `{{${name}}}`)) ?? key,
  };
  const source = fs.readFileSync(path.join(frontend, "i18n/apiErrors.js"), "utf8").replace(/^import .*;\s*$/gm, "").replace(/export function /g, "function ");
  const sandbox = { i18n: mockI18n };
  vm.runInNewContext(source + "\nthis.apiErrorInfo = apiErrorInfo; this.translateApiError = translateApiError;", sandbox);
  return { ...sandbox, changeLanguage(value) { lang = value; } };
}

test("Hai từ điển có cùng key và biến nội suy", () => {
  assert.deepEqual(Object.keys(vi).sort(), Object.keys(en).sort());
  const placeholders = s => [...s.matchAll(/\{\{(.*?)\}\}/g)].map(x => x[1]).sort();
  for (const code of Object.keys(vi)) assert.deepEqual(placeholders(vi[code]), placeholders(en[code]), code);
});
test("Register kiểm tra trùng email trước khi tạo", async () => {
  const result = await register({ exists: async () => true, create: () => assert.fail("must not create") });
  assert.equal(result.status, 409);
  assert.equal(result.data.code, "EMAIL_EXISTS");
});
test("Register giữ mã lỗi khi unique index MongoDB từ chối", async () => {
  const result = await register({ exists: async () => false, create: async () => { throw Object.assign(new Error("duplicate"), { code: 11000 }); } });
  assert.equal(result.status, 409);
  assert.equal(result.data.code, "EMAIL_EXISTS");
});
test("Register hợp lệ vẫn trả 201", async () => {
  const result = await register({ exists: async () => false, create: async values => ({ ...values, _id: "mock-id", role: "USER" }) });
  assert.equal(result.status, 201);
  assert.equal(result.data.data.user.email, sample.email);
  assert.equal(result.data.data.user.passwordHash, undefined);
});
test("Validation có params và vẫn hỗ trợ giá trị trả về cũ", async () => {
  const invalid = { ...sample, fullName: "A" };
  const result = await register({ exists: () => assert.fail("must validate first") }, invalid);
  assert.equal(result.status, 400);
  assert.equal(result.data.code, "NAME_LENGTH");
  assert.equal(result.data.params.min, rules.NAME_MIN_LENGTH);
  assert.equal(result.data.params.max, rules.NAME_MAX_LENGTH);
  assert.equal(validation.validateRegister(invalid), result.data.message);
});
test("Validation Contact theo từng field giữ code riêng", () => {
  const errors = validation.validateContact({ fullName: "A", email: "invalid" }, true);
  assert.equal(errors.fullName.code, "CONTACT_NAME_LENGTH");
  assert.equal(errors.email.code, "EMAIL_INVALID");
  assert.equal(errors.message.code, "CONTACT_MESSAGE_REQUIRED");
  assert.equal(validation.validateContact({ fullName: "A" }).fullName, errors.fullName.message);
});
test("Fetch Error giữ code, status và params", async () => {
  const { createApiError } = await apiErrorModule;
  const error = createApiError({ code: "NAME_LENGTH", message: "sample", params: { min: 2, max: 50 } }, 400);
  assert.equal(error.code, "NAME_LENGTH");
  assert.equal(error.status, 400);
  assert.equal(error.params.max, 50);
});
test("Axios normalization không làm mất config, response hay mã phiên", async () => {
  const { normalizeApiError } = await apiErrorModule;
  const response = { status: 401, data: { code: "TOKEN_EXPIRED", message: "old token" } };
  const config = { requiresAuth: true };
  const error = Object.assign(new Error("Axios error"), { response, config });
  assert.equal(normalizeApiError(error), error);
  assert.equal(error.response, response);
  assert.equal(error.config, config);
  assert.equal(error.code, "TOKEN_EXPIRED");
  assert.equal(error.status, 401);
});
test("Lỗi mạng Fetch được chuẩn hóa", async () => {
  const { fetchAuth } = await apiErrorModule;
  const original = global.fetch;
  try {
    global.fetch = async () => { throw new TypeError("offline"); };
    await assert.rejects(fetchAuth("http://localhost:5000/api/auth/login"), error => error.code === "NETWORK_ERROR");
  } finally { global.fetch = original; }
});
test("Lỗi đã lưu giữ nguyên dữ liệu khi chuyển VI/EN", () => {
  const t = translator();
  const info = t.apiErrorInfo({ code: "EMAIL_EXISTS", status: 409, message: "Email đã được đăng ký" });
  assert.equal(t.translateApiError(info), vi.EMAIL_EXISTS);
  t.changeLanguage("en");
  assert.equal(t.translateApiError(info), en.EMAIL_EXISTS);
  assert.equal(info.code, "EMAIL_EXISTS");
  assert.equal(info.message, "Email đã được đăng ký");
});
test("Dịch params, tên field và fallback an toàn", () => {
  const t = translator();
  t.changeLanguage("en");
  assert.equal(t.translateApiError({ code: "NAME_LENGTH", params: { min: 2, max: 50 } }), "Full name must be between 2 and 50 characters.");
  assert.match(t.translateApiError({ code: "RICH_TEXT_TOO_LONG", params: { field: "Mô tả", max: 20000 } }), /^Description:/);
  assert.equal(t.translateApiError({ code: "UNKNOWN", status: 500, message: "SECRET_STACK" }), en.HTTP_500);
  assert.equal(t.translateApiError({ code: "UNKNOWN", message: "SECRET_STACK" }), en.REQUEST_FAILED);
});
