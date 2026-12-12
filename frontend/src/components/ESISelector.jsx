import React from "react";
import { AlertOctagon, AlertTriangle } from "lucide-react";

const ESI_OPTIONS = [
  {
    level: 1,
    title: "Critical Emergency",
    subtitle: "ESI Level 1 — Immediate Resuscitation",
    color: "#dc2626",
    bg: "#fef2f2",
    border: "#fca5a5",
  },
  {
    level: 2,
    title: "High Urgency",
    subtitle: "ESI Level 2 — Severe",
    color: "#ea580c",
    bg: "#fff7ed",
    border: "#fdba74",
  },
  {
    level: 3,
    title: "Moderate Urgency",
    subtitle: "ESI Level 3 — Urgent",
    color: "#ca8a04",
    bg: "#fefce8",
    border: "#fde047",
  },
  {
    level: 4,
    title: "Low Urgency",
    subtitle: "ESI Level 4 — Less Urgent",
    color: "#16a34a",
    bg: "#f0fdf4",
    border: "#86efac",
  },
  {
    level: 5,
    title: "Routine",
    subtitle: "ESI Level 5 — Non-Urgent",
    color: "#475569",
    bg: "#f8fafc",
    border: "#cbd5e1",
  },
];

export default function ESISelector({ value, onChange }) {
  const active = ESI_OPTIONS.find((opt) => opt.level === Number(value)) || ESI_OPTIONS[2];

  return (
    <div>
      <h3 style={{ margin: "0 0 10px", fontSize: "1rem", color: "#0f172a" }}>ESI Level</h3>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "8px", marginBottom: "12px" }}>
        {ESI_OPTIONS.map((opt) => {
          const isSelected = Number(value) === opt.level;
          return (
            <button
              key={opt.level}
              type="button"
              onClick={() => onChange(opt.level)}
              style={{
                padding: "10px 6px",
                borderRadius: "8px",
                border: isSelected ? `2px solid ${opt.color}` : "1px solid #cbd5e1",
                backgroundColor: isSelected ? opt.color : "#ffffff",
                color: isSelected ? "#ffffff" : "#0f172a",
                fontWeight: 700,
                fontSize: "1rem",
                cursor: "pointer",
              }}
              aria-pressed={isSelected}
            >
              {opt.level}
            </button>
          );
        })}
      </div>

      <div
        style={{
          padding: "11px 14px",
          borderRadius: "8px",
          backgroundColor: active.bg,
          border: `1px solid ${active.border}`,
          color: active.color,
          display: "flex",
          alignItems: "center",
          gap: "10px",
        }}
      >
        {active.level === 1 ? <AlertOctagon size={20} /> : <AlertTriangle size={18} />}
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{active.title}</div>
          <div style={{ fontSize: "0.8rem" }}>{active.subtitle}</div>
        </div>
      </div>

      {Number(value) === 1 && (
        <div className="alert alert-emergency" style={{ marginTop: "10px", marginBottom: 0 }}>
          <AlertOctagon size={18} style={{ flexShrink: 0, marginTop: "2px" }} />
          <div>
            ESI 1 Emergency Workflow: Submitting will trigger an immediate emergency alert,
            bypass Triage Pending directly into Waiting Room at top priority, and allocate an
            Emergency Reserve slot if available.
          </div>
        </div>
      )}
    </div>
  );
}
