const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/auth");
const { requireRoles, requireAssignedDoctor } = require("../middleware/roleCheck");
const {
  listDoctors,
  getDoctor,
  getDoctorQueue,
} = require("../controllers/doctorController");

router.get(
  "/",
  authenticate,
  requireRoles("Receptionist", "Triage Nurse", "Clinic Admin", "Duty Doctor"),
  listDoctors
);

router.get(
  "/:id",
  authenticate,
  requireRoles("Receptionist", "Triage Nurse", "Clinic Admin", "Duty Doctor"),
  getDoctor
);

router.get("/:id/queue", authenticate, requireAssignedDoctor, getDoctorQueue);

module.exports = router;
