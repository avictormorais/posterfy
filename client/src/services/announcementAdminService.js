import apiService from './apiService'
const request = (path, options = {}) => apiService.request(path, { ...options, ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}) })
const base = '/api/admin/announcements'
export default {
  list: (status = '', page = 1) => request(`${base}?${new URLSearchParams({ ...(status ? { status } : {}), page })}`),
  save: (id, body) => request(id ? `${base}/${id}` : base, { method: id ? 'PATCH' : 'POST', body }),
  action: (id, action, body = {}) => request(`${base}/${id}${action === 'delete' ? '' : '/' + action}`, { method: action === 'delete' ? 'DELETE' : 'POST', body }),
}
