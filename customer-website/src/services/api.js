import axios from "axios";

const api = axios.create({ baseURL: "/api", withCredentials: true });

export async function getThemes(params = {}) {
  const { data } = await api.get("/themes", { params });
  return data;
}

export async function getTheme(id) {
  const { data } = await api.get(`/themes/${id}`);
  return data;
}

export async function getThemeAvailability(id, params) {
  const { data } = await api.get(`/themes/${id}/availability`, { params });
  return data;
}

export async function getPublicSettings() {
  const { data } = await api.get("/settings/public");
  return data;
}

export async function submitBooking(payload) {
  const { data } = await api.post("/bookings", payload);
  return data;
}

export async function submitPayment(bookingId, formData) {
  const { data } = await api.post(`/bookings/${bookingId}/payment`, formData);
  return data;
}

export async function getBooking(id, phone) {
  const { data } = await api.get(`/bookings/${id}`, { params: { phone } });
  return data;
}

export default api;
