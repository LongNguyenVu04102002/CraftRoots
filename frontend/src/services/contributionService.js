import api from './api';
import { craftService } from './craftService';
import { villageService } from './villageService';
const auth = { requiresAuth: true };
const data = response => response.data.data;
export const contributionService = {
    getMine: () => api.get('/artisan/contributions', auth).then(data),
    create: (type, payload) => api.post('/artisan/contributions', { type, payload }, auth).then(data),
    getAll: () => api.get('/admin/contributions', auth).then(data),
    review: (id, decision, reviewNote) => api.patch(`/admin/contributions/${id}/review`, { decision, reviewNote }, auth).then(data),
    getDirectories: craftService.getPublicDirectories,
    getCrafts: craftService.getPublic,
    getVillages: () => villageService.getAll(),
    upload: async file => {
        const body = new FormData(); body.append('file', file);
        const { data: response } = await api.post('/artisan/contributions/upload', body, auth);
        if (typeof response?.url !== 'string' || !response.url) throw new Error('Không nhận được đường dẫn ảnh.');
        const url = new URL(response.url, new URL(api.defaults.baseURL, window.location.origin));
        if (!/^\/uploads\/[a-z0-9._-]+$/i.test(url.pathname)) throw new Error('Đường dẫn ảnh không hợp lệ.');
        return url.pathname;
    }
};
