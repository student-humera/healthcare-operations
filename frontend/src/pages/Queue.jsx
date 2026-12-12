import React, { useCallback, useEffect, useState } from "react";
import { Lock, RefreshCw } from "lucide-react";
import { apiRequest } from "../services/api";
import PatientCard from "../components/PatientCard";

const COLUMNS = [
  { key: "Triage Pending", dotColor: "#ef4444" },
  { key: "Waiting Room", dotColor: "#3b82f6" },
  { key: "In Consultation", dotColor: "#22c55e" },
  { key: "Completed", dotColor: "#94a3b8" },
];

export default function Queue({ user }) {
  const [queueData, setQueueData] = useState({
    totalPatients: 0,
    counts: {},
    columns: {
      "Triage Pending": [],
      "Waiting Room": [],
      "In Consultation": [],
      Completed: [],
    },
  });
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const canManageQueue = user.role === "Triage Nurse" || user.role === "Clinic Admin";

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [qRes, dRes] = await Promise.all([
        apiRequest("/queue"),
        apiRequest("/doctors"),
      ]);
      setQueueData(qRes);
      setDoctors(dRes.doctors || []);
    } catch (err) {
      setError(err.message || "Failed to load patient queue.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleStatusChange = async (appointmentId, nextStatus, doctorId) => {
    setBusyId(appointmentId);
    setError("");
    setFeedback("");
    try {
      const res = await apiRequest(`/queue/${appointmentId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus, doctorId }),
      });
      setFeedback(res.message || "Queue updated.");
      await loadQueue();
    } catch (err) {
      setError(err.message || "Failed to update patient status.");
    } finally {
      setBusyId(null);
    }
  };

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
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "0.9rem", color: "#475569", fontWeight: 600 }}>
            Sorted by Priority: <code>(6 - ESI) × 100 + Wait Minutes</code>
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "0.92rem", fontWeight: 600, color: "#0f172a" }}>
            Total Patients: {queueData.totalPatients}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadQueue}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>{loading ? "Refreshing..." : "Refresh Queue"}</span>
          </button>
        </div>
      </div>

      {user.role === "Receptionist" && (
        <div
          className="alert"
          style={{
            background: "#eff6ff",
            border: "1px solid #bfdbfe",
            color: "#1e40af",
            marginBottom: "14px",
          }}
        >
          <Lock size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>
            Receptionist View: Clinical vitals and consultation notes are masked for patient privacy.
            Status transitions are managed by Triage Nurse or Clinic Admin.
          </span>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="alert alert-success" role="status">
          <span>{feedback}</span>
        </div>
      )}

      {loading && queueData.totalPatients === 0 ? (
        <div className="card" style={{ padding: "36px", textAlign: "center", color: "#64748b" }}>
          Loading patient queue...
        </div>
      ) : (
        <div className="queue-grid">
          {COLUMNS.map((col) => {
            const list = queueData.columns?.[col.key] || [];
            return (
              <div key={col.key} className="queue-column">
                <div className="queue-col-header">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                    <span
                      style={{
                        width: "10px",
                        height: "10px",
                        borderRadius: "50%",
                        backgroundColor: col.dotColor,
                        display: "inline-block",
                      }}
                    />
                    <span>{col.key}</span>
                  </span>
                  <span style={{ color: "#64748b", fontSize: "0.85rem" }}>({list.length})</span>
                </div>

                {list.length === 0 ? (
                  <div style={{ padding: "20px 8px", textAlign: "center", color: "#94a3b8", fontSize: "0.85rem" }}>
                    No patients in {col.key}
                  </div>
                ) : (
                  list.map((item) => (
                    <PatientCard
                      key={item._id}
                      item={item}
                      doctors={doctors}
                      canManageQueue={canManageQueue}
                      onStatusChange={handleStatusChange}
                      busyId={busyId}
                    />
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
