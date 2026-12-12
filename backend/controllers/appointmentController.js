const Appointment = require("../models/Appointment");
const { recordAudit } = require("../middleware/auditLog");

const saveConsultationNotes = async (req, res) => {
  try {
    const { doctorNote } = req.body || {};
    if (typeof doctorNote !== "string") {
      return res.status(400).json({ message: "Consultation note must be text." });
    }
    if (doctorNote.length > 5000) {
      return res.status(400).json({ message: "Consultation note exceeds 5000 character limit." });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: "Appointment not found." });
    }

    if (
      !req.user.doctorId ||
      String(appointment.doctorId) !== String(req.user.doctorId)
    ) {
      return res.status(403).json({
        message: "Access Denied: you can only update notes for your own assigned patients.",
      });
    }

    appointment.doctorNote = doctorNote.trim();
    await appointment.save();

    await recordAudit({
      actorUserId: req.user._id,
      action: "SAVE_CONSULTATION_NOTES",
      resourceType: "Appointment",
      resourceId: appointment._id,
      details: { noteLength: appointment.doctorNote.length },
    });

    return res.json({
      message: "Consultation notes saved.",
      appointment: {
        _id: appointment._id,
        doctorNote: appointment.doctorNote,
        status: appointment.status,
      },
    });
  } catch (err) {
    console.error("Save consultation notes error:", err);
    return res.status(500).json({ message: "Failed to save consultation notes." });
  }
};

const completeConsultation = async (req, res) => {
  try {
    const { doctorNote } = req.body || {};
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: "Appointment not found." });
    }

    if (
      !req.user.doctorId ||
      String(appointment.doctorId) !== String(req.user.doctorId)
    ) {
      return res.status(403).json({
        message: "Access Denied: you can only complete consultations for your own assigned patients.",
      });
    }

    if (appointment.status === "Completed") {
      return res.status(400).json({ message: "Consultation is already completed." });
    }

    if (appointment.status !== "In Consultation") {
      return res.status(400).json({
        message: "Only a patient currently In Consultation can be completed/discharged.",
      });
    }

    if (typeof doctorNote === "string") {
      appointment.doctorNote = doctorNote.trim();
    }

    appointment.status = "Completed";
    await appointment.save();

    await recordAudit({
      actorUserId: req.user._id,
      action: "COMPLETE_CONSULTATION",
      resourceType: "Appointment",
      resourceId: appointment._id,
      details: { doctorId: appointment.doctorId },
    });

    return res.json({
      message: "Consultation completed and patient discharged.",
      appointment: {
        _id: appointment._id,
        status: appointment.status,
        doctorNote: appointment.doctorNote,
      },
    });
  } catch (err) {
    console.error("Complete consultation error:", err);
    return res.status(500).json({ message: "Failed to complete consultation." });
  }
};

module.exports = {
  saveConsultationNotes,
  completeConsultation,
};
