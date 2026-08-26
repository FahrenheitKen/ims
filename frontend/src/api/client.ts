import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL || 'http://localhost:8000';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Get CSRF cookie before requests
export const getCsrfCookie = () =>
  axios.get(`${APP_BASE_URL}/sanctum/csrf-cookie`, { withCredentials: true });

// Interceptor: read XSRF-TOKEN cookie and attach as header for cross-origin requests
apiClient.interceptors.request.use((config) => {
  const token = document.cookie
    .split('; ')
    .find((row) => row.startsWith('XSRF-TOKEN='))
    ?.split('=')[1];
  if (token) {
    config.headers['X-XSRF-TOKEN'] = decodeURIComponent(token);
  }
  return config;
});

// Interceptor: handle 401 (session expired) by redirecting to login
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      // Don't redirect if already on a login or public page
      if (!path.endsWith('/login') && !path.startsWith('/investor/register') && !path.startsWith('/investor/reset-password')) {
        const isInvestorRoute = path.startsWith('/investor');
        window.location.href = isInvestorRoute ? '/investor/login' : '/admin/login';
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
