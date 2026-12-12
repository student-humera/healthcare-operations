const Doctor = require("../models/Doctor");
const Shift = require("../models/Shift");
const Slot = require("../models/Slot");

const TIME_SLOTS = [
  { startTime: "09:00", endTime: "09:30" },
  { startTime: "09:30", endTime: "10:00" },
  { startTime: "10:00", endTime: "10:30" },
  { startTime: "10:30", endTime: "11:00" },
  { startTime: "11:00", endTime: "11:30" },
  { startTime: "11:30", endTime: "12:00" },
  { startTime: "12:00", endTime: "12:30" },
  { startTime: "12:30", endTime: "13:00" },
  { startTime: "13:00", endTime: "13:30" },
  { startTime: "13:30", endTime: "14:00" },
  { startTime: "14:00", endTime: "14:30" },
  { startTime: "14:30", endTime: "15:00" },
  { startTime: "15:00", endTime: "15:30" },
  { startTime: "15:30", endTime: "16:00" },
  { startTime: "16:00", endTime: "16:30" },
  { startTime: "16:30", endTime: "17:00" },
];

class ConflictError extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 409;
  }
}

class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 404;
  }
}

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 400;
  }
}

async function ensureScheduleForDate(date) {
  const doctors = await Doctor.find().sort({ specialization: 1, name: 1 }).lean();

  for (const doctor of doctors) {
    const shift = await Shift.findOneAndUpdate(
      { doctorId: doctor._id, date },
      {
        $setOnInsert: {
          doctorId: doctor._id,
          date,
          startTime: "09:00",
          endTime: "17:00",
        },
      },
      { upsert: true, new: true }
    );

    const ops = TIME_SLOTS.map((ts) => ({
      updateOne: {
        filter: { doctorId: doctor._id, date, startTime: ts.startTime },
        update: {
          $setOnInsert: {
            doctorId: doctor._id,
            shiftId: shift._id,
            date,
            startTime: ts.startTime,
            endTime: ts.endTime,
            status: "Available",
            appointmentId: null,
          },
        },
        upsert: true,
      },
    }));

    if (ops.length > 0) {
      await Slot.bulkWrite(ops);
    }
  }

  return doctors;
}

/**
 * Atomically books an Available slot (or Emergency Reserve when emergencyOverride is true).
 * Throws ConflictError (409) if the slot is already Booked or otherwise unavailable.
 */
async function bookSlot({ slotId, doctorId, date, startTime, appointmentId = null, emergencyOverride = false }) {
  const allowedStatuses = emergencyOverride
    ? ["Available", "Emergency Reserve"]
    : ["Available"];

  let query;
  if (slotId) {
    query = { _id: slotId, status: { $in: allowedStatuses } };
  } else if (doctorId && date && startTime) {
    await ensureScheduleForDate(date);
    query = { doctorId, date, startTime, status: { $in: allowedStatuses } };
  } else {
    throw new ValidationError("Provide slotId or (doctorId, date, startTime) to book a slot.");
  }

  const updated = await Slot.findOneAndUpdate(
    query,
    {
      $set: {
        status: "Booked",
        appointmentId: appointmentId || null,
      },
    },
    { new: true }
  ).populate("doctorId", "name specialization");

  if (updated) {
    return updated;
  }

  const existing = slotId
    ? await Slot.findById(slotId)
    : await Slot.findOne({ doctorId, date, startTime });

  if (!existing) {
    throw new NotFoundError("Schedule slot not found.");
  }

  throw new ConflictError(
    `Slot ${existing.startTime}-${existing.endTime} is already ${existing.status} and cannot be double-booked.`
  );
}

async function updateSlotStatus({ slotId, status }) {
  if (!Slot.SLOT_STATUSES.includes(status)) {
    throw new ValidationError(`Invalid slot status. Must be one of: ${Slot.SLOT_STATUSES.join(", ")}`);
  }

  const existing = await Slot.findById(slotId);
  if (!existing) {
    throw new NotFoundError("Slot not found.");
  }

  if (status === "Booked" && existing.status === "Booked") {
    throw new ConflictError("Slot is already Booked.");
  }

  const updateFields = { status };
  if (status !== "Booked") {
    updateFields.appointmentId = null;
  }

  const updated = await Slot.findByIdAndUpdate(
    slotId,
    { $set: updateFields },
    { new: true }
  ).populate("doctorId", "name specialization");

  return updated;
}

module.exports = {
  TIME_SLOTS,
  ConflictError,
  NotFoundError,
  ValidationError,
  ensureScheduleForDate,
  bookSlot,
  updateSlotStatus,
};
