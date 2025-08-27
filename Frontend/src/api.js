// src/api.js
import axios from 'axios';
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3000';
const api = axios.create({ baseURL: `${API_BASE}/api` });
api.interceptors.request.use(cfg => {
    const t = localStorage.getItem('token');
    if (t) cfg.headers.Authorization = `Bearer ${t}`;
    return cfg;
});
export default api;