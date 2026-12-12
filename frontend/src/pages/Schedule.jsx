import React, { useCallback, useEffect, useState } from "react";
import { Calendar, RefreshCw, ShieldAlert } from "lucide-react";
import { apiRequest } from "../services/api";
import SlotGrid from "../components/SlotGrid";
import StatusBadge from "../components/StatusBadge";

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const SLOT_STATUS_OPTIONS = ["Available", "Booked", "Break", "Emergency Reserve"];

export default function Schedule({ user }) {
  const [date, setDate] = useState(getTodayDateString());
  const [specialization, setSpecialization] = useState("All");
  const [scheduleData, setScheduleData] = useState({
    date: "",
    timeSlots: [],
    specializations: [],
    doctors: [],
  });
  const [selected, setSelected] = useState(null); // { doctor, slot }
  const [targetStatus, setTargetStatus] = useState("Available");
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canBookSlot = user.role === "Receptionist" || user.role === "Clinic Admin";
  const canManageShifts = user.role === "Clinic Admin";

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ date });
      if (specialization !== "All") {
        params.set("specialization", specialization);
      }
      const data = await apiRequest(`/schedule?${params.toString()}`);
      setScheduleData(data);

      // Keep selected slot synced if still visible
      setSelected((prev) => {
        if (!prev) return null;
        for (const doc of data.doctors || []) {
          const found = (doc.slots || []).find((s) => s._id === prev.slot._id);
          if (found) {
            setTargetStatus(found.status);
            return { doctor: doc, slot: found };
          }
        }
        return null;
      });
    } catch (err) {
      setError(err.message || "Failed to load doctor schedule.");
    } finally {
      setLoading(false);
    }
  }, [date, specialization]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const handleSelectSlot = (doctor, slot) => {
    setSelected({ doctor, slot });
    setTargetStatus(slot.status);
    setError("");
    setSuccess("");
  };

  const handleBookSlot = async () => {
    if (!selected) return;
    setActionBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiRequest("/schedule/slot", {
        method: "POST",
        body: JSON.stringify({ slotId: selected.slot._id }),
      });
      setSuccess(res.message || "Slot booked successfully.");
      await loadSchedule();
    } catch (err) {
      setError(err.message || "Unable to book slot.");
      await loadSchedule();
    } finally {
      setActionBusy(false);
    }
  };

  const handleUpdateSlotStatus = async () => {
    if (!selected) return;
    setActionBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiRequest(`/schedule/slot/${selected.slot._id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: targetStatus }),
      });
      setSuccess(res.message || "Slot status updated.");
      await loadSchedule();
    } catch (err) {
      setError(err.message || "Unable to update slot status.");
      await loadSchedule();
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: "18px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: "14px",
            marginBottom: "18px",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-end" }}>
            <div>
              <label className="form-label" htmlFor="schedule-date">
                Date
              </label>
              <div style={{ position: "relative" }}>
                <Calendar
                  size={15}
                  style={{
                    position: "absolute",
                    left: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#64748b",
                    pointerEvents: "none",
                  }}
                />
                <input
                  id="schedule-date"
                  type="date"
                  className="form-input"
                  style={{ paddingLeft: "32px", width: "175px" }}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="schedule-spec">
                Specialization
              </label>
              <select
                id="schedule-spec"
                className="form-select"
                style={{ width: "210px" }}
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
              >
                <option value="All">All Specializations</option>
                {(scheduleData.specializations || []).map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadSchedule}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>{loading ? "Loading..." : "Refresh Schedule"}</span>
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: "2px" }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="alert alert-success" role="status">
            <span>{success}</span>
          </div>
        )}

        {loading && scheduleData.doctors.length === 0 ? (
          <div style={{ padding: "32px", textAlign: "center", color: "#64748b" }}>
            Loading doctor shifts and 30-minute availability slots...
          </div>
        ) : (
          <SlotGrid
            doctors={scheduleData.doctors}
            timeSlots={scheduleData.timeSlots}
            selectedSlotId={selected?.slot?._id}
            onSelectSlot={handleSelectSlot}
          />
        )}
      </div>

      {selected && (
        <div className="card">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "14px",
            }}
          >
            <div>
              <div style={{ fontSize: "0.78rem", color: "#64748b", fontWeight: 600 }}>
                SELECTED SLOT
              </div>
              <div style={{ fontSize: "1rem", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                {selected.doctor.name} ({selected.doctor.specialization}) • {selected.slot.startTime} –{" "}
                {selected.slot.endTime}
              </div>
              <div style={{ marginTop: "6px" }}>
                Current Status: <StatusBadge status={selected.slot.status} type="slot" />
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
              {canBookSlot && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleBookSlot}
                  disabled={actionBusy}
                >
                  {actionBusy ? "Processing..." : "Book This Slot"}
                </button>
              )}

              {canManageShifts && (
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <select
                    className="form-select"
                    style={{ width: "180px" }}
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value)}
                    aria-label="Change slot status"
                  >
                    {SLOT_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleUpdateSlotStatus}
                    disabled={actionBusy}
                  >
                    Update Slot Status
                  </button>
                </div>
              )}

              {!canBookSlot && !canManageShifts && (
                <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
                  View-only access: only Receptionists or Clinic Admins may book or modify slots.
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
