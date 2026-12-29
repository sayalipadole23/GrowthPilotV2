import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.message || error.message || 'Request failed. Please try again.';
    error.friendlyMessage = message;
    return Promise.reject(error);
  }
);

export function getApiError(err, fallback = 'Something went wrong. Please try again.') {
  return err?.response?.data?.message || err?.friendlyMessage || fallback;
}

export default api;
