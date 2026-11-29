import {
  AppLanguage,
  FacilityDepartment,
  HandoverRecord,
  ShiftType,
} from "@/types/handover";

export const DEPARTMENTS: FacilityDepartment[] = [
  "Factory Floor (Plant A)",
  "Hospital Ward (ICU-B)",
  "Warehouse (Logistics Hub)",
  "Hotel Operations",
];

export const SHIFTS: ShiftType[] = [
  "Morning (06:00–14:00)",
  "Evening (14:00–22:00)",
  "Night (22:00–06:00)",
];

export const LANGUAGES: Array<{
  code: AppLanguage;
  label: string;
  shortLabel: string;
  speechLocale: string;
}> = [
  { code: "en", label: "English", shortLabel: "EN", speechLocale: "en-IN" },
  {
    code: "hinglish",
    label: "Hinglish",
    shortLabel: "Hinglish",
    speechLocale: "en-IN",
  },
  {
    code: "hi",
    label: "Hindi (हिन्दी)",
    shortLabel: "हिन्दी",
    speechLocale: "hi-IN",
  },
  {
    code: "mr",
    label: "Marathi (मराठी)",
    shortLabel: "मराठी",
    speechLocale: "mr-IN",
  },
  {
    code: "ta",
    label: "Tamil (தமிழ்)",
    shortLabel: "தமிழ்",
    speechLocale: "ta-IN",
  },
];

export function getSpeechLocale(language: AppLanguage): string {
  return (
    LANGUAGES.find((l) => l.code === language)?.speechLocale ?? "en-IN"
  );
}

export interface SampleTranscriptPreset {
  id: string;
  badge: string;
  title: string;
  department: FacilityDepartment;
  shift: ShiftType;
  language: AppLanguage;
  workerName: string;
  transcript: string;
}

export const SAMPLE_TRANSCRIPTS: SampleTranscriptPreset[] = [
  {
    id: "preset-factory",
    badge: "Factory • Hinglish",
    title: "CNC Machine #4 Vibration & Batch 104",
    department: "Factory Floor (Plant A)",
    shift: "Morning (06:00–14:00)",
    language: "hinglish",
    workerName: "Rajesh Verma (Line Lead)",
    transcript:
      "Bhai CNC Machine number 4 mein subah se unusual vibration aa rahi hai, spindle check karna padega. Maintenance team ko inform kiya hai par abhi tak inspection nahi hua hai, toh high RPM pe mat chalana. Batch 104 ka kaam complete ho gaya hai, sirf final packaging pending hai.",
  },
  {
    id: "preset-hospital",
    badge: "Hospital Ward • Hinglish/Hindi",
    title: "Bed 12 BP Re-check & O2 Concentrator",
    department: "Hospital Ward (ICU-B)",
    shift: "Morning (06:00–14:00)",
    language: "hi",
    workerName: "Sister Anjali Nair (ICU-B)",
    transcript:
      "Bed number 12 ke patient Mr. Sharma ka BP subah 150/95 tha, doctor ne 2 baje re-check karne bola hai. Oxygen concentrator B ka filter alert de raha hai, spare unit store room se mangwa liya hai. Morning medicines sabhi 14 patients ko de di gayi hain.",
  },
  {
    id: "preset-warehouse",
    badge: "Warehouse • English/Hinglish",
    title: "Bay 3 Forklift Leak & Cold-Chain",
    department: "Warehouse (Logistics Hub)",
    shift: "Night (22:00–06:00)",
    language: "en",
    workerName: "Vikram Deshmukh (Dock Lead)",
    transcript:
      "Bay 3 forklift hydraulic pipe mein slight oil leak dikha hai, caution tape laga diya hai. 420 parcels dispatch ho gaye, 65 cold-chain boxes still pending loading before 4 PM.",
  },
  {
    id: "preset-hotel",
    badge: "Hotel Ops • Marathi/Hinglish",
    title: "Room 304 AC & Banquet Setup",
    department: "Hotel Operations",
    shift: "Morning (06:00–14:00)",
    language: "mr",
    workerName: "Prasad Kulkarni (Duty Manager)",
    transcript:
      "Room 304 AC compressor tripping issue aahe, technician la call kela pan part udya sakali yeil, guest la Room 308 madhe shift kela aahe. Banquet hall setup for evening conference is 100% completed.",
  },
];

export const STARTER_AI_QUESTIONS: string[] = [
  "What tasks are still pending?",
  "Are there any machines that need attention?",
  "Are there any unresolved safety warnings?",
  "Summarize the last shift handover in 3 bullet points",
];

