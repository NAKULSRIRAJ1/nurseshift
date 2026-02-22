export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

export const ENDPOINTS = {
  auth: {
    nurseSignup: "/api/auth/signup/nurse",
    doctorSignup: "/api/auth/signup/doctor",
    nurseLogin: "/api/auth/login/nurse",
    doctorLogin: "/api/auth/login/doctor"
  },
  doctor: {
    addPatient: "/api/doctor/patient/add",
    dischargePatient: (id) => `/api/doctor/patient/discharge/${id}`,
    getAllPatients: "/api/doctor/patients",
    approvePatient: (id) => `/api/doctor/patient/approve/${id}`,
    rejectPatient: (id) => `/api/doctor/patient/reject/${id}`,
    getPendingPatients: "/api/doctor/patient/pending",
    assignPatient: (patientId, nurseUsername) =>
      `/api/doctor/patient/assign/${patientId}?nurseUsername=${encodeURIComponent(nurseUsername)}`,
    getAllNurses: "/api/doctor/nurses",
    getPatientsByNurse: (username) => `/api/doctor/nurse/${username}/patients`
  },
  nurse: {
    requestAdmission: "/api/nurse/patient/request-admission",
    requestDischarge: (id) => `/api/nurse/patient/request-discharge/${id}`,
    submitShift: "/api/nurse/shift/submit",
    getMyShifts: (username) => `/api/nurse/my-shifts/${username}`,
    getMyPatients: (username) => `/api/nurse/my-patients/${username}`
  }
};
