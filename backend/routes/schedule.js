const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/auth");
const { requireRoles } = require("../middleware/roleCheck");
const {
  getSchedule,
  postBookSlot,
  patchSlotStatus,
} = require("../controllers/scheduleController");

router.get(
  "/",
  authenticate,
  requireRoles("Receptionist", "Triage Nurse", "Clinic Admin"),
  getSchedule
);

router.post(
  "/slot",
  authenticate,
  requireRoles("Receptionist", "Clinic Admin"),
  postBookSlot
);

router.patch(
  "/slot/:id",
  authenticate,
  requireRoles("Clinic Admin"),
  patchSlotStatus
);

module.exports = router;
