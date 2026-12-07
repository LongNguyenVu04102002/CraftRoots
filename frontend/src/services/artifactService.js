// API HIỆN VẬT - dùng Axios chung của CraftRoots
import api from './api';
const auth = { requiresAuth: true };
export const artifactImageUrl = value => {
    if (typeof value !== 'string')
        return '';
    const url = value.trim();
    if (/^https?:\/\//i.test(url))
        return url;
    if (/^\/?uploads\//i.test(url))
        return `${new URL(api.defaults.baseURL, window.location.origin).origin}/${url.replace(/^\/+/, '')}`;
    return '';
};
const normalize = a => ({ ...a, thumbnail: (Array.isArray(a.images) ? a.images.map(artifactImageUrl).find(Boolean) : '') || '', craftName: a.craftId?.name || '', artisanName: a.artisanName || '' });
const list = response => {
    if (!Array.isArray(response.data?.data))
        throw new Error('Dữ liệu danh sách hiện vật không hợp lệ.');
    return response.data.data.map(normalize);
};
const detail = response => normalize(response.data.data);
export const artifactService = {
    // 1. API công khai
    getPublic: () => api.get('/public/artifacts').then(list),
    getDetail: key => api.get(`/public/artifacts/${encodeURIComponent(key)}`).then(detail),
    // 2. API quản trị (yêu cầu ADMIN)
    getAll: () => api.get('/admin/artifacts', auth).then(list),
    getAdminDetail: id => api.get(`/admin/artifacts/${id}`, auth).then(detail),
    create: data => api.post('/admin/artifacts', data, auth).then(detail),
    update: (id, data) => api.put(`/admin/artifacts/${id}`, data, auth).then(detail),
    remove: id => api.delete(`/admin/artifacts/${id}`, auth),
    // 3. Dữ liệu liên kết và tải ảnh
    // Dùng endpoint chung, không thay đổi service hoặc API của các thành viên khác.
    getCrafts: () => api.get('/admin/crafts', auth).then(r => r.data.data),
    getVillages: () => api.get('/admin/villages', { ...auth, params: { page: 1, limit: 1000 } }).then(r => r.data.data),
    upload: async (file) => {
        const body = new FormData();
        body.append('file', file);
        const { data } = await api.post('/upload', body, auth);
        if (typeof data?.url !== 'string' || !data.url.trim())
            throw new Error('Máy chủ không trả về đường dẫn ảnh.');
        const url = new URL(data.url, new URL(api.defaults.baseURL, window.location.origin));
        if (!url.pathname.startsWith('/uploads/'))
            throw new Error('Đường dẫn ảnh tải lên không hợp lệ.');
        return url.pathname;
    }
};