export const UI_LABELS: Record<
  AppLanguage,
  {
    summary: string;
    safetyWarnings: string;
    equipmentIssues: string;
    pendingWork: string;
    completedTasks: string;
    listenBtn: string;
    stopAudioBtn: string;
    ackBtn: string;
    startBtn: string;
    completeBtn: string;
  }
> = {
  en: {
    summary: "Shift Summary",
    safetyWarnings: "Safety Warnings",
    equipmentIssues: "Equipment & Maintenance",
    pendingWork: "Pending Follow-ups",
    completedTasks: "Completed Tasks",
    listenBtn: "Listen to Briefing",
    stopAudioBtn: "Stop Audio",
    ackBtn: "Acknowledge Safety Alert",
    startBtn: "Start Task",
    completeBtn: "Mark Complete",
  },
  hinglish: {
    summary: "Shift Summary",
    safetyWarnings: "Safety Warnings",
    equipmentIssues: "Machine aur Maintenance Status",
    pendingWork: "Pending Kaam",
    completedTasks: "Complete Ho Chuka Kaam",
    listenBtn: "Listen to Briefing",
    stopAudioBtn: "Audio Band Karein",
    ackBtn: "Acknowledge Safety Alert",
    startBtn: "Start Task",
    completeBtn: "Mark Complete",
  },
  hi: {
    summary: "शिफ्ट सारांश",
    safetyWarnings: "सुरक्षा चेतावनी",
    equipmentIssues: "मशीन और मेंटेनेंस स्थिति",
    pendingWork: "लंबित कार्य",
    completedTasks: "पूर्ण कार्य",
    listenBtn: "ब्रीफिंग सुनें (Audio)",
    stopAudioBtn: "ऑडियो रोकें",
    ackBtn: "सुरक्षा अलर्ट स्वीकार करें",
    startBtn: "कार्य शुरू करें",
    completeBtn: "पूर्ण चिह्नित करें",
  },
  mr: {
    summary: "शिफ्ट सारांश",
    safetyWarnings: "सुरक्षा सूचना",
    equipmentIssues: "मशीन आणि मेंटेनन्स स्थिती",
    pendingWork: "प्रलंबित कामे",
    completedTasks: "पूर्ण झालेली कामे",
    listenBtn: "ब्रीफिंग ऐका (Audio)",
    stopAudioBtn: "ऑडिओ थांबवा",
    ackBtn: "सुरक्षा अलर्ट स्वीकारा",
    startBtn: "काम सुरू करा",
    completeBtn: "पूर्ण झाले चिन्हांकित करा",
  },
  ta: {
    summary: "ஷிப்ட் சுருக்கம்",
    safetyWarnings: "பாதுகாப்பு எச்சரிக்கைகள்",
    equipmentIssues: "இயந்திரம் மற்றும் பராமரிப்பு",
    pendingWork: "நிலுவையில் உள்ள பணிகள்",
    completedTasks: "முடிந்த பணிகள்",
    listenBtn: "விளக்கத்தைக் கேளுங்கள் (Audio)",
    stopAudioBtn: "ஆடியோவை நிறுத்து",
    ackBtn: "எச்சரிக்கையை உறுதிப்படுத்து",
    startBtn: "பணியைத் தொடங்கு",
    completeBtn: "முடிந்ததாகக் குறி",
  },
};

export function buildSpeechBriefingText(
  handover: HandoverRecord,
  language: AppLanguage
): string {
  const view = handover.translations[language] || handover.translations.en;
  const parts: string[] = [];

  parts.push(`${handover.department}, ${handover.shift}.`);
  parts.push(view.summary);

  const openWarnings = handover.safetyWarnings.filter((w) => !w.acknowledged);
  if (openWarnings.length > 0) {
    parts.push(
      openWarnings
        .map((w) => {
          const tw = view.safetyWarnings[w.id];
          return `Safety Alert: ${tw?.title || w.title}. Action: ${tw?.actionRequired || w.actionRequired}.`;
        })
        .join(" ")
    );
  }

  if (handover.equipmentIssues.length > 0) {
    parts.push(
      handover.equipmentIssues
        .map((eq) => {
          const teq = view.equipmentIssues[eq.id];
          return `Equipment ${teq?.equipment || eq.equipment}, status ${eq.maintenanceStatus}: ${teq?.safetyInstruction || eq.safetyInstruction}.`;
        })
        .join(" ")
    );
  }

  const openTasks = handover.pendingWork.filter((t) => t.status !== "COMPLETED");
  if (openTasks.length > 0) {
    parts.push(
      `Pending items: ${openTasks
        .map((t) => view.pendingWork[t.id]?.task || t.task)
        .join(". ")}.`
    );
  }

  return parts.join(" ");
}
