require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const authRoutes = require("./routes/auth");
const doctorRoutes = require("./routes/doctor");
const scheduleRoutes = require("./routes/schedule");
const triageRoutes = require("./routes/triage");
const queueRoutes = require("./routes/queue");
const appointmentRoutes = require("./routes/appointments");

const app = express();

const rawOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const allowedOrigins = rawOrigin
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS origin not allowed"), false);
    },
  })
);
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ status: "ok", service: "healthcare-operations-api" });
});

app.get("/api/v1/health", (req, res) => {
  res.json({ status: "ok", service: "healthcare-operations-api" });
});

app.use(async (req, res, next) => {
  try {
    await connectDB();
    return next();
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    return res.status(500).json({ message: "Database connection unavailable." });
  }
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/doctors", doctorRoutes);
app.use("/api/v1/schedule", scheduleRoutes);
app.use("/api/v1/triage", triageRoutes);
app.use("/api/v1/queue", queueRoutes);
app.use("/api/v1/appointments", appointmentRoutes);

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ message: "Invalid JSON request body." });
  }
  console.error("Unhandled server error:", err);
  return res.status(500).json({ message: "Internal server error." });
});

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server running on port ${PORT} (CORS origins: ${allowedOrigins.join(", ")})`);
      });
    })
    .catch((err) => {
      console.error("Failed to start server:", err.message);
      process.exit(1);
    });
}

module.exports = app;
