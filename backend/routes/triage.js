const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/auth");
const { requireRoles } = require("../middleware/roleCheck");
const { createTriageIntake } = require("../controllers/triageController");

router.post(
  "/intake",
  authenticate,
  requireRoles("Receptionist", "Triage Nurse", "Clinic Admin"),
  createTriageIntake
);

module.exports = router;
