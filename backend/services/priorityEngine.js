const ESI_METADATA = {
  1: {
    level: 1,
    label: "Resuscitation",
    urgency: "Critical Emergency",
    emergencyAlert: true,
  },
  2: {
    level: 2,
    label: "Emergent",
    urgency: "High Urgency",
    emergencyAlert: false,
  },
  3: {
    level: 3,
    label: "Urgent",
    urgency: "Moderate Urgency",
    emergencyAlert: false,
  },
  4: {
    level: 4,
    label: "Less Urgent",
    urgency: "Low Urgency",
    emergencyAlert: false,
  },
  5: {
    level: 5,
    label: "Non-Urgent",
    urgency: "Routine",
    emergencyAlert: false,
  },
};

function getEsiMeta(esiLevel) {
  return ESI_METADATA[Number(esiLevel)] || ESI_METADATA[3];
}

function computeWaitTimeMinutes(createdAt, now = new Date()) {
  if (!createdAt) return 0;
  const diffMs = now.getTime() - new Date(createdAt).getTime();
  return Math.max(0, Math.floor(diffMs / 60000));
}

/**
 * Agreed priority formula from Section 13:
 * priorityScore = (6 - esiLevel) * 100 + waitTimeMinutes
 */
function computePriorityScore(esiLevel, waitTimeMinutes) {
  const esi = Number(esiLevel);
  const wait = Number(waitTimeMinutes) || 0;
  return (6 - esi) * 100 + wait;
}

/**
 * Clinical adult vital-sign warning thresholds (standard reference ranges).
 */
function evaluateVitalWarnings(vitals) {
  if (!vitals) return [];
  const warnings = [];
  const hr = Number(vitals.heartRate);
  const sysBP = Number(vitals.sysBP);
  const diaBP = Number(vitals.diaBP);
  const o2Sat = Number(vitals.o2Sat);
  const temp = Number(vitals.temp);
  const rr = Number(vitals.respiratoryRate);

  if (!Number.isNaN(temp)) {
    if (temp > 38.0) {
      warnings.push({
        field: "temp",
        severity: temp >= 39.5 ? "critical" : "warning",
        message: "Elevated temperature detected (> 38°C)",
      });
    } else if (temp < 35.0) {
      warnings.push({
        field: "temp",
        severity: "critical",
        message: "Low body temperature detected (< 35°C)",
      });
    }
  }

  if (!Number.isNaN(hr)) {
    if (hr > 100) {
      warnings.push({
        field: "heartRate",
        severity: hr >= 130 ? "critical" : "warning",
        message: `Tachycardia detected (HR ${hr} > 100 bpm)`,
      });
    } else if (hr < 60) {
      warnings.push({
        field: "heartRate",
        severity: hr < 45 ? "critical" : "warning",
        message: `Bradycardia detected (HR ${hr} < 60 bpm)`,
      });
    }
  }

  if (!Number.isNaN(o2Sat)) {
    if (o2Sat < 90) {
      warnings.push({
        field: "o2Sat",
        severity: "critical",
        message: `Critical hypoxia detected (SpO2 ${o2Sat}% < 90%)`,
      });
    } else if (o2Sat < 95) {
      warnings.push({
        field: "o2Sat",
        severity: "warning",
        message: `Low oxygen saturation (SpO2 ${o2Sat}% < 95%)`,
      });
    }
  }

  if (!Number.isNaN(sysBP) && !Number.isNaN(diaBP)) {
    if (sysBP >= 180 || diaBP >= 120) {
      warnings.push({
        field: "bp",
        severity: "critical",
        message: `Hypertensive crisis range (${sysBP}/${diaBP} mmHg)`,
      });
    } else if (sysBP >= 140 || diaBP >= 90) {
      warnings.push({
        field: "bp",
        severity: "warning",
        message: `Elevated blood pressure (${sysBP}/${diaBP} >= 140/90 mmHg)`,
      });
    } else if (sysBP < 90 || diaBP < 60) {
      warnings.push({
        field: "bp",
        severity: "critical",
        message: `Hypotension detected (${sysBP}/${diaBP} < 90/60 mmHg)`,
      });
    }
  }

  if (!Number.isNaN(rr)) {
    if (rr > 20) {
      warnings.push({
        field: "respiratoryRate",
        severity: rr >= 28 ? "critical" : "warning",
        message: `Tachypnea detected (RR ${rr} > 20 bpm)`,
      });
    } else if (rr < 12) {
      warnings.push({
        field: "respiratoryRate",
        severity: "critical",
        message: `Bradypnea detected (RR ${rr} < 12 bpm)`,
      });
    }
  }

  return warnings;
}

function sortQueueItems(items) {
  return [...items].sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

module.exports = {
  getEsiMeta,
  computeWaitTimeMinutes,
  computePriorityScore,
  evaluateVitalWarnings,
  sortQueueItems,
};
