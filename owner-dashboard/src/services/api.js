import axios from "axios";

const api = axios.create({ baseURL: "/api/admin", withCredentials: true });

export const getMe = async () => (await api.get("/me")).data;
export const login = async (payload) => (await api.post("/login", payload)).data;
export const logout = async () => api.post("/logout");
export const getBookings = async (params) => (await api.get("/bookings", { params })).data;
export const getBooking = async (id) => (await api.get(`/bookings/${id}`)).data;
export const getPaymentProof = async (id) => (await api.get(`/bookings/${id}/payment-proof`)).data;
export const updateBookingStatus = async (id, status) =>
  (await api.patch(`/bookings/${id}/status`, { status })).data;
export const verifyPayment = async (id, approved) =>
  (await api.post(`/bookings/${id}/verify-payment`, { approved })).data;
export const refundDeposit = async (id, payload) =>
  (await api.patch(`/bookings/${id}/refund`, payload)).data;
export const getSettings = async () => (await api.get("/settings")).data;
export const saveSettings = async (payload) => (await api.put("/settings", payload)).data;
export const getThemes = async () => (await api.get("/themes")).data;
export const createTheme = async (payload) => (await api.post("/themes", payload)).data;
export const updateTheme = async (id, payload) => (await api.put(`/themes/${id}`, payload)).data;
export const archiveTheme = async (id) => api.delete(`/themes/${id}`);
export const getPropInventory = async () => (await api.get("/inventory/props")).data;
export const updatePropInventory = async (themeId, propKey, payload) =>
  (await api.put(`/themes/${themeId}/props/${encodeURIComponent(propKey)}/inventory`, payload))
    .data;
export const uploadThemeImage = async (themeId, file, cover = false) => {
  const body = new FormData();
  body.append("image", file);
  return (await api.post(`/themes/${themeId}/images?cover=${cover}`, body)).data;
};
export const updatePackage = async (themeId, packageId, payload) =>
  (await api.patch(`/themes/${themeId}/packages/${packageId}`, payload)).data;
export const getCustomers = async (params) => (await api.get("/customers", { params })).data;
export const updateCustomerStatus = async (id, payload) =>
  (await api.patch(`/customers/${id}/status`, payload)).data;
export const getComplaints = async () => (await api.get("/complaints")).data;
export const updateComplaint = async (id, payload) =>
  (await api.patch(`/complaints/${id}`, payload)).data;
