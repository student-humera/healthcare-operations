const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/auth");
const { requireRoles } = require("../middleware/roleCheck");
const {
  saveConsultationNotes,
  completeConsultation,
} = require("../controllers/appointmentController");

router.patch(
  "/:id/notes",
  authenticate,
  requireRoles("Duty Doctor"),
  saveConsultationNotes
);

router.patch(
  "/:id/complete",
  authenticate,
  requireRoles("Duty Doctor"),
  completeConsultation
);

module.exports = router;
