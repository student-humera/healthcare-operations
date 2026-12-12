const requireRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication required." });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Access Denied: your role is not permitted to perform this action.",
      });
    }

    return next();
  };
};

const requireAssignedDoctor = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: "Authentication required." });
  }

  if (req.user.role !== "Duty Doctor") {
    return res.status(403).json({
      message: "Access Denied: only a Duty Doctor may access the Doctor Station.",
    });
  }

  const targetDoctorId = req.params.id;
  if (!req.user.doctorId || String(req.user.doctorId) !== String(targetDoctorId)) {
    return res.status(403).json({
      message: "Access Denied: you may only access your own assigned Doctor Station.",
    });
  }

  return next();
};

module.exports = {
  requireRoles,
  requireAssignedDoctor,
};
