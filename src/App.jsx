import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import AnimatedCard from "./components/AnimatedCard";
import StatusBadge from "./components/StatusBadge";
import { normalizeError } from "./api/client";
import { signup, login } from "./api/auth";
import {
  addPatient,
  approvePatient,
  assignPatient,
  dischargePatient,
  getAllNurses,
  getAllPatients,
  getPatientsByNurse,
  getPendingPatients,
  rejectPatient
} from "./api/doctor";
import {
  getMyPatients,
  getMyShifts,
  requestAdmission,
  requestDischarge,
  submitShift
} from "./api/nurse";
import { clearSession, getSession, saveSession } from "./utils/storage";

const initialPatientForm = {
  name: "",
  age: "",
  disease: "",
  medicines: ""
};

function App() {
  const [activeRole, setActiveRole] = useState("NURSE");
  const [authMode, setAuthMode] = useState("login");
  const [session, setSession] = useState(getSession());
  const [showLanding, setShowLanding] = useState(!getSession());

  const [username, setUsername] = useState(session?.username || "");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");

  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [patients, setPatients] = useState([]);
  const [pendingPatients, setPendingPatients] = useState([]);
  const [nurses, setNurses] = useState([]);
  const [selectedNurse, setSelectedNurse] = useState("");
  const [selectedNurseFilter, setSelectedNurseFilter] = useState("");
  const [nurseFilteredPatients, setNurseFilteredPatients] = useState([]);
  const [doctorPatientForm, setDoctorPatientForm] = useState(initialPatientForm);

  const [myPatients, setMyPatients] = useState([]);
  const [myShifts, setMyShifts] = useState([]);
  const [nurseAdmissionForm, setNurseAdmissionForm] = useState(initialPatientForm);
  const [shiftToNurse, setShiftToNurse] = useState("");
  const [shiftAudio, setShiftAudio] = useState(null);
  const [landingPatients, setLandingPatients] = useState([]);
  const [landingLoading, setLandingLoading] = useState(false);

  const roleTitle = useMemo(() => {
    if (!session) return "Welcome to Shift Assistant";
    return session.role === "DOCTOR" ? "Doctor Control Center" : "Nurse Smart Desk";
  }, [session]);

  const admittedPatients = useMemo(
    () => patients.filter((patient) => patient.status === "ADMITTED"),
    [patients]
  );

  const patientStatusStats = useMemo(() => {
    const sourcePatients = session?.role === "DOCTOR" ? patients : myPatients;
    return sourcePatients.reduce(
      (acc, patient) => {
        const status = String(patient.status || "UNKNOWN").toUpperCase();
        if (status === "ADMITTED") acc.admitted += 1;
        if (status === "PENDING_APPROVAL") acc.pending += 1;
        if (status === "DISCHARGE_PENDING") acc.dischargePending += 1;
        if (status === "DISCHARGED") acc.discharged += 1;
        return acc;
      },
      { admitted: 0, pending: 0, dischargePending: 0, discharged: 0 }
    );
  }, [session?.role, patients, myPatients]);

  const nurseWorkloadStats = useMemo(() => {
    const nurseMap = new Map(
      nurses.map((nurse) => [
        nurse.username,
        { username: nurse.username, assigned: 0, active: 0, dischargePending: 0 }
      ])
    );

    patients.forEach((patient) => {
      if (!patient.assignedNurse) return;
      if (!nurseMap.has(patient.assignedNurse)) {
        nurseMap.set(patient.assignedNurse, {
          username: patient.assignedNurse,
          assigned: 0,
          active: 0,
          dischargePending: 0
        });
      }
      const row = nurseMap.get(patient.assignedNurse);
      row.assigned += 1;
      if (["ADMITTED", "APPROVED", "PENDING_APPROVAL"].includes(patient.status)) {
        row.active += 1;
      }
      if (patient.status === "DISCHARGE_PENDING") {
        row.dischargePending += 1;
      }
    });

    return Array.from(nurseMap.values())
      .sort((left, right) => right.assigned - left.assigned)
      .slice(0, 4);
  }, [nurses, patients]);

  const shiftStats = useMemo(
    () =>
      myShifts.reduce(
        (acc, shift) => {
          if (shift.audioUrl || shift.audioPath) {
            acc.withAudio += 1;
          }
          acc.senders.add(shift.fromNurse || "Unknown");
          return acc;
        },
        { withAudio: 0, senders: new Set() }
      ),
    [myShifts]
  );

  const averagePatientAge = useMemo(() => {
    const sourcePatients = session?.role === "DOCTOR" ? patients : myPatients;
    const ages = sourcePatients
      .map((patient) => Number(patient.age))
      .filter((age) => Number.isFinite(age) && age > 0);
    if (ages.length === 0) return "NA";
    return Math.round(ages.reduce((sum, age) => sum + age, 0) / ages.length);
  }, [session?.role, patients, myPatients]);

  function getAvatar(seed) {
    return `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(seed)}`;
  }

  function getPatientId(patient) {
    return patient?.id ?? patient?.patientId ?? patient?.patientID ?? patient?.patient_id ?? null;
  }

  function normalizePatientId(patient) {
    const value = getPatientId(patient);
    return value === null || value === undefined ? "" : String(value).trim();
  }

  function normalizeStatus(status) {
    return String(status || "").trim().toUpperCase();
  }

  function canDoctorDischarge(status) {
    return ["ADMITTED", "DISCHARGE_PENDING", "DISCHARGE_REQUESTED"].includes(
      normalizeStatus(status)
    );
  }

  const memberCards = useMemo(() => {
    if (!session) return [];

    if (session.role === "DOCTOR") {
      const topNurse = nurseWorkloadStats[0];
      return [
        {
          key: "doctor-profile",
          title: "Doctor Command",
          subtitle: `Dr. ${session.username}`,
          image: getAvatar(`${session.username}-doctor`),
          metrics: [
            { label: "Patients Monitored", value: patients.length },
            { label: "Pending Decisions", value: pendingPatients.length },
            { label: "Discharge Requests", value: patientStatusStats.dischargePending }
          ]
        },
        {
          key: "nurse-team",
          title: "Nurse Team Pulse",
          subtitle: topNurse ? `Top workload: ${topNurse.username}` : "No workload data yet",
          image: getAvatar(`${topNurse?.username || "nurse-team"}-nurse`),
          metrics: [
            { label: "Active Nurses", value: nurses.length },
            { label: "Top Assigned", value: topNurse?.assigned ?? 0 },
            { label: "Team Discharge Queue", value: patientStatusStats.dischargePending }
          ]
        },
        {
          key: "patient-overview",
          title: "Patient Intelligence",
          subtitle: `Average age: ${averagePatientAge}`,
          image: getAvatar(`${patients[0]?.name || "patient-overview"}-patient`),
          metrics: [
            { label: "Admitted", value: patientStatusStats.admitted },
            { label: "Pending Approval", value: patientStatusStats.pending },
            { label: "Discharged", value: patientStatusStats.discharged }
          ]
        }
      ];
    }

    return [
      {
        key: "nurse-profile",
        title: "Nurse Performance",
        subtitle: session.username,
        image: getAvatar(`${session.username}-nurse`),
        metrics: [
          { label: "Assigned Patients", value: myPatients.length },
          { label: "Discharge Raised", value: patientStatusStats.dischargePending },
          { label: "Shift Reports", value: myShifts.length }
        ]
      },
      {
        key: "doctor-queue",
        title: "Doctor Action Queue",
        subtitle: "Requests waiting for doctor response",
        image: getAvatar("doctor-coordination"),
        metrics: [
          { label: "Pending Approval", value: patientStatusStats.pending },
          { label: "Discharge Pending", value: patientStatusStats.dischargePending },
          { label: "Ready to Handover", value: Math.max(myPatients.length - patientStatusStats.dischargePending, 0) }
        ]
      },
      {
        key: "patient-care",
        title: "Patient Care Insights",
        subtitle: `Average age: ${averagePatientAge}`,
        image: getAvatar(`${myPatients[0]?.name || "patient-care"}-care`),
        metrics: [
          { label: "Admitted", value: patientStatusStats.admitted },
          { label: "Reports With Audio", value: shiftStats.withAudio },
          { label: "Handover Sources", value: shiftStats.senders.size }
        ]
      }
    ];
  }, [
    session,
    nurseWorkloadStats,
    patients,
    pendingPatients.length,
    patientStatusStats,
    nurses.length,
    averagePatientAge,
    myPatients,
    myShifts.length,
    shiftStats
  ]);

  const doctorOps = [
    { id: "doctor-add-patient", label: "Add Patient" },
    { id: "doctor-pending", label: "Pending" },
    { id: "doctor-assign", label: "Assign" },
    { id: "doctor-all-patients", label: "All Patients" },
    { id: "doctor-by-nurse", label: "By Nurse" }
  ];

  const nurseOps = [
    { id: "nurse-request-admission", label: "Admission" },
    { id: "nurse-my-patients", label: "My Patients" },
    { id: "nurse-shift-submit", label: "Submit Shift" },
    { id: "nurse-shift-list", label: "Shift Reports" }
  ];

  const dashboardHighlights =
    session?.role === "DOCTOR"
      ? [
          { label: "Total Patients", value: patients.length },
          { label: "Pending", value: pendingPatients.length },
          { label: "Admitted", value: admittedPatients.length },
          { label: "Nurses", value: nurses.length }
        ]
      : [
          { label: "My Patients", value: myPatients.length },
          { label: "Shift Reports", value: myShifts.length },
          {
            label: "Discharge Pending",
            value: myPatients.filter((patient) => patient.status === "DISCHARGE_PENDING").length
          }
        ];

  const landingStatusVisual = useMemo(() => {
    const buckets = {
      ADMITTED: 0,
      PENDING_APPROVAL: 0,
      DISCHARGE_PENDING: 0,
      DISCHARGED: 0,
      OTHER: 0
    };

    landingPatients.forEach((patient) => {
      const status = String(patient.status || "OTHER").toUpperCase();
      if (Object.prototype.hasOwnProperty.call(buckets, status)) {
        buckets[status] += 1;
      } else {
        buckets.OTHER += 1;
      }
    });

    const total = landingPatients.length;
    const segments = [
      { key: "A", label: "ADMITTED", count: buckets.ADMITTED, color: "#34c97b" },
      { key: "P", label: "PENDING_APPROVAL", count: buckets.PENDING_APPROVAL, color: "#f5b840" },
      {
        key: "Q",
        label: "DISCHARGE_PENDING",
        count: buckets.DISCHARGE_PENDING,
        color: "#7399ff"
      },
      { key: "D", label: "DISCHARGED", count: buckets.DISCHARGED, color: "#ff7f92" },
      { key: "O", label: "OTHER", count: buckets.OTHER, color: "#9aa7ca" }
    ].filter((segment) => segment.count > 0 || total === 0);

    if (total === 0) {
      return {
        total,
        segments,
        gradient: "conic-gradient(#d9e5ff 0 100%)"
      };
    }

    let angle = 0;
    const gradientSegments = segments.map((segment) => {
      const start = angle;
      angle += (segment.count / total) * 360;
      return `${segment.color} ${start}deg ${angle}deg`;
    });

    return {
      total,
      segments,
      gradient: `conic-gradient(${gradientSegments.join(", ")})`
    };
  }, [landingPatients]);

  const landingDiseaseVisual = useMemo(() => {
    const diseaseMap = new Map();
    landingPatients.forEach((patient) => {
      const disease = String(patient.disease || "Unknown").trim() || "Unknown";
      diseaseMap.set(disease, (diseaseMap.get(disease) || 0) + 1);
    });

    const topDiseases = Array.from(diseaseMap.entries())
      .sort((left, right) => right[1] - left[1])
      .slice(0, 5)
      .map(([name, count]) => ({
        name,
        count,
        share: landingPatients.length ? Math.round((count / landingPatients.length) * 100) : 0
      }));

    return topDiseases;
  }, [landingPatients]);

  const landingAgeVisual = useMemo(() => {
    const groups = {
      "0-17": 0,
      "18-40": 0,
      "41-60": 0,
      "61+": 0
    };

    landingPatients.forEach((patient) => {
      const age = Number(patient.age);
      if (!Number.isFinite(age) || age < 0) return;
      if (age <= 17) groups["0-17"] += 1;
      else if (age <= 40) groups["18-40"] += 1;
      else if (age <= 60) groups["41-60"] += 1;
      else groups["61+"] += 1;
    });

    const total = landingPatients.length;
    return Object.entries(groups).map(([range, count]) => ({
      range,
      count,
      share: total ? Math.round((count / total) * 100) : 0
    }));
  }, [landingPatients]);

  function scrollToSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (!section) return;
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function loadLandingPatients() {
    setLandingLoading(true);
    try {
      const allPatients = await getAllPatients();
      setLandingPatients(Array.isArray(allPatients) ? allPatients : []);
    } catch {
      setLandingPatients([]);
    } finally {
      setLandingLoading(false);
    }
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");

    const payload = { username, password, email };

    try {
      if (authMode === "signup") {
        const res = await signup(activeRole, payload);
        setNotice(String(res));
        setAuthMode("login");
      } else {
        const res = await login(activeRole, { username, password });
        const nextSession = { role: activeRole, username };
        saveSession(nextSession);
        setSession(nextSession);
        setNotice(String(res));
      }
      setPassword("");
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    clearSession();
    setSession(null);
    setShowLanding(true);
    setPatients([]);
    setPendingPatients([]);
    setMyPatients([]);
    setMyShifts([]);
    setNurses([]);
    setSelectedNurse("");
    setSelectedNurseFilter("");
    setNurseFilteredPatients([]);
    setNotice("Logged out successfully.");
    setError("");
  }

  async function loadDoctorData() {
    setLoading(true);
    setError("");
    try {
      const [allPatients, pending, allNurses] = await Promise.all([
        getAllPatients(),
        getPendingPatients(),
        getAllNurses()
      ]);
      setPatients(allPatients || []);
      setPendingPatients(pending || []);
      setNurses(allNurses || []);
      setNotice("Doctor dashboard synced.");
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function loadNurseData() {
    if (!session?.username) return;
    setLoading(true);
    setError("");
    try {
      const [assignedPatients, shifts] = await Promise.all([
        getMyPatients(session.username),
        getMyShifts(session.username)
      ]);
      setMyPatients(assignedPatients || []);
      setMyShifts(shifts || []);
      setNotice("Nurse dashboard synced.");
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!session) return;
    setShowLanding(false);
    if (session.role === "DOCTOR") {
      loadDoctorData();
    } else {
      loadNurseData();
    }
  }, [session]);

  useEffect(() => {
    if (session || !showLanding) return;
    loadLandingPatients();
  }, [session, showLanding]);

  async function onDoctorAddPatient(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const payload = {
        ...doctorPatientForm,
        age: doctorPatientForm.age ? Number(doctorPatientForm.age) : null
      };
      const res = await addPatient(payload);
      setNotice(String(res));
      setDoctorPatientForm(initialPatientForm);
      await loadDoctorData();
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function onDoctorApprove(id) {
    setLoading(true);
    setError("");
    try {
      const res = await approvePatient(id);
      setNotice(String(res));
      await loadDoctorData();
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function onDoctorReject(id) {
    setLoading(true);
    setError("");
    try {
      const res = await rejectPatient(id);
      setNotice(String(res));
      await loadDoctorData();
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function onDoctorDischarge(patient) {
    const patientId = normalizePatientId(patient);
    const currentStatus = normalizeStatus(patient?.status);

    if (!patientId) {
      setError("Unable to identify patient for discharge.");
      return;
    }

    if (!canDoctorDischarge(currentStatus)) {
      setError("Only patients with discharge request can be discharged.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await dischargePatient(patientId);
      setPatients((prev) =>
        prev.map((item) =>
          normalizePatientId(item) === patientId ? { ...item, status: "DISCHARGED" } : item
        )
      );
      setNurseFilteredPatients((prev) =>
        prev.map((item) =>
          normalizePatientId(item) === patientId ? { ...item, status: "DISCHARGED" } : item
        )
      );
      setNotice(String(res));
      await loadDoctorData();
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function onDoctorAssign(patientId) {
    if (!patientId) {
      setError("Unable to identify patient for assignment.");
      return;
    }
    if (!selectedNurse) {
      setError("Select a nurse before assigning.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await assignPatient(patientId, selectedNurse);
      setNotice(String(res));
      await loadDoctorData();
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function onDoctorFilterByNurse() {
    if (!selectedNurseFilter) {
      setNurseFilteredPatients([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await getPatientsByNurse(selectedNurseFilter);
      setNurseFilteredPatients(data || []);
      setNotice(`Showing patients assigned to ${selectedNurseFilter}.`);
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function onNurseRequestAdmission(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const payload = {
        ...nurseAdmissionForm,
        age: nurseAdmissionForm.age ? Number(nurseAdmissionForm.age) : null
      };
      const res = await requestAdmission(payload);
      setNotice(String(res));
      setNurseAdmissionForm(initialPatientForm);
      await loadNurseData();
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function onNurseRequestDischarge(patientId) {
    if (!patientId) {
      setError("Unable to identify patient for discharge request.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await requestDischarge(patientId);
      setNotice(String(res));
      await loadNurseData();
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function onNurseSubmitShift(event) {
    event.preventDefault();
    if (!session?.username) {
      setError("Login required.");
      return;
    }
    if (!shiftToNurse) {
      setError("Choose next nurse username.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("currentNurseUsername", session.username);
      formData.append("nextNurseUsername", shiftToNurse);
      if (shiftAudio) {
        formData.append("audioFile", shiftAudio);
      }

      const res = await submitShift(formData);
      setNotice(String(res));
      setShiftAudio(null);
      await loadNurseData();
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-bg">
      <div className="gradient-orb orb-1" />
      <div className="gradient-orb orb-2" />
      <div className="gradient-orb orb-3" />

      <main className="layout">
        <motion.header
          className="topbar"
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="topbar-main">
            <h1>Shift Assistant</h1>
            <p>{roleTitle}</p>
            {session && (
              <div className="topbar-meta">
                <span className="meta-pill">{session.role}</span>
                <span className="meta-pill">{session.username}</span>
              </div>
            )}
          </div>
          {session && (
            <div className="topbar-actions">
              <button className="secondary" onClick={session.role === "DOCTOR" ? loadDoctorData : loadNurseData}>
                Refresh
              </button>
            </div>
          )}
          {session && (
            <button className="secondary" onClick={handleLogout}>
              Logout ({session.username})
            </button>
          )}
        </motion.header>

        {session && (
          <section className="dashboard-intro">
            <div className="intro-stats">
              {dashboardHighlights.map((item) => (
                <article className="stat-card" key={item.label}>
                  <small>{item.label}</small>
                  <strong>{item.value}</strong>
                </article>
              ))}
            </div>
            <div className="operations-nav">
              {(session.role === "DOCTOR" ? doctorOps : nurseOps).map((operation) => (
                <button
                  type="button"
                  key={operation.id}
                  className="nav-chip"
                  onClick={() => scrollToSection(operation.id)}
                >
                  {operation.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {session && (
          <section className="member-board">
            {memberCards.map((card, index) => (
              <motion.article
                key={card.key}
                className="member-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.06 * index }}
              >
                <div className="member-head">
                  <img src={card.image} alt={`${card.title} avatar`} loading="lazy" />
                  <div>
                    <h3>{card.title}</h3>
                    <p>{card.subtitle}</p>
                  </div>
                </div>
                <div className="member-metrics">
                  {card.metrics.map((metric) => (
                    <div className="metric-row" key={metric.label}>
                      <span>{metric.label}</span>
                      <strong>{metric.value}</strong>
                    </div>
                  ))}
                </div>
              </motion.article>
            ))}
          </section>
        )}

        {!session && showLanding ? (
          <motion.section
            className="landing-hero"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <p className="landing-kicker">Smart Hospital Shift Intelligence</p>
            <h2 className="landing-title">
              <span className="title-light">Welcome to </span>
              <span className="title-highlight">KAVACH</span>
              <span className="title-dash">-</span>
              <span className="title-highlight">VEDHA FLOW</span>
            </h2>
            <p className="landing-subtitle">
              Manage doctors, nurses, patient admissions, and handovers from one elegant command center.
            </p>
            <div className="landing-visuals">
              <article className="visual-card">
                <h4 className="visual-title">Patient Status Mix</h4>
                <div className="donut-chart" style={{ background: landingStatusVisual.gradient }}>
                  <div className="donut-core">
                    <strong>{landingStatusVisual.total}</strong>
                    <small>Total</small>
                  </div>
                </div>
                <div className="visual-legend">
                  {landingStatusVisual.segments.map((segment) => (
                    <div className="legend-pill" key={segment.label}>
                      <span style={{ background: segment.color }}>{segment.key}</span>
                      <small>{segment.label.replaceAll("_", " ")}</small>
                      <strong>{segment.count}</strong>
                    </div>
                  ))}
                </div>
              </article>

              <article className="visual-card">
                <h4 className="visual-title">Top Disease Load</h4>
                <div className="bars-vertical">
                  {(landingDiseaseVisual.length === 0
                    ? [
                        { name: "Disease", count: 0, share: 0 },
                        { name: "Disease", count: 0, share: 0 },
                        { name: "Disease", count: 0, share: 0 }
                      ]
                    : landingDiseaseVisual
                  ).map((disease, index) => (
                    <div className="vbar-row" key={`${disease.name}-${index}`}>
                      <span className="vbar-label" title={disease.name}>{disease.name}</span>
                      <div className="vbar-track">
                        <div className="vbar-fill" style={{ width: `${Math.max(disease.share, 6)}%` }} />
                      </div>
                      <small>{disease.count}</small>
                    </div>
                  ))}
                </div>
              </article>

              <article className="visual-card">
                <h4 className="visual-title">Age Group Spread</h4>
                <div className="age-grid">
                  {landingAgeVisual.map((group) => (
                    <div className="age-bubble" key={group.range}>
                      <strong>{group.share}%</strong>
                      <span>{group.range}</span>
                    </div>
                  ))}
                </div>
              </article>
            </div>
            <div className="landing-actions">
              <button className="primary" type="button" onClick={() => setShowLanding(false)}>
                Enter Portal
              </button>
              <button
                className="secondary"
                type="button"
                onClick={loadLandingPatients}
                disabled={landingLoading}
              >
                {landingLoading ? "Refreshing" : "Refresh Data"}
              </button>
            </div>
          </motion.section>
        ) : !session ? (
          <AnimatedCard delay={0.1}>
            <div className="auth-switch">
              <button
                className={activeRole === "NURSE" ? "active" : ""}
                onClick={() => setActiveRole("NURSE")}
              >
                Nurse
              </button>
              <button
                className={activeRole === "DOCTOR" ? "active" : ""}
                onClick={() => setActiveRole("DOCTOR")}
              >
                Doctor
              </button>
            </div>

            <form className="form-grid" onSubmit={handleAuthSubmit}>
              <h2>
                {authMode === "login" ? "Login" : "Create Account"} as {activeRole}
              </h2>
              <input
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
              {authMode === "signup" && (
                <input
                  placeholder="Email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              )}
              <input
                placeholder="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button className="primary" disabled={loading}>
                {loading ? "Please wait..." : authMode === "login" ? "Login" : "Sign Up"}
              </button>
            </form>

            <button
              className="link-btn"
              onClick={() => setAuthMode((m) => (m === "login" ? "signup" : "login"))}
            >
              {authMode === "login"
                ? "Need an account? Sign up"
                : "Already have an account? Login"}
            </button>
          </AnimatedCard>
        ) : session.role === "DOCTOR" ? (
          <section className="dashboard-grid">
            <AnimatedCard id="doctor-add-patient" delay={0.08}>
              <h3>Add Patient (Direct Admit)</h3>
              <form className="form-grid" onSubmit={onDoctorAddPatient}>
                <input
                  placeholder="Name"
                  value={doctorPatientForm.name}
                  onChange={(e) => setDoctorPatientForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
                <input
                  placeholder="Age"
                  type="number"
                  min="0"
                  value={doctorPatientForm.age}
                  onChange={(e) => setDoctorPatientForm((p) => ({ ...p, age: e.target.value }))}
                  required
                />
                <input
                  placeholder="Disease"
                  value={doctorPatientForm.disease}
                  onChange={(e) => setDoctorPatientForm((p) => ({ ...p, disease: e.target.value }))}
                  required
                />
                <input
                  placeholder="Medicines"
                  value={doctorPatientForm.medicines}
                  onChange={(e) =>
                    setDoctorPatientForm((p) => ({ ...p, medicines: e.target.value }))
                  }
                  required
                />
                <button className="primary" disabled={loading}>Add Patient</button>
              </form>
            </AnimatedCard>

            <AnimatedCard id="doctor-pending" delay={0.12}>
              <div className="card-head">
                <h3>Pending Approvals</h3>
              </div>
              <div className="list-wrap">
                {pendingPatients.length === 0 ? (
                  <p className="muted">No pending requests.</p>
                ) : (
                  pendingPatients.map((p) => (
                    <article className="patient-row" key={getPatientId(p) || p.name}>
                      <div>
                        <strong>{p.name}</strong>
                        <small>
                          {p.disease} • Age {p.age}
                        </small>
                      </div>
                      <div className="row-actions">
                        <button className="ok" onClick={() => onDoctorApprove(p.id)}>
                          Approve
                        </button>
                        <button className="danger" onClick={() => onDoctorReject(p.id)}>
                          Reject
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </AnimatedCard>

            <AnimatedCard id="doctor-assign" delay={0.16}>
              <h3>Assign Admitted Patient</h3>
              <div className="field-group">
                <label>Nurse Username</label>
                <select
                  value={selectedNurse}
                  onChange={(e) => setSelectedNurse(e.target.value)}
                >
                  <option value="">Select nurse</option>
                  {nurses.map((n) => (
                    <option key={n.id || n.username} value={n.username}>
                      {n.username}
                    </option>
                  ))}
                </select>
              </div>
              <div className="list-wrap">
                {admittedPatients.length === 0 ? (
                  <p className="muted">No admitted patients available for assignment.</p>
                ) : (
                  admittedPatients.map((p) => (
                    <article className="patient-row" key={getPatientId(p) || p.name}>
                      <div>
                        <strong>{p.name}</strong>
                        <small>{p.disease}</small>
                      </div>
                      <button className="primary" onClick={() => onDoctorAssign(getPatientId(p))}>
                        Assign
                      </button>
                    </article>
                  ))
                )}
              </div>
            </AnimatedCard>

            <AnimatedCard id="doctor-all-patients" delay={0.2}>
              <h3>All Patients</h3>
              <div className="list-wrap">
                {patients.length === 0 ? (
                  <p className="muted">No patients found.</p>
                ) : (
                  patients.map((p) => (
                    <article className="patient-row" key={getPatientId(p) || p.name}>
                      <div>
                        <strong>{p.name}</strong>
                        <small>
                          {p.disease} • {p.assignedNurse || "Unassigned"}
                        </small>
                      </div>
                      <div className="row-actions">
                        <StatusBadge status={p.status} />
                        <button
                          className="secondary"
                          onClick={() => onDoctorDischarge(p)}
                          disabled={!canDoctorDischarge(p.status) || loading}
                        >
                          Discharge
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </AnimatedCard>

            <AnimatedCard id="doctor-by-nurse" delay={0.24}>
              <h3>Patients by Nurse</h3>
              <div className="field-group">
                <label>Select Nurse</label>
                <div className="inline-actions">
                  <select
                    value={selectedNurseFilter}
                    onChange={(e) => setSelectedNurseFilter(e.target.value)}
                  >
                    <option value="">Select nurse</option>
                    {nurses.map((n) => (
                      <option key={n.id || n.username} value={n.username}>
                        {n.username}
                      </option>
                    ))}
                  </select>
                  <button className="secondary" onClick={onDoctorFilterByNurse}>
                    Load
                  </button>
                </div>
              </div>
              <div className="list-wrap">
                {nurseFilteredPatients.length === 0 ? (
                  <p className="muted">Select and load a nurse to view assigned patients.</p>
                ) : (
                  nurseFilteredPatients.map((p) => (
                    <article className="patient-row" key={getPatientId(p) || p.name}>
                      <div>
                        <strong>{p.name}</strong>
                        <small>{p.disease}</small>
                      </div>
                      <StatusBadge status={p.status} />
                    </article>
                  ))
                )}
              </div>
            </AnimatedCard>
          </section>
        ) : (
          <section className="dashboard-grid">
            <AnimatedCard id="nurse-request-admission" delay={0.08}>
              <h3>Request New Admission</h3>
              <form className="form-grid" onSubmit={onNurseRequestAdmission}>
                <input
                  placeholder="Name"
                  value={nurseAdmissionForm.name}
                  onChange={(e) => setNurseAdmissionForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
                <input
                  placeholder="Age"
                  type="number"
                  min="0"
                  value={nurseAdmissionForm.age}
                  onChange={(e) => setNurseAdmissionForm((p) => ({ ...p, age: e.target.value }))}
                  required
                />
                <input
                  placeholder="Disease"
                  value={nurseAdmissionForm.disease}
                  onChange={(e) =>
                    setNurseAdmissionForm((p) => ({ ...p, disease: e.target.value }))
                  }
                  required
                />
                <input
                  placeholder="Medicines"
                  value={nurseAdmissionForm.medicines}
                  onChange={(e) =>
                    setNurseAdmissionForm((p) => ({ ...p, medicines: e.target.value }))
                  }
                  required
                />
                <button className="primary" disabled={loading}>Send Request</button>
              </form>
            </AnimatedCard>

            <AnimatedCard id="nurse-my-patients" delay={0.12}>
              <div className="card-head">
                <h3>My Assigned Patients</h3>
              </div>
              <div className="list-wrap">
                {myPatients.length === 0 ? (
                  <p className="muted">No patients assigned.</p>
                ) : (
                  myPatients.map((p) => (
                    <article className="patient-row" key={getPatientId(p) || p.name}>
                      <div>
                        <strong>{p.name}</strong>
                        <small>
                          {p.disease} • {p.medicines}
                        </small>
                      </div>
                      <div className="row-actions">
                        <StatusBadge status={p.status} />
                        <button className="secondary" onClick={() => onNurseRequestDischarge(getPatientId(p))}>
                          Request Discharge
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </AnimatedCard>

            <AnimatedCard id="nurse-shift-submit" delay={0.16}>
              <h3>Submit Shift Handover</h3>
              <form className="form-grid" onSubmit={onNurseSubmitShift}>
                <input value={session.username} readOnly disabled />
                <input
                  placeholder="Next Nurse Username"
                  value={shiftToNurse}
                  onChange={(e) => setShiftToNurse(e.target.value)}
                  required
                />
                <input
                  type="file"
                  accept="audio/*"
                  onChange={(e) => setShiftAudio(e.target.files?.[0] || null)}
                />
                <button className="primary" disabled={loading}>Submit Shift</button>
              </form>
            </AnimatedCard>

            <AnimatedCard id="nurse-shift-list" delay={0.2}>
              <h3>Shifts Assigned To Me</h3>
              <div className="list-wrap">
                {myShifts.length === 0 ? (
                  <p className="muted">No shift reports yet.</p>
                ) : (
                  myShifts.map((s) => (
                    <article className="shift-row" key={s.id}>
                      <div>
                        <strong>From: {s.fromNurse}</strong>
                        <small>{s.submittedAt || "Unknown time"}</small>
                      </div>
                      <p>{s.summary}</p>
                    </article>
                  ))
                )}
              </div>
            </AnimatedCard>
          </section>
        )}

        <AnimatePresence>
          {(notice || error) && (
            <motion.div
              className={error ? "toast error" : "toast ok"}
              key={error ? `err-${error}` : `ok-${notice}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
            >
              {error || notice}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

export default App;
