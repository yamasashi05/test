import axios from 'axios';

const apiBase = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');
const internAccessBase = apiBase ? `${apiBase}/api/intern-access` : '/api/intern-access';

const sanitizePaths = (paths) => {
  if (!Array.isArray(paths)) return [];
  return paths.filter((v) => typeof v === 'string');
};

const readUserMap = () => {
  try {
    const raw = localStorage.getItem('intern_allowed_paths_by_user');
    return raw ? JSON.parse(raw) || {} : {};
  } catch (_) {
    return {};
  }
};

export const syncInternAccessCache = async ({ token, username } = {}) => {
  if (!token) return null;
  const config = { headers: { Authorization: `Bearer ${token}` } };
  const res = await axios.get(`${internAccessBase}/me`, config);
  const global = sanitizePaths(res?.data?.global);
  const user = sanitizePaths(res?.data?.user);

  try {
    localStorage.setItem('intern_allowed_paths', JSON.stringify(global));
  } catch (_) {
    // ignore write errors
  }

  const map = readUserMap();
  if (username) {
    if (user.length > 0) {
      map[username] = user;
    } else {
      delete map[username];
    }
  }
  try {
    localStorage.setItem('intern_allowed_paths_by_user', JSON.stringify(map));
  } catch (_) {
    // ignore write errors
  }

  return { global, user };
};

export default {
  syncInternAccessCache,
};
