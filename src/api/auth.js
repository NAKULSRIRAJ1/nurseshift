import { api } from "./client";
import { ENDPOINTS } from "./endpoints";

export async function signup(role, payload) {
  const path = role === "NURSE" ? ENDPOINTS.auth.nurseSignup : ENDPOINTS.auth.doctorSignup;
  const { data } = await api.post(path, payload);
  return data;
}

export async function login(role, payload) {
  const path = role === "NURSE" ? ENDPOINTS.auth.nurseLogin : ENDPOINTS.auth.doctorLogin;
  const { data } = await api.post(path, payload);
  return data;
}
