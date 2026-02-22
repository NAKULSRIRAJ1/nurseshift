import { api } from "./client";
import { ENDPOINTS } from "./endpoints";

export async function addPatient(payload) {
  const { data } = await api.post(ENDPOINTS.doctor.addPatient, payload);
  return data;
}

export async function dischargePatient(id) {
  const { data } = await api.post(ENDPOINTS.doctor.dischargePatient(id));
  return data;
}

export async function getAllPatients() {
  const { data } = await api.get(ENDPOINTS.doctor.getAllPatients);
  return data;
}

export async function approvePatient(id) {
  const { data } = await api.post(ENDPOINTS.doctor.approvePatient(id));
  return data;
}

export async function rejectPatient(id) {
  const { data } = await api.post(ENDPOINTS.doctor.rejectPatient(id));
  return data;
}

export async function getPendingPatients() {
  const { data } = await api.get(ENDPOINTS.doctor.getPendingPatients);
  return data;
}

export async function assignPatient(patientId, nurseUsername) {
  const { data } = await api.post(ENDPOINTS.doctor.assignPatient(patientId, nurseUsername));
  return data;
}

export async function getAllNurses() {
  const { data } = await api.get(ENDPOINTS.doctor.getAllNurses);
  return data;
}

export async function getPatientsByNurse(username) {
  const { data } = await api.get(ENDPOINTS.doctor.getPatientsByNurse(username));
  return data;
}
