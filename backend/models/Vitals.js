const mongoose = require("mongoose");

const vitalsSchema = new mongoose.Schema({
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Patient",
    required: true,
  },
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Appointment",
    default: null,
  },
  heartRate: {
    type: Number,
    required: true,
    min: [20, "Heart rate must be at least 20 bpm"],
    max: [260, "Heart rate must be at most 260 bpm"],
  },
  sysBP: {
    type: Number,
    required: true,
    min: [40, "Systolic BP must be at least 40 mmHg"],
    max: [300, "Systolic BP must be at most 300 mmHg"],
  },
  diaBP: {
    type: Number,
    required: true,
    min: [20, "Diastolic BP must be at least 20 mmHg"],
    max: [200, "Diastolic BP must be at most 200 mmHg"],
  },
  o2Sat: {
    type: Number,
    required: true,
    min: [40, "O2 saturation must be at least 40%"],
    max: [100, "O2 saturation cannot exceed 100%"],
  },
  temp: {
    type: Number,
    required: true,
    min: [30, "Temperature must be at least 30°C"],
    max: [45, "Temperature must be at most 45°C"],
  },
  respiratoryRate: {
    type: Number,
    required: true,
    min: [4, "Respiratory rate must be at least 4 bpm"],
    max: [80, "Respiratory rate must be at most 80 bpm"],
  },
  recordedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Vitals", vitalsSchema);
