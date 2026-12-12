require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Doctor = require("./models/Doctor");
const Shift = require("./models/Shift");
const Slot = require("./models/Slot");
const Patient = require("./models/Patient");
const Vitals = require("./models/Vitals");
const Appointment = require("./models/Appointment");
const User = require("./models/User");
const AuditLog = require("./models/AuditLog");
const { ensureScheduleForDate } = require("./services/bookingService");

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function dobFromAge(age) {
  const now = new Date();
  return new Date(now.getFullYear() - age, 3, 15);
}

function minutesAgo(mins) {
  return new Date(Date.now() - mins * 60000);
}

async function runSeed() {
  await connectDB();

  await Promise.all([
    Doctor.syncIndexes(),
    Shift.syncIndexes(),
    Slot.syncIndexes(),
    Patient.syncIndexes(),
    Vitals.syncIndexes(),
    Appointment.syncIndexes(),
    User.syncIndexes(),
    AuditLog.syncIndexes(),
  ]);

  await Promise.all([
    AuditLog.deleteMany({}),
    Vitals.deleteMany({}),
    Appointment.deleteMany({}),
    Patient.deleteMany({}),
    Slot.deleteMany({}),
    Shift.deleteMany({}),
    User.deleteMany({}),
    Doctor.deleteMany({}),
  ]);

  const doctors = await Doctor.insertMany([
    { name: "Dr. Smith", specialization: "Cardiology" },
    { name: "Dr. Johnson", specialization: "Cardiology" },
    { name: "Dr. Williams", specialization: "Cardiology" },
    { name: "Dr. Brown", specialization: "General Medicine" },
    { name: "Dr. Lee", specialization: "General Medicine" },
    { name: "Dr. Patel", specialization: "General Medicine" },
    { name: "Dr. Garcia", specialization: "Pediatrics" },
    { name: "Dr. Martinez", specialization: "Pediatrics" },
  ]);

  const doctorByName = new Map(doctors.map((d) => [d.name, d]));
  const passwordHash = await bcrypt.hash("Pass1234!", 10);

  const users = await User.insertMany([
    {
      name: "Claire Adams",
      email: "receptionist@clinic.local",
      passwordHash,
      role: "Receptionist",
      doctorId: null,
    },
    {
      name: "Nurse Maya Lin",
      email: "triage@clinic.local",
      passwordHash,
      role: "Triage Nurse",
      doctorId: null,
    },
    {
      name: "Dr. Sarah Johnson",
      email: "doctor@clinic.local",
      passwordHash,
      role: "Duty Doctor",
      doctorId: doctorByName.get("Dr. Johnson")._id,
    },
    {
      name: "Dr. Robert Smith",
      email: "smith@clinic.local",
      passwordHash,
      role: "Duty Doctor",
      doctorId: doctorByName.get("Dr. Smith")._id,
    },
    {
      name: "Admin Jordan Cole",
      email: "admin@clinic.local",
      passwordHash,
      role: "Clinic Admin",
      doctorId: null,
    },
  ]);

  const today = getTodayDateString();
  await ensureScheduleForDate(today);

  // Set realistic initial slot states for today matching the Shift Availability view
  const slotPatterns = [
    { doc: "Dr. Smith", times: { "10:30": "Booked", "12:00": "Emergency Reserve", "12:30": "Emergency Reserve", "13:00": "Emergency Reserve", "13:30": "Emergency Reserve", "15:00": "Break" } },
    { doc: "Dr. Johnson", times: { "11:30": "Booked", "12:00": "Emergency Reserve", "12:30": "Break", "13:00": "Break", "14:00": "Booked" } },
    { doc: "Dr. Williams", times: { "10:00": "Break", "12:00": "Emergency Reserve", "15:30": "Booked" } },
    { doc: "Dr. Brown", times: { "10:00": "Break", "12:30": "Booked", "13:00": "Break", "13:30": "Break" } },
    { doc: "Dr. Lee", times: { "11:00": "Booked", "12:00": "Emergency Reserve", "12:30": "Emergency Reserve", "13:00": "Emergency Reserve", "15:30": "Emergency Reserve", "16:00": "Emergency Reserve" } },
    { doc: "Dr. Patel", times: { "09:30": "Break", "12:00": "Break", "12:30": "Break", "15:00": "Emergency Reserve" } },
    { doc: "Dr. Garcia", times: { "10:00": "Booked", "10:30": "Booked", "11:00": "Booked", "11:30": "Booked", "12:00": "Emergency Reserve" } },
    { doc: "Dr. Martinez", times: { "11:30": "Break", "12:30": "Booked", "13:00": "Booked", "14:30": "Booked", "15:00": "Booked" } },
  ];

  for (const pattern of slotPatterns) {
    const doc = doctorByName.get(pattern.doc);
    for (const [startTime, status] of Object.entries(pattern.times)) {
      await Slot.findOneAndUpdate(
        { doctorId: doc._id, date: today, startTime },
        { $set: { status } }
      );
    }
  }

  // Fictional walk-in patients and vitals
  const sampleCases = [
    {
      mrn: "MRN-001234",
      fullName: "John Doe",
      age: 45,
      gender: "Male",
      doctor: "Dr. Johnson",
      esiLevel: 2,
      status: "In Consultation",
      waitMins: 42,
      intakeNote: "Severe abdominal pain, started 2 hours ago. Diaphoretic on arrival.",
      doctorNote: "Evaluating for acute biliary colic vs appendicitis. Ordered CBC and abdominal ultrasound.",
      vitals: { heartRate: 110, sysBP: 135, diaBP: 85, o2Sat: 98, temp: 38.2, respiratoryRate: 22 },
    },
    {
      mrn: "MRN-001235",
      fullName: "Sarah Miller",
      age: 32,
      gender: "Female",
      doctor: "Dr. Johnson",
      esiLevel: 2,
      status: "Waiting Room",
      waitMins: 45,
      intakeNote: "Palpitations and mild chest tightness since morning.",
      doctorNote: "",
      vitals: { heartRate: 118, sysBP: 142, diaBP: 92, o2Sat: 97, temp: 37.1, respiratoryRate: 20 },
    },
    {
      mrn: "MRN-001236",
      fullName: "Michael Brown",
      age: 56,
      gender: "Male",
      doctor: "Dr. Patel",
      esiLevel: 3,
      status: "Triage Pending",
      waitMins: 20,
      intakeNote: "Persistent dry cough and mild fever for 3 days.",
      doctorNote: "",
      vitals: { heartRate: 88, sysBP: 128, diaBP: 82, o2Sat: 96, temp: 38.1, respiratoryRate: 19 },
    },
    {
      mrn: "MRN-001237",
      fullName: "Ashley Taylor",
      age: 24,
      gender: "Female",
      doctor: "Dr. Smith",
      esiLevel: 3,
      status: "Waiting Room",
      waitMins: 40,
      intakeNote: "Dizziness after standing, episode of near-syncope.",
      doctorNote: "",
      vitals: { heartRate: 96, sysBP: 108, diaBP: 70, o2Sat: 99, temp: 36.8, respiratoryRate: 17 },
    },
    {
      mrn: "MRN-001238",
      fullName: "Olivia Martin",
      age: 29,
      gender: "Female",
      doctor: "Dr. Patel",
      esiLevel: 2,
      status: "In Consultation",
      waitMins: 70,
      intakeNote: "Acute migraine with visual aura and nausea.",
      doctorNote: "Administering IV hydration and antiemetic.",
      vitals: { heartRate: 84, sysBP: 132, diaBP: 84, o2Sat: 99, temp: 36.9, respiratoryRate: 16 },
    },
    {
      mrn: "MRN-001239",
      fullName: "Emily Davis",
      age: 28,
      gender: "Female",
      doctor: null,
      esiLevel: 4,
      status: "Triage Pending",
      waitMins: 15,
      intakeNote: "Minor ankle sprain from jogging, able to bear partial weight.",
      doctorNote: "",
      vitals: { heartRate: 76, sysBP: 118, diaBP: 74, o2Sat: 99, temp: 36.7, respiratoryRate: 15 },
    },
    {
      mrn: "MRN-001240",
      fullName: "James Anderson",
      age: 42,
      gender: "Male",
      doctor: "Dr. Johnson",
      esiLevel: 3,
      status: "Waiting Room",
      waitMins: 25,
      intakeNote: "Intermittent chest discomfort after exertion.",
      doctorNote: "",
      vitals: { heartRate: 92, sysBP: 138, diaBP: 88, o2Sat: 98, temp: 37.0, respiratoryRate: 18 },
    },
    {
      mrn: "MRN-001241",
      fullName: "Isabella Clark",
      age: 21,
      gender: "Female",
      doctor: "Dr. Brown",
      esiLevel: 4,
      status: "Completed",
      waitMins: 80,
      intakeNote: "Sore throat and mild nasal congestion.",
      doctorNote: "Rapid strep negative. Advised supportive care and hydration.",
      vitals: { heartRate: 78, sysBP: 114, diaBP: 72, o2Sat: 99, temp: 37.3, respiratoryRate: 16 },
    },
    {
      mrn: "MRN-001242",
      fullName: "Daniel Wilson",
      age: 67,
      gender: "Male",
      doctor: "Dr. Garcia",
      esiLevel: 3,
      status: "Triage Pending",
      waitMins: 10,
      intakeNote: "Shortness of breath on stairs, history of mild asthma.",
      doctorNote: "",
      vitals: { heartRate: 98, sysBP: 136, diaBP: 84, o2Sat: 94, temp: 37.2, respiratoryRate: 21 },
    },
    {
      mrn: "MRN-001243",
      fullName: "Sophia Thomas",
      age: 38,
      gender: "Female",
      doctor: "Dr. Johnson",
      esiLevel: 4,
      status: "Waiting Room",
      waitMins: 12,
      intakeNote: "Follow-up blood pressure check and mild headache.",
      doctorNote: "",
      vitals: { heartRate: 80, sysBP: 144, diaBP: 90, o2Sat: 99, temp: 36.6, respiratoryRate: 16 },
    },
  ];

  for (const c of sampleCases) {
    const patient = await Patient.create({
      mrn: c.mrn,
      fullName: c.fullName,
      dob: dobFromAge(c.age),
      gender: c.gender,
    });

    const doc = c.doctor ? doctorByName.get(c.doctor) : null;
    const appt = await Appointment.create({
      patientId: patient._id,
      doctorId: doc ? doc._id : null,
      slotId: null,
      esiLevel: c.esiLevel,
      status: c.status,
      intakeNote: c.intakeNote,
      doctorNote: c.doctorNote,
      createdAt: minutesAgo(c.waitMins),
    });

    await Vitals.create({
      patientId: patient._id,
      appointmentId: appt._id,
      ...c.vitals,
      recordedAt: minutesAgo(c.waitMins),
    });
  }

  console.log("Seed completed successfully.");
  console.log("Demo accounts (password for all: Pass1234!):");
  for (const u of users) {
    console.log(` - ${u.role}: ${u.email}`);
  }

  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
