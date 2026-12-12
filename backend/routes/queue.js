const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/auth");
const { requireRoles } = require("../middleware/roleCheck");
const { getQueue, updateQueueStatus } = require("../controllers/queueController");

router.get(
  "/",
  authenticate,
  requireRoles("Receptionist", "Triage Nurse", "Clinic Admin"),
  getQueue
);

router.patch(
  "/:id/status",
  authenticate,
  requireRoles("Triage Nurse", "Clinic Admin", "Duty Doctor"),
  updateQueueStatus
);

module.exports = router;
