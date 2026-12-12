import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertOctagon, AlertTriangle, CheckCircle2 } from "lucide-react";
import { apiRequest } from "../services/api";
import VitalForm, { evaluateClientVitalWarnings } from "../components/VitalForm";
import ESISelector from "../components/ESISelector";

const INITIAL_PATIENT = {
  fullName: "",
  age: "",
  gender: "Male",
};

const INITIAL_VITALS = {
  heartRate: "",
  sysBP: "",
  diaBP: "",
  o2Sat: "",
  temp: "",
  respiratoryRate: "",
};

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function Triage() {
  const navigate = useNavigate();
  const [patient, setPatient] = useState(INITIAL_PATIENT);
  const [vitals, setVitals] = useState(INITIAL_VITALS);
  const [esiLevel, setEsiLevel] = useState(2);
  const [intakeNote, setIntakeNote] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [slotId, setSlotId] = useState("");

  const [doctors, setDoctors] = useState([]);
  const [scheduleDoctors, setScheduleDoctors] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    const loadRefs = async () => {
      try {
        const [docRes, schedRes] = await Promise.all([
          apiRequest("/doctors"),
          apiRequest(`/schedule?date=${getTodayDateString()}`),
        ]);
        if (!active) return;
        setDoctors(docRes.doctors || []);
        setScheduleDoctors(schedRes.doctors || []);
      } catch {
        // Non-blocking: triage intake can still be submitted without pre-assigning a doctor
      }
    };
    loadRefs();
    return () => {
      active = false;
    };
  }, []);

  const vitalWarnings = evaluateClientVitalWarnings(vitals);

  const selectedDocSchedule = scheduleDoctors.find((d) => d._id === doctorId);
  const availableSlotsForDoctor = (selectedDocSchedule?.slots || []).filter(
    (s) => s.status === "Available" || (Number(esiLevel) === 1 && s.status === "Emergency Reserve")
  );

  const handleReset = () => {
    setPatient(INITIAL_PATIENT);
    setVitals(INITIAL_VITALS);
    setEsiLevel(2);
    setIntakeNote("");
    setDoctorId("");
    setSlotId("");
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);

    if (Number(vitals.diaBP) >= Number(vitals.sysBP)) {
      setError("Systolic BP must be greater than Diastolic BP.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        fullName: patient.fullName.trim(),
        age: Number(patient.age),
        gender: patient.gender,
        heartRate: Number(vitals.heartRate),
        sysBP: Number(vitals.sysBP),
        diaBP: Number(vitals.diaBP),
        o2Sat: Number(vitals.o2Sat),
        temp: Number(vitals.temp),
        respiratoryRate: Number(vitals.respiratoryRate),
        esiLevel: Number(esiLevel),
        intakeNote: intakeNote.trim(),
        doctorId: doctorId || null,
        slotId: slotId || null,
      };

      const res = await apiRequest("/triage/intake", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setResult(res);
      handleReset();
    } catch (err) {
      setError(err.message || "Failed to submit patient triage intake.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      {error && (
        <div className="alert alert-error" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div
          className={result.emergencyAlert ? "alert alert-emergency" : "alert alert-success"}
          role="status"
          style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
            {result.emergencyAlert ? (
              <AlertOctagon size={20} style={{ flexShrink: 0, marginTop: "2px" }} />
            ) : (
              <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: "2px" }} />
            )}
            <div>
              <div>{result.message}</div>
              {result.emergencyAction && (
                <div style={{ fontSize: "0.84rem", marginTop: "3px" }}>{result.emergencyAction}</div>
              )}
              <div style={{ fontSize: "0.82rem", marginTop: "3px", fontWeight: 500 }}>
                Patient: {result.appointment?.patient?.fullName} ({result.appointment?.patient?.mrn}) •
                Status: {result.appointment?.status} • Priority Score: {result.appointment?.priorityScore}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => navigate("/queue")}
          >
            View Queue
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="triage-grid">
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div>
              <h3 style={{ margin: "0 0 12px", fontSize: "1rem", color: "#0f172a" }}>
                Patient Information
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "12px" }}>
                <div>
                  <label className="form-label" htmlFor="patient-name">
                    Full Name
                  </label>
                  <input
                    id="patient-name"
                    type="text"
                    className="form-input"
                    value={patient.fullName}
                    onChange={(e) => setPatient({ ...patient, fullName: e.target.value })}
                    placeholder="e.g. John Doe"
                    required
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="patient-age">
                    Age
                  </label>
                  <input
                    id="patient-age"
                    type="number"
                    min="0"
                    max="130"
                    className="form-input"
                    value={patient.age}
                    onChange={(e) => setPatient({ ...patient, age: e.target.value })}
                    placeholder="45"
                    required
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="patient-gender">
                    Gender
                  </label>
                  <select
                    id="patient-gender"
                    className="form-select"
                    value={patient.gender}
                    onChange={(e) => setPatient({ ...patient, gender: e.target.value })}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </div>

            <VitalForm vitals={vitals} onChange={setVitals} />

            <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: "16px" }}>
              <h3 style={{ margin: "0 0 10px", fontSize: "0.95rem", color: "#0f172a" }}>
                Doctor &amp; Slot Assignment (Optional)
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label className="form-label" htmlFor="triage-doctor">
                    Assign Doctor
                  </label>
                  <select
                    id="triage-doctor"
                    className="form-select"
                    value={doctorId}
                    onChange={(e) => {
                      setDoctorId(e.target.value);
                      setSlotId("");
                    }}
                  >
                    <option value="">-- Assign Later in Queue --</option>
                    {doctors.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.specialization})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="form-label" htmlFor="triage-slot">
                    Allocate Today&apos;s Slot
                  </label>
                  <select
                    id="triage-slot"
                    className="form-select"
                    value={slotId}
                    onChange={(e) => setSlotId(e.target.value)}
                    disabled={!doctorId}
                  >
                    <option value="">-- No Slot Reserved --</option>
                    {availableSlotsForDoctor.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.startTime} - {s.endTime} ({s.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <ESISelector value={esiLevel} onChange={setEsiLevel} />

            {vitalWarnings.length > 0 && (
              <div className="alert alert-warning" style={{ marginBottom: 0, flexDirection: "column", gap: "4px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700 }}>
                  <AlertTriangle size={16} />
                  <span>Vital Sign Warnings</span>
                </div>
                <ul style={{ margin: "2px 0 0 18px", padding: 0, fontSize: "0.84rem" }}>
                  {vitalWarnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <label className="form-label" htmlFor="intake-note">
                Intake Note
              </label>
              <textarea
                id="intake-note"
                rows={4}
                className="form-textarea"
                value={intakeNote}
                onChange={(e) => setIntakeNote(e.target.value)}
                placeholder="Chief complaint, onset, allergies, and triage observations..."
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleReset}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={Number(esiLevel) === 1 ? "btn btn-danger" : "btn btn-primary"}
                disabled={submitting}
              >
                {submitting
                  ? "Submitting..."
                  : Number(esiLevel) === 1
                  ? "Submit ESI 1 Emergency Intake"
                  : "Submit Intake"}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
