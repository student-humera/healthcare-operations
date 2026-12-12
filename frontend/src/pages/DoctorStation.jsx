import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, RefreshCw, Save, ShieldAlert, UserCheck } from "lucide-react";
import { apiRequest } from "../services/api";
import { EsiBadge } from "../components/StatusBadge";

function computeAge(dob) {
  if (!dob) return "—";
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return "—";
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age;
}

export default function DoctorStation() {
  const { id } = useParams();
  const [station, setStation] = useState({
    doctor: null,
    currentPatient: null,
    upcomingQueue: [],
  });
  const [doctorNote, setDoctorNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadStation = useCallback(async () => {
    setLoading(true);
    setError("");
    setAccessDenied(false);
    try {
      const data = await apiRequest(`/doctors/${id}/queue`);
      setStation(data);
      setDoctorNote(data.currentPatient?.doctorNote || "");
    } catch (err) {
      if (err.status === 403) {
        setAccessDenied(true);
      }
      setError(err.message || "Failed to load Doctor Station.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadStation();
  }, [loadStation]);

  const handleSaveNote = async () => {
    if (!station.currentPatient) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiRequest(`/appointments/${station.currentPatient._id}/notes`, {
        method: "PATCH",
        body: JSON.stringify({ doctorNote }),
      });
      setSuccess(res.message || "Consultation notes saved.");
      await loadStation();
    } catch (err) {
      setError(err.message || "Failed to save consultation notes.");
    } finally {
      setBusy(false);
    }
  };

  const handleCallNext = async () => {
    const nextPatient = station.upcomingQueue?.[0];
    if (!nextPatient) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiRequest(`/queue/${nextPatient._id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "In Consultation" }),
      });
      setSuccess(res.message || "Called next patient into consultation.");
      await loadStation();
    } catch (err) {
      setError(err.message || "Failed to call next patient.");
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteConsultation = async () => {
    if (!station.currentPatient) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiRequest(`/appointments/${station.currentPatient._id}/complete`, {
        method: "PATCH",
        body: JSON.stringify({ doctorNote }),
      });
      setSuccess(res.message || "Consultation completed and patient discharged.");
      await loadStation();
    } catch (err) {
      setError(err.message || "Failed to complete consultation.");
    } finally {
      setBusy(false);
    }
  };

  if (accessDenied) {
    return (
      <div className="card" style={{ maxWidth: "560px", margin: "30px auto", textAlign: "center", padding: "32px" }}>
        <ShieldAlert size={40} color="#dc2626" style={{ marginBottom: "10px" }} />
        <h2 style={{ margin: "0 0 8px", color: "#991b1b" }}>Access Denied</h2>
        <p style={{ margin: 0, color: "#475569" }}>{error}</p>
      </div>
    );
  }

  const current = station.currentPatient;
  const upcoming = station.upcomingQueue || [];

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          marginBottom: "16px",
        }}
      >
        <div style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
          {station.doctor
            ? `${station.doctor.name} | ${station.doctor.specialization}`
            : "Doctor Station"}
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={loadStation}
          disabled={loading || busy}
        >
          <RefreshCw size={15} />
          <span>{loading ? "Refreshing..." : "Refresh Station"}</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success" role="status">
          <span>{success}</span>
        </div>
      )}

      <div className="station-grid">
        <div className="card">
          <h3 style={{ margin: "0 0 14px", fontSize: "1rem", color: "#0f172a" }}>
            Current Patient
          </h3>

          {!current ? (
            <div style={{ padding: "28px 14px", textAlign: "center", color: "#64748b", background: "#f8fafc", borderRadius: "8px" }}>
              <p style={{ margin: "0 0 12px" }}>No patient is currently in consultation.</p>
              {upcoming.length > 0 && (
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={handleCallNext}
                  disabled={busy}
                >
                  <UserCheck size={16} />
                  <span>Call Next Patient ({upcoming[0].patient?.fullName})</span>
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px 14px",
                  background: "#f8fafc",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <div style={{ fontSize: "1.08rem", fontWeight: 700, color: "#0f172a" }}>
                    {current.patient?.fullName}
                  </div>
                  <div style={{ fontSize: "0.84rem", color: "#64748b", marginTop: "2px" }}>
                    {computeAge(current.patient?.dob)} years • {current.patient?.gender} •{" "}
                    {current.patient?.mrn}
                  </div>
                </div>
                <EsiBadge level={current.esiLevel} variant="pill" />
              </div>

              <div>
                <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "#334155", marginBottom: "8px" }}>
                  Vitals
                </div>
                {current.vitals ? (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(5, minmax(85px, 1fr))",
                      gap: "8px",
                    }}
                  >
                    <div style={{ background: "#f8fafc", padding: "8px 10px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: "0.72rem", color: "#64748b" }}>HR</div>
                      <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>{current.vitals.heartRate} bpm</div>
                    </div>
                    <div style={{ background: "#f8fafc", padding: "8px 10px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: "0.72rem", color: "#64748b" }}>BP</div>
                      <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>
                        {current.vitals.sysBP}/{current.vitals.diaBP}
                      </div>
                    </div>
                    <div style={{ background: "#f8fafc", padding: "8px 10px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: "0.72rem", color: "#64748b" }}>Temp</div>
                      <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>{current.vitals.temp}°C</div>
                    </div>
                    <div style={{ background: "#f8fafc", padding: "8px 10px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: "0.72rem", color: "#64748b" }}>SpO2</div>
                      <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>{current.vitals.o2Sat}%</div>
                    </div>
                    <div style={{ background: "#f8fafc", padding: "8px 10px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: "0.72rem", color: "#64748b" }}>RR</div>
                      <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>{current.vitals.respiratoryRate} bpm</div>
                    </div>
                  </div>
                ) : (
                  <div style={{ color: "#64748b", fontSize: "0.85rem" }}>No vitals recorded.</div>
                )}

                {Array.isArray(current.vitalWarnings) && current.vitalWarnings.length > 0 && (
                  <div className="alert alert-warning" style={{ marginTop: "10px", marginBottom: 0 }}>
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
                    <span>{current.vitalWarnings.map((w) => w.message).join(" • ")}</span>
                  </div>
                )}
              </div>

              <div>
                <div className="form-label">Intake Note</div>
                <div
                  style={{
                    padding: "10px 12px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "7px",
                    fontSize: "0.88rem",
                    color: "#334155",
                  }}
                >
                  {current.intakeNote || "No intake note provided."}
                </div>
              </div>

              <div>
                <label className="form-label" htmlFor="doctor-diagnosis-note">
                  Diagnosis / Consultation Notes
                </label>
                <textarea
                  id="doctor-diagnosis-note"
                  rows={4}
                  className="form-textarea"
                  value={doctorNote}
                  onChange={(e) => setDoctorNote(e.target.value)}
                  placeholder="Enter diagnosis, clinical findings, treatment plan..."
                />
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "space-between" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveNote}
                  disabled={busy}
                >
                  <Save size={15} />
                  <span>{busy ? "Saving..." : "Save Note"}</span>
                </button>

                <button
                  type="button"
                  className="btn btn-success"
                  onClick={handleCompleteConsultation}
                  disabled={busy}
                >
                  <CheckCircle2 size={15} />
                  <span>Complete Consultation</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <h3 style={{ margin: 0, fontSize: "1rem", color: "#0f172a" }}>
              Upcoming Queue (Priority Order)
            </h3>
            <span style={{ fontSize: "0.82rem", color: "#64748b" }}>
              {upcoming.length} waiting
            </span>
          </div>

          {upcoming.length === 0 ? (
            <div style={{ padding: "24px", textAlign: "center", color: "#94a3b8", fontSize: "0.88rem" }}>
              No assigned patients waiting in queue.
            </div>
          ) : (
            <div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #e2e8f0", color: "#64748b", textAlign: "left" }}>
                    <th style={{ padding: "8px 6px" }}>#</th>
                    <th style={{ padding: "8px 6px" }}>Patient</th>
                    <th style={{ padding: "8px 6px" }}>ESI</th>
                    <th style={{ padding: "8px 6px" }}>Wait</th>
                    <th style={{ padding: "8px 6px" }}>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {upcoming.map((item, idx) => (
                    <tr key={item._id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "10px 6px", fontWeight: 600, color: "#64748b" }}>{idx + 1}</td>
                      <td style={{ padding: "10px 6px", fontWeight: 600, color: "#0f172a" }}>
                        {item.patient?.fullName}
                        <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 400 }}>
                          {item.status}
                        </div>
                      </td>
                      <td style={{ padding: "10px 6px" }}>
                        <EsiBadge level={item.esiLevel} variant="circle" />
                      </td>
                      <td style={{ padding: "10px 6px", color: "#475569" }}>{item.waitTimeMinutes}m</td>
                      <td style={{ padding: "10px 6px", fontWeight: 600, color: "#0f172a" }}>
                        {item.priorityScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ marginTop: "14px", display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={handleCallNext}
                  disabled={busy || Boolean(current)}
                  title={
                    current
                      ? "Complete the current consultation before calling the next patient"
                      : "Call the highest-priority waiting patient"
                  }
                >
                  <UserCheck size={15} />
                  <span>Call Next Patient</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
