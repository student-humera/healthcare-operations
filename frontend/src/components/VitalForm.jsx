import React from "react";

export function evaluateClientVitalWarnings(vitals) {
  const warnings = [];
  const hr = Number(vitals.heartRate);
  const sysBP = Number(vitals.sysBP);
  const diaBP = Number(vitals.diaBP);
  const o2Sat = Number(vitals.o2Sat);
  const temp = Number(vitals.temp);
  const rr = Number(vitals.respiratoryRate);

  if (vitals.temp !== "" && !Number.isNaN(temp)) {
    if (temp > 38.0) warnings.push("Elevated temperature detected (> 38°C)");
    else if (temp < 35.0) warnings.push("Low body temperature detected (< 35°C)");
  }
  if (vitals.heartRate !== "" && !Number.isNaN(hr)) {
    if (hr > 100) warnings.push(`Tachycardia detected (HR ${hr} > 100 bpm)`);
    else if (hr < 60) warnings.push(`Bradycardia detected (HR ${hr} < 60 bpm)`);
  }
  if (vitals.o2Sat !== "" && !Number.isNaN(o2Sat)) {
    if (o2Sat < 90) warnings.push(`Critical hypoxia detected (SpO2 ${o2Sat}% < 90%)`);
    else if (o2Sat < 95) warnings.push(`Low oxygen saturation (SpO2 ${o2Sat}% < 95%)`);
  }
  if (vitals.sysBP !== "" && vitals.diaBP !== "" && !Number.isNaN(sysBP) && !Number.isNaN(diaBP)) {
    if (sysBP >= 140 || diaBP >= 90) {
      warnings.push(`Elevated blood pressure (${sysBP}/${diaBP} >= 140/90 mmHg)`);
    } else if (sysBP < 90 || diaBP < 60) {
      warnings.push(`Hypotension detected (${sysBP}/${diaBP} < 90/60 mmHg)`);
    }
  }
  if (vitals.respiratoryRate !== "" && !Number.isNaN(rr)) {
    if (rr > 20) warnings.push(`Tachypnea detected (RR ${rr} > 20 bpm)`);
    else if (rr < 12) warnings.push(`Bradypnea detected (RR ${rr} < 12 bpm)`);
  }

  return warnings;
}

export default function VitalForm({ vitals, onChange }) {
  const handleField = (field) => (e) => {
    onChange({ ...vitals, [field]: e.target.value });
  };

  return (
    <div>
      <h3 style={{ margin: "0 0 12px", fontSize: "1rem", color: "#0f172a" }}>Vital Signs</h3>
      <div className="vitals-grid">
        <div>
          <label className="form-label" htmlFor="vital-hr">
            Heart Rate (bpm)
          </label>
          <input
            id="vital-hr"
            type="number"
            min="20"
            max="260"
            className="form-input"
            value={vitals.heartRate}
            onChange={handleField("heartRate")}
            placeholder="e.g. 110"
            required
          />
        </div>

        <div>
          <label className="form-label" htmlFor="vital-sys">
            Systolic BP (mmHg)
          </label>
          <input
            id="vital-sys"
            type="number"
            min="40"
            max="300"
            className="form-input"
            value={vitals.sysBP}
            onChange={handleField("sysBP")}
            placeholder="e.g. 135"
            required
          />
        </div>

        <div>
          <label className="form-label" htmlFor="vital-dia">
            Diastolic BP (mmHg)
          </label>
          <input
            id="vital-dia"
            type="number"
            min="20"
            max="200"
            className="form-input"
            value={vitals.diaBP}
            onChange={handleField("diaBP")}
            placeholder="e.g. 85"
            required
          />
        </div>

        <div>
          <label className="form-label" htmlFor="vital-o2">
            O2 Saturation (%)
          </label>
          <input
            id="vital-o2"
            type="number"
            min="40"
            max="100"
            className="form-input"
            value={vitals.o2Sat}
            onChange={handleField("o2Sat")}
            placeholder="e.g. 98"
            required
          />
        </div>

        <div>
          <label className="form-label" htmlFor="vital-temp">
            Temperature (°C)
          </label>
          <input
            id="vital-temp"
            type="number"
            step="0.1"
            min="30"
            max="45"
            className="form-input"
            value={vitals.temp}
            onChange={handleField("temp")}
            placeholder="e.g. 38.2"
            required
          />
        </div>

        <div>
          <label className="form-label" htmlFor="vital-rr">
            Respiratory Rate (bpm)
          </label>
          <input
            id="vital-rr"
            type="number"
            min="4"
            max="80"
            className="form-input"
            value={vitals.respiratoryRate}
            onChange={handleField("respiratoryRate")}
            placeholder="e.g. 22"
            required
          />
        </div>
      </div>
    </div>
  );
}
