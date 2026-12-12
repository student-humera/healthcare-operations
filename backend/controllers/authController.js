const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { recordAudit } = require("../middleware/auditLog");

const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const passwordMatch = await bcrypt.compare(String(password), user.passwordHash);
    if (!passwordMatch) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const secret = process.env.JWT_SECRET || "healthcare_ops_dev_secret_change_in_production_2026";
    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role,
        doctorId: user.doctorId || null,
      },
      secret,
      { expiresIn: "12h" }
    );

    await recordAudit({
      actorUserId: user._id,
      action: "USER_LOGIN",
      resourceType: "User",
      resourceId: user._id,
      details: { role: user.role },
    });

    return res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        doctorId: user.doctorId || null,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "Internal server error during login." });
  }
};

const getMe = async (req, res) => {
  return res.json({ user: req.user });
};

module.exports = { login, getMe };
