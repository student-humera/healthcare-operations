const Appointment = require("../models/Appointment");
const Vitals = require("../models/Vitals");
const Doctor = require("../models/Doctor");
const {
  computeWaitTimeMinutes,
  computePriorityScore,
  evaluateVitalWarnings,
  getEsiMeta,
  sortQueueItems,
} = require("../services/priorityEngine");
const { maskQueueListForRole, maskAppointmentForRole } = require("../middleware/privacyMasking");
const { recordAudit } = require("../middleware/auditLog");

const ALLOWED_TRANSITIONS = {
  "Triage Pending": ["Waiting Room", "In Consultation"],
  "Waiting Room": ["In Consultation"],
  "In Consultation": ["Completed"],
  Completed: [],
};

const getQueue = async (req, res) => {
  try {
    const appointments = await Appointment.find()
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
      const waitTimeMinutes =
        appt.status === "Completed"
          ? computeWaitTimeMinutes(appt.createdAt, now)
          : computeWaitTimeMinutes(appt.createdAt, now);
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

    const sorted = sortQueueItems(enriched);
    const masked = maskQueueListForRole(sorted, req.user.role);

    const columns = {
      "Triage Pending": masked.filter((i) => i.status === "Triage Pending"),
      "Waiting Room": masked.filter((i) => i.status === "Waiting Room"),
      "In Consultation": masked.filter((i) => i.status === "In Consultation"),
      Completed: masked.filter((i) => i.status === "Completed"),
    };

    const counts = {
      "Triage Pending": columns["Triage Pending"].length,
      "Waiting Room": columns["Waiting Room"].length,
      "In Consultation": columns["In Consultation"].length,
      Completed: columns.Completed.length,
    };

    return res.json({
      totalPatients: masked.length,
      counts,
      items: masked,
      columns,
    });
  } catch (err) {
    console.error("Get queue error:", err);
    return res.status(500).json({ message: "Failed to load patient queue." });
  }
};

const updateQueueStatus = async (req, res) => {
  try {
    const { status, doctorId } = req.body || {};
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({ message: "Queue entry not found." });
    }

    // Duty Doctor may only advance status for their own assigned patients
    if (req.user.role === "Duty Doctor") {
      if (
        !req.user.doctorId ||
        String(appointment.doctorId) !== String(req.user.doctorId)
      ) {
        return res.status(403).json({
          message: "Access Denied: you can only manage patients assigned to your station.",
        });
      }
      if (doctorId && String(doctorId) !== String(req.user.doctorId)) {
        return res.status(403).json({
          message: "Access Denied: doctors cannot reassign patients to other doctors.",
        });
      }
    }

    const nextStatus = status || appointment.status;
    if (status && status !== appointment.status) {
      const allowed = ALLOWED_TRANSITIONS[appointment.status] || [];
      if (!allowed.includes(status)) {
        return res.status(400).json({
          message: `Invalid status transition from '${appointment.status}' to '${status}'. Allowed: ${
            allowed.length ? allowed.join(", ") : "none"
          }.`,
        });
      }
    }

    let resolvedDoctorId = appointment.doctorId;
    if (doctorId !== undefined) {
      if (doctorId === null || doctorId === "") {
        resolvedDoctorId = null;
      } else {
        const doc = await Doctor.findById(doctorId).lean();
        if (!doc) {
          return res.status(404).json({ message: "Assigned doctor not found." });
        }
        resolvedDoctorId = doc._id;
      }
    }

    if (nextStatus === "In Consultation" && !resolvedDoctorId) {
      return res.status(400).json({
        message: "An assigned doctor is required before moving a patient to In Consultation.",
      });
    }

    if (nextStatus === "In Consultation" && resolvedDoctorId) {
      const existingActive = await Appointment.findOne({
        _id: { $ne: appointment._id },
        doctorId: resolvedDoctorId,
        status: "In Consultation",
      }).lean();

      if (existingActive) {
        return res.status(409).json({
          message:
            "This doctor already has a patient currently In Consultation. Complete that consultation first.",
        });
      }
    }

    const previousStatus = appointment.status;
    appointment.status = nextStatus;
    appointment.doctorId = resolvedDoctorId;
    await appointment.save();

    const populated = await Appointment.findById(appointment._id)
      .populate("patientId", "mrn fullName dob gender")
      .populate("doctorId", "name specialization")
      .populate("slotId", "date startTime endTime status")
      .lean();

    await recordAudit({
      actorUserId: req.user._id,
      action: "UPDATE_QUEUE_STATUS",
      resourceType: "Appointment",
      resourceId: appointment._id,
      details: {
        fromStatus: previousStatus,
        toStatus: nextStatus,
        doctorId: resolvedDoctorId,
      },
    });

    const formatted = {
      _id: populated._id,
      patient: populated.patientId,
      doctor: populated.doctorId,
      slot: populated.slotId,
      esiLevel: populated.esiLevel,
      esiMeta: getEsiMeta(populated.esiLevel),
      status: populated.status,
      intakeNote: populated.intakeNote,
      doctorNote: populated.doctorNote,
      createdAt: populated.createdAt,
      waitTimeMinutes: computeWaitTimeMinutes(populated.createdAt),
      priorityScore: computePriorityScore(
        populated.esiLevel,
        computeWaitTimeMinutes(populated.createdAt)
      ),
    };

    return res.json({
      message: `Patient moved to ${populated.status}.`,
      appointment: maskAppointmentForRole(formatted, req.user.role),
    });
  } catch (err) {
    console.error("Update queue status error:", err);
    return res.status(500).json({ message: "Failed to update queue status." });
  }
};

module.exports = {
  getQueue,
  updateQueueStatus,
};
