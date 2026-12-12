const AuditLog = require("../models/AuditLog");

async function recordAudit({ actorUserId, action, resourceType, resourceId = null, details = {} }) {
  try {
    if (!actorUserId) return null;
    return await AuditLog.create({
      actorUserId,
      action,
      resourceType,
      resourceId,
      details,
      timestamp: new Date(),
    });
  } catch (err) {
    console.error("AuditLog write failed:", err.message);
    return null;
  }
}

module.exports = { recordAudit };
