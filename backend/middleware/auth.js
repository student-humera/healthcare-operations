const jwt = require("jsonwebtoken");
const User = require("../models/User");

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Authentication required. Missing bearer token." });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ message: "Authentication required. Empty token." });
    }

    const secret = process.env.JWT_SECRET || "healthcare_ops_dev_secret_change_in_production_2026";
    const decoded = jwt.verify(token, secret);

    const user = await User.findById(decoded.userId).select("-passwordHash").lean();
    if (!user) {
      return res.status(401).json({ message: "User account no longer exists." });
    }

    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired authentication token." });
  }
};

module.exports = authenticate;
