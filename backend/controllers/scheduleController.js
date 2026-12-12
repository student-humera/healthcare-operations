const Shift = require("../models/Shift");
const Slot = require("../models/Slot");
const {
  TIME_SLOTS,
  ConflictError,
  NotFoundError,
  ValidationError,
  ensureScheduleForDate,
  bookSlot,
  updateSlotStatus,
} = require("../services/bookingService");
const { recordAudit } = require("../middleware/auditLog");

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const getSchedule = async (req, res) => {
  try {
    const date = req.query.date ? String(req.query.date).trim() : getTodayDateString();
    if (!DATE_REGEX.test(date)) {
      return res.status(400).json({ message: "Invalid date format. Use YYYY-MM-DD." });
    }

    const specializationFilter = req.query.specialization
      ? String(req.query.specialization).trim()
      : "All";

    const allDoctors = await ensureScheduleForDate(date);
    const specializations = Array.from(
      new Set(allDoctors.map((d) => d.specialization))
    ).sort();

    const doctors =
      specializationFilter && specializationFilter !== "All"
        ? allDoctors.filter((d) => d.specialization === specializationFilter)
        : allDoctors;

    const doctorIds = doctors.map((d) => d._id);

    const [shifts, slots] = await Promise.all([
      Shift.find({ date, doctorId: { $in: doctorIds } }).lean(),
      Slot.find({ date, doctorId: { $in: doctorIds } })
        .sort({ startTime: 1 })
        .lean(),
    ]);

    const shiftByDoc = new Map(shifts.map((s) => [String(s.doctorId), s]));
    const slotsByDoc = new Map();
    for (const slot of slots) {
      const key = String(slot.doctorId);
      if (!slotsByDoc.has(key)) slotsByDoc.set(key, []);
      slotsByDoc.get(key).push(slot);
    }

    const scheduleDoctors = doctors.map((doc) => ({
      ...doc,
      shift: shiftByDoc.get(String(doc._id)) || null,
      slots: slotsByDoc.get(String(doc._id)) || [],
    }));

    return res.json({
      date,
      timeSlots: TIME_SLOTS,
      specializations,
      doctors: scheduleDoctors,
    });
  } catch (err) {
    console.error("Get schedule error:", err);
    return res.status(500).json({ message: "Failed to load schedule." });
  }
};

const postBookSlot = async (req, res) => {
  try {
    const { slotId, doctorId, date, startTime, appointmentId } = req.body || {};

    const booked = await bookSlot({
      slotId,
      doctorId,
      date,
      startTime,
      appointmentId: appointmentId || null,
    });

    await recordAudit({
      actorUserId: req.user._id,
      action: "BOOK_SLOT",
      resourceType: "Slot",
      resourceId: booked._id,
      details: {
        doctorId: booked.doctorId?._id || booked.doctorId,
        date: booked.date,
        startTime: booked.startTime,
      },
    });

    return res.status(200).json({
      message: `Slot ${booked.startTime}-${booked.endTime} booked successfully.`,
      slot: booked,
    });
  } catch (err) {
    if (err instanceof ConflictError || err instanceof NotFoundError || err instanceof ValidationError) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error("Book slot error:", err);
    return res.status(500).json({ message: "Failed to book slot." });
  }
};

const patchSlotStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!status) {
      return res.status(400).json({ message: "Target slot status is required." });
    }

    const updated = await updateSlotStatus({
      slotId: req.params.id,
      status,
    });

    await recordAudit({
      actorUserId: req.user._id,
      action: "UPDATE_SLOT_STATUS",
      resourceType: "Slot",
      resourceId: updated._id,
      details: {
        status: updated.status,
        date: updated.date,
        startTime: updated.startTime,
      },
    });

    return res.json({
      message: `Slot updated to ${updated.status}.`,
      slot: updated,
    });
  } catch (err) {
    if (err instanceof ConflictError || err instanceof NotFoundError || err instanceof ValidationError) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error("Update slot status error:", err);
    return res.status(500).json({ message: "Failed to update slot status." });
  }
};

module.exports = {
  getSchedule,
  postBookSlot,
  patchSlotStatus,
};
