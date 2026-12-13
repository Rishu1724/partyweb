import axios from "axios";

const api = axios.create({ baseURL: "/api", withCredentials: true });
let refreshRequest;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const isAuthRequest =
      /\/auth\/(login|register|refresh|logout|forgot-password|reset-password)/.test(
        request?.url || "",
      );
    if (error.response?.status === 401 && request && !request._authRetry && !isAuthRequest) {
      request._authRetry = true;
      try {
        refreshRequest ||= api.post("/auth/refresh").finally(() => {
          refreshRequest = null;
        });
        await refreshRequest;
        return api(request);
      } catch {
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  },
);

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

export async function createPaymentOrder(bookingId) {
  const { data } = await api.post(`/bookings/${bookingId}/payment/order`);
  return data;
}

export async function verifyPayment(bookingId, payload) {
  const { data } = await api.post(`/bookings/${bookingId}/payment/verify`, payload);
  return data;
}

export async function getBooking(id, phone) {
  const { data } = await api.get(`/bookings/${id}`, { params: phone ? { phone } : undefined });
  return data;
}

export async function registerCustomer(payload) {
  const { data } = await api.post("/auth/register", payload);
  return data;
}

export async function verifyMobileOtp(otp) {
  const { data } = await api.post("/auth/mobile/verify", { otp });
  return data;
}

export async function resendMobileOtp() {
  const { data } = await api.post("/auth/mobile/resend");
  return data;
}

export async function verifyCustomerEmail(token) {
  const { data } = await api.post("/auth/email/verify", { token });
  return data;
}

export async function resendCustomerEmailVerification({ pendingRegistration = false } = {}) {
  const endpoint = pendingRegistration ? "/auth/email/resend-registration" : "/auth/email/resend";
  const { data } = await api.post(endpoint);
  return data;
}

export async function loginCustomer(payload) {
  const { data } = await api.post("/auth/login", payload);
  return data;
}

export async function logoutCustomer() {
  await api.post("/auth/logout");
}

export async function getCurrentCustomer() {
  const { data } = await api.get("/auth/me");
  return data;
}

export async function requestPasswordReset(email) {
  const { data } = await api.post("/auth/forgot-password", { email });
  return data;
}

export async function resetCustomerPassword(payload) {
  const { data } = await api.post("/auth/reset-password", payload);
  return data;
}

export async function updateCustomerProfile(payload) {
  const { data } = await api.put("/customer/profile", payload);
  return data;
}

export async function getCustomerProfile() {
  const { data } = await api.get("/customer/profile");
  return data;
}

export async function getCustomerAddresses() {
  const { data } = await api.get("/customer/addresses");
  return data;
}

export async function addCustomerAddress(payload) {
  const { data } = await api.post("/customer/addresses", payload);
  return data;
}

export async function updateCustomerAddress(id, payload) {
  const { data } = await api.put(`/customer/addresses/${id}`, payload);
  return data;
}

export async function deleteCustomerAddress(id) {
  await api.delete(`/customer/addresses/${id}`);
}

export async function getCustomerBookings() {
  const { data } = await api.get("/customer/bookings");
  return data;
}

export async function getCustomerComplaints() {
  const { data } = await api.get("/customer/complaints");
  return data;
}

export async function submitCustomerComplaint(payload) {
  const { data } = await api.post("/customer/complaints", payload);
  return data;
}

export async function changeCustomerPassword(payload) {
  const { data } = await api.post("/auth/change-password", payload);
  return data;
}

export default api;
