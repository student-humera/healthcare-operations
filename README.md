# Healthcare Operations — Doctor Shift & Walk-in Triage Board

Full-stack clinical operations web application built with React + Vite, Node.js + Express, and MongoDB + Mongoose.

## Architecture & Folder Structure

```text
healthcare-operations/
├── backend/
│   ├── config/db.js
│   ├── controllers/
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── roleCheck.js
│   │   ├── privacyMasking.js
│   │   └── auditLog.js
│   ├── models/
│   │   ├── Doctor.js
│   │   ├── Shift.js
│   │   ├── Slot.js
│   │   ├── Patient.js
│   │   ├── Vitals.js
│   │   ├── Appointment.js
│   │   ├── User.js
│   │   └── AuditLog.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── doctor.js
│   │   ├── schedule.js
│   │   ├── triage.js
│   │   ├── queue.js
│   │   └── appointments.js
│   ├── services/
│   │   ├── bookingService.js
│   │   └── priorityEngine.js
│   ├── seed.js
│   ├── server.js
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── SlotGrid.jsx
│   │   │   ├── VitalForm.jsx
│   │   │   ├── ESISelector.jsx
│   │   │   ├── PatientCard.jsx
│   │   │   └── StatusBadge.jsx
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Schedule.jsx
│   │   │   ├── Triage.jsx
│   │   │   ├── Queue.jsx
│   │   │   └── DoctorStation.jsx
│   │   ├── services/api.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── .env.example
└── README.md
```

## Setup & Running Locally

### Prerequisites
- Node.js 18+
- MongoDB running locally on `mongodb://localhost:27017`

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```
The Express API runs on `http://localhost:5000` with CORS configured for `CLIENT_ORIGIN` (`http://localhost:5173`).

### 2. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

## Roles & Demo Accounts

Password for all seeded demo accounts: `Pass1234!`

| Role | Email | Permitted Pages & Actions |
| --- | --- | --- |
| **Receptionist** | `receptionist@clinic.local` | Login, Schedule (view & book slots), Triage (register walk-in), Queue (view with masked clinical notes/vitals) |
| **Triage Nurse** | `triage@clinic.local` | Login, Schedule (view), Triage (record vitals, assign ESI), Queue (manage triage status & assign doctors) |
| **Duty Doctor** | `doctor@clinic.local` | Login, own Doctor Station (`/doctor/:id`) — view assigned patients & vitals, save consultation notes, call next & complete consultation |
| **Clinic Admin** | `admin@clinic.local` | Login, Schedule (manage doctor shifts & slots), Triage, Queue (monitor operations & manage status) |

## Key Clinical Rules Implemented
- **Queue Priority Formula**: `priorityScore = (6 - esiLevel) * 100 + waitTimeMinutes` (higher score sorted first).
- **ESI 1 Emergency Workflow**: Triggers an emergency alert, bypasses `Triage Pending` directly into `Waiting Room`, and allocates an `Emergency Reserve` slot if available.
- **Double-Booking Prevention**: Atomic MongoDB slot updates (`findOneAndUpdate`) + unique index `{ doctorId, date, startTime }` returning HTTP `409 Conflict` when a slot is already booked.
- **Vital-Sign Warning Thresholds**: Standard adult clinical reference ranges (Temp > 38.0°C or < 35.0°C, HR > 100 or < 60 bpm, SpO2 < 95%, BP >= 140/90 or < 90/60 mmHg, RR > 20 or < 12 bpm).
- **CORS-Only Sync**: Data is fetched on page load and after user actions (no WebSockets or auto-push).
