import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getCurrentCustomer,
  loginCustomer,
  logoutCustomer,
  registerCustomer,
} from "../services/api.js";
import { CustomerAuthContext } from "./customerAuthContext.js";

export function CustomerAuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  const refreshCustomer = useCallback(async () => {
    try {
      const response = await getCurrentCustomer();
      setCustomer(response.customer);
      setAuthError("");
      return response.customer;
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 403) {
        setCustomer(null);
        setAuthError("");
        return null;
      }
      setAuthError("Your account status could not be checked. Please retry.");
      throw error;
    }
  }, []);

  useEffect(() => {
    let active = true;
    getCurrentCustomer()
      .then((response) => {
        if (active) {
          setCustomer(response.customer);
          setAuthError("");
        }
      })
      .catch((error) => {
        if (!active) return;
        setCustomer(null);
        if (error.response?.status !== 401 && error.response?.status !== 403)
          setAuthError("Your account status could not be checked. Please retry.");
      })
      .finally(() => setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload) => {
    const response = await loginCustomer(payload);
    setCustomer(response.customer);
    setAuthError("");
    return response.customer;
  }, []);

  const register = useCallback(async (payload) => {
    const response = await registerCustomer(payload);
    setCustomer(response.customer);
    setAuthError("");
    return response.customer;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutCustomer();
    } finally {
      setCustomer(null);
      setAuthError("");
    }
  }, []);

  const value = useMemo(
    () => ({
      customer,
      loading,
      authError,
      login,
      register,
      logout,
      refreshCustomer,
      setCustomer,
    }),
    [customer, loading, authError, login, register, logout, refreshCustomer],
  );
  return <CustomerAuthContext.Provider value={value}>{children}</CustomerAuthContext.Provider>;
}
