const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");
const Vitals = require("../models/Vitals");
const {
  computeWaitTimeMinutes,
  computePriorityScore,
  evaluateVitalWarnings,
  getEsiMeta,
  sortQueueItems,
} = require("../services/priorityEngine");

const listDoctors = async (req, res) => {
  try {
    if (req.user.role === "Duty Doctor") {
      if (!req.user.doctorId) {
        return res.json({ doctors: [] });
      }
      const doc = await Doctor.findById(req.user.doctorId).lean();
      return res.json({ doctors: doc ? [doc] : [] });
    }

    const filter = {};
    if (req.query.specialization && req.query.specialization !== "All") {
      filter.specialization = req.query.specialization;
    }

    const doctors = await Doctor.find(filter).sort({ specialization: 1, name: 1 }).lean();
    return res.json({ doctors });
  } catch (err) {
    console.error("List doctors error:", err);
    return res.status(500).json({ message: "Failed to load doctors." });
  }
};

const getDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id).lean();
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found." });
    }

    if (
      req.user.role === "Duty Doctor" &&
      String(req.user.doctorId) !== String(doctor._id)
    ) {
      return res.status(403).json({
        message: "Access Denied: you may only view your own Doctor Station.",
      });
    }

    return res.json({ doctor });
  } catch (err) {
    console.error("Get doctor error:", err);
    return res.status(400).json({ message: "Invalid doctor identifier." });
  }
};

const getDoctorQueue = async (req, res) => {
  try {
    const doctorId = req.params.id;
    const doctor = await Doctor.findById(doctorId).lean();
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found." });
    }

    const appointments = await Appointment.find({
      doctorId,
      status: { $in: ["Triage Pending", "Waiting Room", "In Consultation"] },
    })
      .populate("patientId", "mrn fullName dob gender")
      .populate("doctorId", "name specialization")
      .populate("slotId", "date startTime endTime status")
      .lean();

    const appointmentIds = appointments.map((a) => a._id);
    const vitalsList = await Vitals.find({ appointmentId: { $in: appointmentIds } })
      .sort({ recordedAt: -1 })
      .lean();

    const vitalsByAppt = new Map();
    for (const v of vitalsList) {
      const key = String(v.appointmentId);
      if (!vitalsByAppt.has(key)) {
        vitalsByAppt.set(key, v);
      }
    }

    const now = new Date();
    const enriched = appointments.map((appt) => {
      const vitals = vitalsByAppt.get(String(appt._id)) || null;
      const waitTimeMinutes = computeWaitTimeMinutes(appt.createdAt, now);
      const priorityScore = computePriorityScore(appt.esiLevel, waitTimeMinutes);
      const vitalWarnings = evaluateVitalWarnings(vitals);
      return {
        _id: appt._id,
        patient: appt.patientId,
        doctor: appt.doctorId,
        slot: appt.slotId,
        esiLevel: appt.esiLevel,
        esiMeta: getEsiMeta(appt.esiLevel),
        status: appt.status,
        intakeNote: appt.intakeNote,
        doctorNote: appt.doctorNote,
        createdAt: appt.createdAt,
        waitTimeMinutes,
        priorityScore,
        vitals,
        vitalWarnings,
      };
    });

    const inConsultationList = sortQueueItems(
      enriched.filter((item) => item.status === "In Consultation")
    );
    const currentPatient = inConsultationList[0] || null;

    const upcomingQueue = sortQueueItems(
      enriched.filter(
        (item) => item.status === "Waiting Room" || item.status === "Triage Pending"
      )
    );

    return res.json({
      doctor,
      currentPatient,
      upcomingQueue,
    });
  } catch (err) {
    console.error("Get doctor queue error:", err);
    return res.status(500).json({ message: "Failed to load doctor queue." });
  }
};

module.exports = {
  listDoctors,
  getDoctor,
  getDoctorQueue,
};
