import React, { useState } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { EsiBadge } from "./StatusBadge";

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

function formatArrivalTime(createdAt) {
  if (!createdAt) return "";
  return new Date(createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatWait(mins) {
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m`;
  }
  return `${mins}m`;
}

const NEXT_STATUS_MAP = {
  "Triage Pending": { next: "Waiting Room", label: "Move to Waiting Room" },
  "Waiting Room": { next: "In Consultation", label: "Send to Consultation" },
  "In Consultation": { next: "Completed", label: "Mark Completed" },
  Completed: null,
};

export default function PatientCard({
  item,
  doctors = [],
  canManageQueue,
  onStatusChange,
  busyId,
}) {
  const [selectedDoctorId, setSelectedDoctorId] = useState(item.doctor?._id || "");
  const nextAction = NEXT_STATUS_MAP[item.status];
  const isBusy = busyId === item._id;

  const handleAdvance = () => {
    if (!nextAction) return;
    onStatusChange(item._id, nextAction.next, selectedDoctorId || null);
  };

  const handleDoctorAssign = (e) => {
    const docId = e.target.value;
    setSelectedDoctorId(docId);
    onStatusChange(item._id, item.status, docId || null);
  };

  return (
    <div
      className="patient-card"
      style={
        item.esiLevel === 1 && item.status !== "Completed"
          ? { borderLeft: "4px solid #dc2626" }
          : undefined
      }
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "#0f172a" }}>
            {item.patient?.fullName || "Unknown Patient"}
          </div>
          <div style={{ fontSize: "0.78rem", color: "#64748b", marginTop: "2px" }}>
            {computeAge(item.patient?.dob)} yrs • {formatArrivalTime(item.createdAt)} • {item.patient?.mrn}
          </div>
        </div>
        <EsiBadge level={item.esiLevel} variant="circle" />
      </div>

      <div style={{ fontSize: "0.8rem", color: "#475569", marginTop: "8px" }}>
        Wait: <strong>{formatWait(item.waitTimeMinutes)}</strong> • ESI {item.esiLevel} • Score:{" "}
        <strong>{item.priorityScore}</strong>
      </div>

      <div style={{ fontSize: "0.82rem", color: "#1e293b", marginTop: "4px", fontWeight: 500 }}>
        Doctor: {item.doctor?.name || <span style={{ color: "#94a3b8" }}>Unassigned</span>}
      </div>

      {Array.isArray(item.vitalWarnings) && item.vitalWarnings.length > 0 && (
        <div
          style={{
            marginTop: "8px",
            padding: "4px 8px",
            borderRadius: "6px",
            background: "#fff7ed",
            border: "1px solid #fed7aa",
            color: "#c2410c",
            fontSize: "0.75rem",
            display: "flex",
            alignItems: "center",
            gap: "5px",
          }}
        >
          <AlertTriangle size={13} style={{ flexShrink: 0 }} />
          <span>{item.vitalWarnings[0].message}</span>
        </div>
      )}

      {canManageQueue && item.status !== "Completed" && (
        <div style={{ marginTop: "10px", paddingTop: "8px", borderTop: "1px solid #f1f5f9", display: "flex", flexDirection: "column", gap: "6px" }}>
          <select
            className="form-select"
            style={{ fontSize: "0.78rem", padding: "5px 8px" }}
            value={selectedDoctorId}
            onChange={handleDoctorAssign}
            disabled={isBusy}
            aria-label={`Assign doctor for ${item.patient?.fullName}`}
          >
            <option value="">-- Unassigned Doctor --</option>
            {doctors.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name} ({d.specialization})
              </option>
            ))}
          </select>

          {nextAction && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleAdvance}
              disabled={isBusy}
              style={{ width: "100%" }}
            >
              <span>{isBusy ? "Updating..." : nextAction.label}</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
