/**
 * Masks patient clinical fields based on the authenticated user's role.
 * Section 14: "Mask patient information where the role does not need to see it."
 */
function maskAppointmentForRole(entry, role) {
  if (!entry) return entry;

  if (role === "Receptionist") {
    return {
      ...entry,
      intakeNote: entry.intakeNote ? "[Clinical note hidden]" : "",
      doctorNote: entry.doctorNote ? "[Restricted]" : "",
      vitals: null,
      vitalWarnings: [],
      privacyMasked: true,
    };
  }

  if (role === "Triage Nurse") {
    return {
      ...entry,
      doctorNote: entry.doctorNote ? "[Doctor note hidden]" : "",
      privacyMasked: false,
    };
  }

  if (role === "Clinic Admin") {
    return {
      ...entry,
      doctorNote: entry.doctorNote ? "[Confidential clinical note]" : "",
      privacyMasked: true,
    };
  }

  return {
    ...entry,
    privacyMasked: false,
  };
}

function maskQueueListForRole(items, role) {
  return items.map((item) => maskAppointmentForRole(item, role));
}

module.exports = {
  maskAppointmentForRole,
  maskQueueListForRole,
};
