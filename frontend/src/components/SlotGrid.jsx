import React from "react";

const STATUS_CLASS = {
  Available: "slot-available",
  Booked: "slot-booked",
  Break: "slot-break",
  "Emergency Reserve": "slot-reserve",
};

export default function SlotGrid({
  doctors = [],
  timeSlots = [],
  selectedSlotId,
  onSelectSlot,
}) {
  // Group doctors by specialization preserving API order
  const groups = doctors.reduce((acc, doc) => {
    const spec = doc.specialization || "General";
    if (!acc[spec]) acc[spec] = [];
    acc[spec].push(doc);
    return acc;
  }, {});

  const specializations = Object.keys(groups);

  if (doctors.length === 0) {
    return (
      <div style={{ padding: "30px", textAlign: "center", color: "#64748b" }}>
        No doctors match the selected specialization.
      </div>
    );
  }

  return (
    <div>
      <div className="schedule-scroll">
        <table className="schedule-table">
          <thead>
            <tr>
              <th className="doc-col">Doctor</th>
              {timeSlots.map((ts) => (
                <th key={ts.startTime}>{ts.startTime}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {specializations.map((spec) => (
              <React.Fragment key={spec}>
                <tr className="spec-row">
                  <td colSpan={timeSlots.length + 1}>{spec}</td>
                </tr>
                {groups[spec].map((doctor) => {
                  const slotByTime = new Map(
                    (doctor.slots || []).map((s) => [s.startTime, s])
                  );
                  return (
                    <tr key={doctor._id}>
                      <td className="doc-name-cell">{doctor.name}</td>
                      {timeSlots.map((ts) => {
                        const slot = slotByTime.get(ts.startTime);
                        if (!slot) {
                          return <td key={ts.startTime} />;
                        }
                        const statusClass = STATUS_CLASS[slot.status] || "slot-available";
                        const isSelected = selectedSlotId === slot._id;
                        return (
                          <td key={slot._id}>
                            <button
                              type="button"
                              className={`slot-cell-btn ${statusClass} ${
                                isSelected ? "selected" : ""
                              }`}
                              title={`${doctor.name} • ${slot.startTime}-${slot.endTime} • ${slot.status}`}
                              aria-label={`${doctor.name} ${slot.startTime} ${slot.status}`}
                              onClick={() => onSelectSlot(doctor, slot)}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "18px",
          marginTop: "16px",
          paddingTop: "12px",
          borderTop: "1px solid #e2e8f0",
          fontSize: "0.82rem",
          color: "#475569",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span
            style={{
              width: "14px",
              height: "14px",
              borderRadius: "3px",
              background: "#86efac",
              border: "1px solid #4ade80",
              display: "inline-block",
            }}
          />
          Available
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span
            style={{
              width: "14px",
              height: "14px",
              borderRadius: "3px",
              background: "#fca5a5",
              border: "1px solid #f87171",
              display: "inline-block",
            }}
          />
          Booked
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span
            style={{
              width: "14px",
              height: "14px",
              borderRadius: "3px",
              background: "#cbd5e1",
              border: "1px solid #94a3b8",
              display: "inline-block",
            }}
          />
          On Break
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span
            style={{
              width: "14px",
              height: "14px",
              borderRadius: "3px",
              background: "#fde047",
              border: "1px solid #eab308",
              display: "inline-block",
            }}
          />
          Emergency Reserve
        </span>
      </div>
    </div>
  );
}
