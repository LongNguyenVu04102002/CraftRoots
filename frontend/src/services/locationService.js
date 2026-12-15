import api from './api';

export const locationService = {
  getProvinces: (params = {}, { signal } = {}) =>
    api.get('/locations/provinces', { params, signal }).then((res) => res.data?.data || []),
  getWards: (params = {}, { signal } = {}) =>
    api.get('/locations/wards', { params, signal }).then((res) => res.data?.data || [])
};