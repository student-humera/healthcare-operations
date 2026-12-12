const mongoose = require("mongoose");

const shiftSchema = new mongoose.Schema(
  {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"],
    },
    startTime: {
      type: String,
      required: true,
      default: "09:00",
    },
    endTime: {
      type: String,
      required: true,
      default: "17:00",
    },
  },
  { timestamps: true }
);

shiftSchema.index({ doctorId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("Shift", shiftSchema);
