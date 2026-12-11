import api from "./api";
const auth = { requiresAuth: true };
// Chuẩn hóa đường dẫn ảnh làng nghề
const villageImageUrl = (value) => {
  if (typeof value !== "string") return "";

  const url = value.trim();

  // Ảnh đã có URL đầy đủ
  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  // Ảnh được lưu tại Backend
  if (/^\/?uploads\//i.test(url)) {
    const origin = new URL(api.defaults.baseURL, window.location.origin).origin;

    return `${origin}/${url.replace(/^\/+/, "")}`;
  }

  return url;
};

const normalize = (village) => ({
  ...village,
  thumbnail: villageImageUrl(village.mainImage || village.thumbnail || ""),
  regionName: village.regionId?.name || village.regionName || "",
});

const unwrapList = (response) => (response.data?.data || []).map(normalize);

export const villageService = {
  // Chỉ lấy 1 bản ghi mỗi truy vấn; dùng pagination.total của Backend.
  getPublicationStats: async () => {
    const count = async (isPublished) => {
      const response = await api.get("/admin/villages", {
        requiresAuth: true,
        params: { page: 1, limit: 1, isPublished },
      });
      const total = response.data?.pagination?.total;
      if (!Number.isSafeInteger(total) || total < 0) {
        throw new Error("Không đọc được tổng số làng nghề");
      }
      return total;
    };
    const [published, hidden] = await Promise.all([
      count("true"),
      count("false"),
    ]);
    return { total: published + hidden, published, hidden };
  },
  getAll: (params = {}) => {
    const admin = params.includeInactive === "true" || params.admin === true;
    const query = {
      search: params.search || params.q || undefined,
      regionId: params.regionId || undefined,
      province: params.province || undefined,
      commune: params.commune || undefined,
      page: 1,
      limit: 1000,
    };
    if (params.isPublished !== undefined && params.isPublished !== "")
      query.isPublished = params.isPublished;
    return api
      .get(admin ? "/admin/villages" : "/public/villages", {
        params: query,
        requiresAuth: admin,
        signal: params.signal,
      })
      .then(unwrapList)
      .then((villages) => {
        if (params.region && !admin)
          return villages.filter(
            (village) => village.regionName === params.region,
          );
        return villages;
      });
  },
  getBySlug: (slug) =>
    api
      .get(`/villages/${encodeURIComponent(slug)}`)
      .then((response) => normalize(response.data.data)),
  create: (data) =>
    api
      .post("/admin/villages", data, auth)
      .then((response) => normalize(response.data.data)),
  update: (id, data) =>
    api
      .put(`/admin/villages/${id}`, data, auth)
      .then((response) => normalize(response.data.data)),
  setPublished: (id, isPublished) =>
    api.patch(`/admin/villages/${id}/status`, { isPublished }, auth),
  remove: (id) => api.delete(`/admin/villages/${id}`, auth),
};
