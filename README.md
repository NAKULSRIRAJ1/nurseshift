# Shift Frontend

Frontend app for the existing Shift Assistant backend.

## Backend Contract Covered

This frontend is mapped directly to the backend endpoints in `shift-backend`:

- Auth
  - `POST /api/auth/signup/nurse`
  - `POST /api/auth/signup/doctor`
  - `POST /api/auth/login/nurse`
  - `POST /api/auth/login/doctor`
- Doctor
  - `POST /api/doctor/patient/add`
  - `POST /api/doctor/patient/discharge/{id}`
  - `GET /api/doctor/patients`
  - `POST /api/doctor/patient/approve/{id}`
  - `POST /api/doctor/patient/reject/{id}`
  - `GET /api/doctor/patient/pending`
  - `POST /api/doctor/patient/assign/{patientId}?nurseUsername=...`
  - `GET /api/doctor/nurses`
  - `GET /api/doctor/nurse/{username}/patients`
- Nurse
  - `POST /api/nurse/patient/request-admission`
  - `POST /api/nurse/patient/request-discharge/{id}`
  - `POST /api/nurse/shift/submit` (multipart/form-data)
  - `GET /api/nurse/my-shifts/{username}`
  - `GET /api/nurse/my-patients/{username}`

## Run

From `shift-frontend`:

```bash
npm install
npm run dev
```

Optional: create `.env` and set backend URL:

```bash
VITE_API_BASE_URL=http://localhost:8080
```

App will run on `http://localhost:5173` (matches backend CORS config).

## Notes

- Backend base URL defaults to `http://localhost:8080` and can be overridden with `VITE_API_BASE_URL`.
- Login state is stored in localStorage as `shiftAssistantSession`.

## Smoke Test Snapshot

Verified full API workflow successfully (on backend port `8081` in this environment):

- Nurse signup/login
- Doctor signup/login
- Nurse admission request
- Doctor pending list + approve
- Doctor assign patient to nurse
- Nurse view assigned patients
- Nurse discharge request
