import axios from 'axios';

export const TOKEN_KEY = 'cloudledger_token';

/** One Axios instance for the whole app, so the base URL and headers live in one place. */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 60000, // generous, because a free Render server can take ~50 s to wake up
});

// Request interceptor: attach the JWT to every request, if we have one.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor: if the token is missing, invalid or expired, log out everywhere.
// AuthContext listens for this event and sends the user back to the login page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthCall = error.config?.url?.startsWith('/auth/login') || error.config?.url?.startsWith('/auth/register');
    if (error.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('auth:logout'));
    }
    return Promise.reject(error);
  }
);

export default api;
