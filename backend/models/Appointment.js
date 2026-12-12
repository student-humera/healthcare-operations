const mongoose = require("mongoose");

const APPOINTMENT_STATUSES = [
  "Triage Pending",
  "Waiting Room",
  "In Consultation",
  "Completed",
];

const appointmentSchema = new mongoose.Schema({
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Patient",
    required: true,
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Doctor",
    default: null,
  },
  slotId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Slot",
    default: null,
  },
  esiLevel: {
    type: Number,
    required: true,
    min: [1, "ESI level must be between 1 and 5"],
    max: [5, "ESI level must be between 1 and 5"],
  },
  status: {
    type: String,
    enum: APPOINTMENT_STATUSES,
    default: "Triage Pending",
  },
  intakeNote: {
    type: String,
    default: "",
    trim: true,
  },
  doctorNote: {
    type: String,
    default: "",
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Appointment", appointmentSchema);
module.exports.APPOINTMENT_STATUSES = APPOINTMENT_STATUSES;
