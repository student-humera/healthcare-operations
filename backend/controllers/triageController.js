const Patient = require("../models/Patient");
const Vitals = require("../models/Vitals");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const Slot = require("../models/Slot");
const {
  ConflictError,
  NotFoundError,
  ValidationError,
  ensureScheduleForDate,
  bookSlot,
} = require("../services/bookingService");
const {
  evaluateVitalWarnings,
  getEsiMeta,
  computePriorityScore,
} = require("../services/priorityEngine");
const { recordAudit } = require("../middleware/auditLog");

function generateMrn() {
  const rand = Math.floor(10000 + Math.random() * 90000);
  const suffix = String(Date.now()).slice(-4);
  return `MRN-${suffix}${rand}`;
}

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function resolveDob({ dob, age }) {
  if (dob) {
    const parsed = new Date(dob);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  if (age !== undefined && age !== null && age !== "") {
    const numericAge = Number(age);
    if (!Number.isNaN(numericAge) && numericAge >= 0 && numericAge <= 130) {
      const now = new Date();
      return new Date(now.getFullYear() - Math.floor(numericAge), 0, 1);
    }
  }
  return null;
}

const createTriageIntake = async (req, res) => {
  try {
    const {
      fullName,
      dob,
      age,
      gender,
      mrn,
      heartRate,
      sysBP,
      diaBP,
      o2Sat,
      temp,
      respiratoryRate,
      esiLevel,
      intakeNote = "",
      doctorId = null,
      slotId = null,
    } = req.body || {};

    if (!fullName || !String(fullName).trim()) {
      return res.status(400).json({ message: "Patient full name is required." });
    }

    const resolvedDob = resolveDob({ dob, age });
    if (!resolvedDob) {
      return res.status(400).json({ message: "Valid patient age or date of birth is required." });
    }

    if (!["Male", "Female", "Other"].includes(gender)) {
      return res.status(400).json({ message: "Gender must be Male, Female, or Other." });
    }

    const numericEsi = Number(esiLevel);
    if (!Number.isInteger(numericEsi) || numericEsi < 1 || numericEsi > 5) {
      return res.status(400).json({ message: "ESI level must be an integer between 1 and 5." });
    }

    const vitalsPayload = {
      heartRate: Number(heartRate),
      sysBP: Number(sysBP),
      diaBP: Number(diaBP),
      o2Sat: Number(o2Sat),
      temp: Number(temp),
      respiratoryRate: Number(respiratoryRate),
    };

    for (const [key, val] of Object.entries(vitalsPayload)) {
      if (Number.isNaN(val)) {
        return res.status(400).json({ message: `Vital sign '${key}' must be a valid number.` });
      }
    }

    if (vitalsPayload.diaBP >= vitalsPayload.sysBP) {
      return res.status(400).json({
        message: "Systolic BP must be greater than Diastolic BP.",
      });
    }

    let resolvedDoctorId = doctorId || null;
    if (resolvedDoctorId) {
      const doctorExists = await Doctor.findById(resolvedDoctorId).lean();
      if (!doctorExists) {
        return res.status(404).json({ message: "Selected doctor not found." });
      }
    }

    // Pre-book requested slot atomically before creating clinical records to avoid double booking
    let bookedSlot = null;
    if (slotId) {
      bookedSlot = await bookSlot({
        slotId,
        emergencyOverride: numericEsi === 1,
      });
      resolvedDoctorId = bookedSlot.doctorId._id || bookedSlot.doctorId;
    }

    // ESI 1 emergency workflow: fast-track to Waiting Room and allocate an Emergency Reserve slot if available
    let emergencyAction = null;
    let initialStatus = "Triage Pending";
    if (numericEsi === 1) {
      initialStatus = "Waiting Room";
      if (!bookedSlot) {
        const today = getTodayDateString();
        await ensureScheduleForDate(today);
        const reserveQuery = {
          date: today,
          status: "Emergency Reserve",
        };
        if (resolvedDoctorId) {
          reserveQuery.doctorId = resolvedDoctorId;
        }
        const reserveSlot = await Slot.findOneAndUpdate(
          reserveQuery,
          { $set: { status: "Booked" } },
          { new: true }
        );
        if (reserveSlot) {
          bookedSlot = reserveSlot;
          resolvedDoctorId = reserveSlot.doctorId;
          emergencyAction = `ESI 1 Emergency Workflow: Fast-tracked to Waiting Room and allocated Emergency Reserve slot (${reserveSlot.startTime}-${reserveSlot.endTime}).`;
        } else {
          emergencyAction =
            "ESI 1 Emergency Workflow: Fast-tracked directly to Waiting Room at highest queue priority.";
        }
      } else {
        emergencyAction =
          "ESI 1 Emergency Workflow: Fast-tracked directly to Waiting Room with reserved slot.";
      }
    }

    const patient = await Patient.create({
      mrn: mrn && String(mrn).trim() ? String(mrn).trim() : generateMrn(),
      fullName: String(fullName).trim(),
      dob: resolvedDob,
      gender,
    });

    const appointment = await Appointment.create({
      patientId: patient._id,
      doctorId: resolvedDoctorId,
      slotId: bookedSlot ? bookedSlot._id : null,
      esiLevel: numericEsi,
      status: initialStatus,
      intakeNote: String(intakeNote || "").trim(),
      doctorNote: "",
      createdAt: new Date(),
    });

    if (bookedSlot) {
      await Slot.findByIdAndUpdate(bookedSlot._id, {
        $set: { appointmentId: appointment._id },
      });
    }

    let vitals;
    try {
      vitals = await Vitals.create({
        patientId: patient._id,
        appointmentId: appointment._id,
        ...vitalsPayload,
        recordedAt: new Date(),
      });
    } catch (vitalsErr) {
      // Roll back appointment/patient/slot if Mongoose range validation fails on vitals
      await Appointment.findByIdAndDelete(appointment._id);
      await Patient.findByIdAndDelete(patient._id);
      if (bookedSlot) {
        await Slot.findByIdAndUpdate(bookedSlot._id, {
          $set: { status: "Available", appointmentId: null },
        });
      }
      return res.status(400).json({ message: vitalsErr.message });
    }

    const vitalWarnings = evaluateVitalWarnings(vitals);
    const esiMeta = getEsiMeta(numericEsi);

    await recordAudit({
      actorUserId: req.user._id,
      action: numericEsi === 1 ? "ESI1_EMERGENCY_INTAKE" : "TRIAGE_INTAKE",
      resourceType: "Appointment",
      resourceId: appointment._id,
      details: {
        patientMrn: patient.mrn,
        esiLevel: numericEsi,
        status: initialStatus,
        warningCount: vitalWarnings.length,
      },
    });

    return res.status(201).json({
      message:
        numericEsi === 1
          ? "EMERGENCY ALERT (ESI 1): Patient fast-tracked to priority queue."
          : "Patient intake and vitals recorded successfully.",
      emergencyAlert: numericEsi === 1,
      emergencyAction,
      appointment: {
        _id: appointment._id,
        patient,
        doctorId: resolvedDoctorId,
        slotId: bookedSlot ? bookedSlot._id : null,
        esiLevel: appointment.esiLevel,
        esiMeta,
        status: appointment.status,
        intakeNote: appointment.intakeNote,
        createdAt: appointment.createdAt,
        priorityScore: computePriorityScore(numericEsi, 0),
        vitals,
        vitalWarnings,
      },
    });
  } catch (err) {
    if (err instanceof ConflictError || err instanceof NotFoundError || err instanceof ValidationError) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error("Create triage intake error:", err);
    return res.status(500).json({ message: "Failed to submit triage intake." });
  }
};

module.exports = { createTriageIntake };
