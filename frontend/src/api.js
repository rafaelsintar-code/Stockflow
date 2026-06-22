import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

// ─── Request interceptor: adjunta token ──────────────────────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sf_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ─── Response interceptor: manejo global de errores de auth ──────────────
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('sf_token');
      localStorage.removeItem('sf_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ─── Extractores ─────────────────────────────────────────────────────────

export const extractAuth       = (res) => res?.data?.data ?? {};
export const extractCategories = (res) => res?.data?.data?.categories ?? [];
export const extractProducts      = (res) => res?.data?.data?.products ?? [];
export const extractProductsTotal = (res) => res?.data?.data?.pagination?.total ?? 0;
export const extractLowStock      = (res) => res?.data?.data?.products ?? [];
export const extractOrder         = (res) => res?.data?.data?.order ?? null;
export const extractOrders        = (res) => res?.data?.data?.orders ?? [];
export const extractOrdersTotal   = (res) => res?.data?.data?.pagination?.total ?? 0;
export const extractRevenue       = (res) => res?.data?.data?.orders ?? [];
export const extractStockSummary  = (res) => res?.data?.data ?? null;

// ─── Auth ─────────────────────────────────────────────────────────────────
export const login    = (data) => api.post('/auth/login',    data);
export const register = (data) => api.post('/auth/register', data);

// ─── Products ─────────────────────────────────────────────────────────────
export const getProducts   = (params)   => api.get('/products', { params });
export const createProduct = (data)     => api.post('/products', data);
export const updateProduct = (id, data) => api.put(`/products/${Number(id)}`, data);
export const deleteProduct = (id)       => api.delete(`/products/${Number(id)}`);
export const getLowStock   = ()         => api.get('/reports/low-stock');
export const getStockSummary = ()       => api.get('/reports/stock-summary');

// ─── Categories ───────────────────────────────────────────────────────────
export const getCategories  = ()         => api.get('/categories');
export const createCategory = (data)     => api.post('/categories', data);
export const updateCategory = (id, data) => api.put(`/categories/${Number(id)}`, data);
export const deleteCategory = (id)       => api.delete(`/categories/${Number(id)}`);

// ─── Orders ───────────────────────────────────────────────────────────────
export const getOrders         = (params)     => api.get('/orders', { params });
export const createOrder       = (data)       => api.post('/orders', data);
export const getOrder          = (id)         => api.get(`/orders/${Number(id)}`);
export const updateOrderStatus = (id, status) => api.patch(`/orders/${Number(id)}/status`, { status });

// ─── Reports ──────────────────────────────────────────────────────────────
export const getRevenue = () => api.get('/reports/revenue');

// ─── Users (solo ADMIN) ───────────────────────────────────────────────────
export const getUsers       = ()         => api.get('/users');
export const createUser     = (data)     => api.post('/users', data);
export const updateUser     = (id, data) => api.put(`/users/${id}`, data);
export const deactivateUser = (id)       => api.patch(`/users/${id}/deactivate`);
export const activateUser   = (id)       => api.patch(`/users/${id}/activate`);

export const extractUsers = (res) => res?.data?.data?.users ?? [];

export default api;
