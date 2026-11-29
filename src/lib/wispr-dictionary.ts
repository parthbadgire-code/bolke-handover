import {
  AppLanguage,
  FacilityDepartment,
  HandoverRecord,
} from "@/types/handover";

export const DEPARTMENT_DICTIONARIES: Record<string, string[]> = {
  "Factory Floor (Plant A)": [
    "CNC Machine #4",
    "Spindle",
    "RPM",
    "Batch 104",
    "LOTO",
    "Coolant Pressure",
    "MCB",
    "Torque Spec",
    "VFD",
    "PLC",
    "Quality Check",
    "Plant A",
  ],
  "Hospital Ward (ICU-B)": [
    "ICU-B",
    "Bed 12",
    "Mr. Sharma",
    "BP 150/95",
    "SpO2",
    "Oxygen Concentrator",
    "Systolic",
    "Diastolic",
    "Nebulizer",
    "IV Drip",
    "Charge Nurse",
    "Duty Doctor",
  ],
  "Warehouse (Logistics Hub)": [
    "Bay 3",
    "Forklift #2",
    "Cold-chain",
    "Hydraulic Pipe",
    "Caution Tape",
    "Dock Loading",
    "Pallet",
    "Manifest",
    "Reefer",
    "Barcode Scanner",
    "SOP",
  ],
  "Hotel Operations": [
    "Room 304",
    "Room 308",
    "AC Compressor",
    "Banquet Hall",
    "Chiller",
    "Housekeeping",
    "Front Desk",
    "DG Set",
    "Hot Water Boiler",
    "VIP Check-in",
  ],
};

export function buildWisprDictionaryContext(
  department: FacilityDepartment,
  handovers: HandoverRecord[] = [],
  customDictionary: string[] = []
): string[] {
  const base =
    DEPARTMENT_DICTIONARIES[department] ||
    DEPARTMENT_DICTIONARIES["Factory Floor (Plant A)"];

  const dynamicTerms: string[] = [];
  for (const h of handovers.slice(0, 12)) {
    if (h.department === department) {
      for (const eq of h.equipmentIssues) {
        if (eq.equipment) dynamicTerms.push(eq.equipment);
      }
      if (h.outgoingWorkerName) {
        dynamicTerms.push(h.outgoingWorkerName.split("(")[0].trim());
      }
    }
  }

  return Array.from(
    new Set(
      [...customDictionary, ...base, ...dynamicTerms]
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  ).slice(0, 60);
}

export function mapAppLanguageToWisprCodes(language: AppLanguage): string[] {
  switch (language) {
    case "en":
      return ["en"];
    case "hi":
      return ["hi"];
    case "mr":
      return ["mr"];
    case "ta":
      return ["ta"];
    case "hinglish":
    default:
      return ["en", "hi"];
  }
}
