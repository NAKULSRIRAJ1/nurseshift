import { api } from "./client";
import { ENDPOINTS } from "./endpoints";

export async function requestAdmission(payload) {
  const { data } = await api.post(ENDPOINTS.nurse.requestAdmission, payload);
  return data;
}

export async function requestDischarge(id) {
  const { data } = await api.post(ENDPOINTS.nurse.requestDischarge(id));
  return data;
}

export async function submitShift(formData) {
  const { data } = await api.post(ENDPOINTS.nurse.submitShift, formData, {
    headers: {
      "Content-Type": "multipart/form-data"
    }
  });
  return data;
}

export async function getMyShifts(username) {
  const { data } = await api.get(ENDPOINTS.nurse.getMyShifts(username));
  return data;
}

export async function getMyPatients(username) {
  const { data } = await api.get(ENDPOINTS.nurse.getMyPatients(username));
  return data;
}
