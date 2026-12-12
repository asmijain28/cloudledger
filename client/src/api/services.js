import api from './axios';

// Each function returns the "data" part of the API's { success, data } response.

export const authApi = {
  register: (body) => api.post('/auth/register', body).then((r) => r.data.data),
  login: (body) => api.post('/auth/login', body).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data.user),
};

export const projectApi = {
  list: () => api.get('/projects').then((r) => r.data.data),
  create: (body) => api.post('/projects', body).then((r) => r.data.data),
  update: (id, body) => api.put(`/projects/${id}`, body).then((r) => r.data.data),
  remove: (id) => api.delete(`/projects/${id}`).then((r) => r.data.data),
};

export const resourceApi = {
  // Returns { data, pagination }
  list: (params) => api.get('/resources', { params }).then((r) => r.data),
  create: (body) => api.post('/resources', body).then((r) => r.data.data),
  update: (id, body) => api.put(`/resources/${id}`, body).then((r) => r.data.data),
  remove: (id) => api.delete(`/resources/${id}`),
  importCsv: (file, projectId) => {
    const form = new FormData();
    form.append('file', file);
    if (projectId) form.append('project', projectId);
    return api.post('/resources/import', form).then((r) => r.data.data);
  },
};

export const analyticsApi = {
  summary: () => api.get('/analytics/summary').then((r) => r.data.data),
};
