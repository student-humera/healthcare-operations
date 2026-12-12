import React from "react";

const ESI_COLORS = {
  1: { bg: "#dc2626", text: "#ffffff", softBg: "#fef2f2", softText: "#b91c1c" },
  2: { bg: "#f97316", text: "#ffffff", softBg: "#fff7ed", softText: "#c2410c" },
  3: { bg: "#eab308", text: "#ffffff", softBg: "#fefce8", softText: "#a16207" },
  4: { bg: "#22c55e", text: "#ffffff", softBg: "#f0fdf4", softText: "#15803d" },
  5: { bg: "#64748b", text: "#ffffff", softBg: "#f1f5f9", softText: "#475569" },
};

const QUEUE_STATUS_STYLES = {
  "Triage Pending": { bg: "#fee2e2", text: "#b91c1c" },
  "Waiting Room": { bg: "#dbeafe", text: "#1d4ed8" },
  "In Consultation": { bg: "#dcfce7", text: "#15803d" },
  Completed: { bg: "#e2e8f0", text: "#475569" },
};

const SLOT_STATUS_STYLES = {
  Available: { bg: "#dcfce7", text: "#15803d" },
  Booked: { bg: "#fee2e2", text: "#b91c1c" },
  Break: { bg: "#e2e8f0", text: "#475569" },
  "Emergency Reserve": { bg: "#fef08a", text: "#a16207" },
};

export function EsiBadge({ level, variant = "circle" }) {
  const palette = ESI_COLORS[Number(level)] || ESI_COLORS[3];
  if (variant === "circle") {
    return (
      <span
        className="esi-circle"
        style={{ backgroundColor: palette.bg, color: palette.text }}
        title={`ESI Level ${level}`}
      >
        {level}
      </span>
    );
  }
  return (
    <span
      className="badge"
      style={{ backgroundColor: palette.softBg, color: palette.softText }}
    >
      ESI {level}
    </span>
  );
}

export default function StatusBadge({ status, type = "queue" }) {
  const map = type === "slot" ? SLOT_STATUS_STYLES : QUEUE_STATUS_STYLES;
  const style = map[status] || { bg: "#e2e8f0", text: "#334155" };
  return (
    <span className="badge" style={{ backgroundColor: style.bg, color: style.text }}>
      {status}
    </span>
  );
}
