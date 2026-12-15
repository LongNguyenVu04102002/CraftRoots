import api from "./api";

const auth = { requiresAuth: true };

export const favoriteService = {
  getAll: async () => {
    const response = await api.get("/favorites", auth);

    return response.data.data;
  },

  add: async (type, id) => {
    const response = await api.put(`/favorites/${type}/${id}`, {}, auth);

    return response.data.data;
  },

  remove: async (type, id) => {
    const response = await api.delete(`/favorites/${type}/${id}`, auth);

    return response.data.data;
  },

  merge: async (items) => {
    const response = await api.post("/favorites/merge", { items }, auth);

    return response.data.data;
  },

  resolve: async (items) => {
    // Chia thành từng nhóm tối đa 100 nội dung
    const requests = [];

    for (let i = 0; i < items.length; i += 100) {
      requests.push(
        api.post("/favorites/resolve", {
          items: items.slice(i, i + 100),
        }),
      );
    }

    const responses = await Promise.all(requests);

    return responses.flatMap((response) => response.data.data);
  },
};
