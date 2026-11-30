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

export const STARTER_AI_QUESTIONS_BY_LANG: Record<AppLanguage, string[]> = {
  en: [
    "What tasks are still pending?",
    "Are there any machines that need attention?",
    "Are there any unresolved safety warnings?",
    "Summarize the last shift handover in 3 bullet points",
  ],
  hinglish: [
    "Kaun se tasks abhi tak pending hain?",
    "Kya koi aisi machine hai jise check karna hai?",
    "Kya koi open safety warning ya alert hai?",
    "Pichli shift handover ko 3 bullet points mein summarize karein",
  ],
  hi: [
    "कौन से कार्य अभी भी लंबित हैं?",
    "क्या किसी मशीन पर तुरंत ध्यान देने की आवश्यकता है?",
    "क्या कोई अनसुलझी सुरक्षा चेतावनी है?",
    "पिछली शिफ्ट हैंडओवर का 3 बिंदुओं में सारांश दें",
  ],
  mr: [
    "कोणती कामे अद्याप प्रलंबित आहेत?",
    "कोणत्या मशीनकडे तातडीने लक्ष देण्याची गरज आहे का?",
    "काही निराकरण न झालेल्या सुरक्षा सूचना आहेत का?",
    "मागील शिफ्ट हस्तांतरणाचा 3 मुद्द्यांमध्ये सारांश द्या",
  ],
  ta: [
    "எந்த பணிகள் இன்னும் நிலுவையில் உள்ளன?",
    "கவனிக்கப்பட வேண்டிய ஏதேனும் இயந்திரங்கள் உள்ளதா?",
    "தீர்க்கப்படாத பாதுகாப்பு எச்சரிக்கைகள் ஏதேனும் உள்ளதா?",
    "கடைசி ஷிப்ட் சுருக்கத்தை 3 குறிப்புகளில் வழங்கவும்",
  ],
};

export const DEPARTMENT_LOCALIZATIONS: Record<AppLanguage, Record<string, string>> = {
  en: {
    "Factory Floor (Plant A)": "Factory Floor (Plant A)",
    "Hospital Ward (ICU-B)": "Hospital Ward (ICU-B)",
    "Warehouse (Logistics Hub)": "Warehouse (Logistics Hub)",
    "Hotel Operations": "Hotel Operations",
  },
  hinglish: {
    "Factory Floor (Plant A)": "Factory Floor (Plant A)",
    "Hospital Ward (ICU-B)": "Hospital Ward (ICU-B)",
    "Warehouse (Logistics Hub)": "Warehouse (Logistics Hub)",
    "Hotel Operations": "Hotel Operations",
  },
  hi: {
    "Factory Floor (Plant A)": "फैक्ट्री फ्लोर (प्लांट A)",
    "Hospital Ward (ICU-B)": "अस्पताल वार्ड (ICU-B)",
    "Warehouse (Logistics Hub)": "वेयरहाउस (लॉजिस्टिक्स हब)",
    "Hotel Operations": "होटल ऑपरेशंस",
  },
  mr: {
    "Factory Floor (Plant A)": "कारखाना विभाग (प्लांट A)",
    "Hospital Ward (ICU-B)": "रुग्णालय वॉर्ड (ICU-B)",
    "Warehouse (Logistics Hub)": "वेअरहाऊस (लॉजिस्टिक्स हब)",
    "Hotel Operations": "हॉटेल ऑपरेशन्स",
  },
  ta: {
    "Factory Floor (Plant A)": "தொழிற்சாலை தளம் (பிளாண்ட் A)",
    "Hospital Ward (ICU-B)": "மருத்துவமனை வார்டு (ICU-B)",
    "Warehouse (Logistics Hub)": "கிடங்கு (லாஜிஸ்டிக்ஸ் மையம்)",
    "Hotel Operations": "ஹோட்டல் செயல்பாடுகள்",
  },
};

export function localizeDepartment(dept: string, lang: AppLanguage): string {
  return DEPARTMENT_LOCALIZATIONS[lang]?.[dept] || dept;
}

export const SHIFT_LOCALIZATIONS: Record<AppLanguage, Record<string, string>> = {
  en: {
    "Morning (06:00–14:00)": "Morning (06:00–14:00)",
    "Evening (14:00–22:00)": "Evening (14:00–22:00)",
    "Night (22:00–06:00)": "Night (22:00–06:00)",
  },
  hinglish: {
    "Morning (06:00–14:00)": "Morning Shift (06:00–14:00)",
    "Evening (14:00–22:00)": "Evening Shift (14:00–22:00)",
    "Night (22:00–06:00)": "Night Shift (22:00–06:00)",
  },
  hi: {
    "Morning (06:00–14:00)": "सुबह की शिफ्ट (06:00–14:00)",
    "Evening (14:00–22:00)": "शाम की शिफ्ट (14:00–22:00)",
    "Night (22:00–06:00)": "रात की शिफ्ट (22:00–06:00)",
  },
  mr: {
    "Morning (06:00–14:00)": "सकाळची शिफ्ट (06:00–14:00)",
    "Evening (14:00–22:00)": "संध्याकाळची शिफ्ट (14:00–22:00)",
    "Night (22:00–06:00)": "रात्रीची शिफ्ट (22:00–06:00)",
  },
  ta: {
    "Morning (06:00–14:00)": "காலை ஷிப்ட் (06:00–14:00)",
    "Evening (14:00–22:00)": "மாலை ஷிப்ட் (14:00–22:00)",
    "Night (22:00–06:00)": "இரவு ஷிப்ட் (22:00–06:00)",
  },
};

export function localizeShift(shift: string, lang: AppLanguage): string {
  return SHIFT_LOCALIZATIONS[lang]?.[shift] || shift;
}

export interface UiLabelsDefinition {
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
  activeAlertsTitle: string;
  activeAlertsSub: string;
  priority: string;
  notYetInspected: string;
  unackAlert: string;
  safetyInstruction: string;
  outgoingLead: string;
  sample: string;
  originalVoiceNote: string;
  markInRepair: string;
  markResolved: string;
  noPendingTasks: string;
  addFollowUpTask: string;
  addBtn: string;
  noCompletedTasks: string;
  shiftNotesTitle: string;
  addNotePlaceholder: string;
  noteBtn: string;
  noHandoversYet: string;
  noHandoversSub: string;
  searchPlaceholder: string;
  allDepartments: string;
  allShifts: string;
  unresolvedOnly: string;
  exportCsv: string;
  sampleBannerText: string;
  clearSampleBtn: string;
  greetingMorning: string;
  greetingAfternoon: string;
  greetingEvening: string;
  whatsOnYourShift: string;
  hubSubline: string;
  composerAskPlaceholder: string;
  composerLogPlaceholder: string;
  askShiftAi: string;
  logShiftUpdate: string;
  deepCitations: string;
  wisprFn: string;
  voiceBtn: string;
  stopBtn: string;
  speakUpdateTitle: string;
  speakUpdateSub: string;
  inspectHazardsTitle: string;
  inspectHazardsSub: string;
  playBriefingTitle: string;
  stopBriefingTitle: string;
  playBriefingSub: string;
  recentShiftContext: string;
  seeMore: string;
  draftReady: string;
  editInStudio: string;
  publishShiftLog: string;
  publishing: string;
  chatMode: string;
  overviewMode: string;
  recordStudioMode: string;
  welcomeMessage: string;
  askAiTitle: string;
  askAiSub: string;
  readAloudOn: string;
  readAloudOff: string;
  quickTapQuestions: string;
  verifiedLogCitations: string;
  replayAudio: string;
  checkingLogs: string;
  askPlaceholder: string;
  askBtn: string;
  reviewTitle: string;
  reviewSub: string;
  publishHandoverBtn: string;
  structuringBtn: string;
  clearBtn: string;
  facilityDept: string;
  activeShift: string;
  preferredLang: string;
  searchAnything: string;
  aiAgentsRunning: string;
  logOut: string;
}

export const UI_LABELS: Record<AppLanguage, UiLabelsDefinition> = {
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
    activeAlertsTitle: "Active Priority Safety & Equipment Alerts",
    activeAlertsSub: "Review and acknowledge hazards before starting machinery or shift tasks",
    priority: "PRIORITY",
    notYetInspected: "Maintenance: NOT YET INSPECTED",
    unackAlert: "PRIORITY SAFETY ALERT (UNACKNOWLEDGED)",
    safetyInstruction: "Safety Instruction",
    outgoingLead: "Outgoing Lead",
    sample: "Sample",
    originalVoiceNote: "Original Outgoing Voice Note",
    markInRepair: "Mark In Repair",
    markResolved: "Mark Resolved",
    noPendingTasks: "No pending tasks recorded.",
    addFollowUpTask: "Add follow-up task...",
    addBtn: "Add",
    noCompletedTasks: "No completed items listed.",
    shiftNotesTitle: "Shift Notes & Audit Comments",
    addNotePlaceholder: "Add verification note...",
    noteBtn: "Note",
    noHandoversYet: "No shift handovers recorded yet.",
    noHandoversSub: "Use Chat Mode or Record Studio to capture a real voice or text shift update.",
    searchPlaceholder: "Search equipment, patient, batch...",
    allDepartments: "All Departments",
    allShifts: "All Shifts",
    unresolvedOnly: "Unresolved Alerts Only",
    exportCsv: "Export CSV",
    sampleBannerText: "Showing initial sample shift logs alongside your real records. Ready for real operations?",
    clearSampleBtn: "Clear Sample Data & Start Fresh",
    greetingMorning: "Good Morning",
    greetingAfternoon: "Good Afternoon",
    greetingEvening: "Good Evening",
    whatsOnYourShift: "WHAT'S ON YOUR SHIFT?",
    hubSubline: "Speak outgoing handovers in 5 languages or query live plant, ward, and dock logs.",
    composerAskPlaceholder: "Ask Anything about pending work, CNC Machine #4, Bed 12, or safety alerts...",
    composerLogPlaceholder: "Speak or dictate your outgoing shift update (Hinglish, Hindi, Marathi, Tamil, English)...",
    askShiftAi: "Ask Shift AI",
    logShiftUpdate: "Log Shift Update",
    deepCitations: "Deep Citations",
    wisprFn: "Wispr Fn",
    voiceBtn: "Voice",
    stopBtn: "Stop",
    speakUpdateTitle: "Speak Shift Update",
    speakUpdateSub: "Log Outgoing Handover",
    inspectHazardsTitle: "Inspect Open Hazards",
    inspectHazardsSub: "Check Uninspected Risks",
    playBriefingTitle: "Play Shift Briefing",
    stopBriefingTitle: "Stop Audio Briefing",
    playBriefingSub: "Listen in 5 Languages",
    recentShiftContext: "Recent Shift Context",
    seeMore: "See More",
    draftReady: "Structured Handover Ready",
    editInStudio: "Edit in Studio",
    publishShiftLog: "Publish Shift Log",
    publishing: "Publishing to Shift Log...",
    chatMode: "Chat Mode",
    overviewMode: "Overview",
    recordStudioMode: "Record Studio",
    welcomeMessage: "Namaste! Ask me anything about pending tasks, machine faults, patient vitals, or unresolved safety warnings. Every answer is grounded strictly in your persisted shift logs.",
    askAiTitle: "Ask AI Shift Assistant (Grounded Retrieval)",
    askAiSub: "Cites real Department, Shift, Equipment Status & Safety Actions",
    readAloudOn: "Read Answer Aloud: ON",
    readAloudOff: "Read Answer Aloud: OFF",
    quickTapQuestions: "Quick-Tap Shift Questions",
    verifiedLogCitations: "Verified Log Citations",
    replayAudio: "Replay Audio",
    checkingLogs: "Checking persisted shift logs...",
    askPlaceholder: "Ask by voice, Wispr Flow (Fn), or text: CNC Machine #4, Bed 12...",
    askBtn: "Ask",
    reviewTitle: "Review & Edit Structured Handover",
    reviewSub: "Verify priorities, maintenance status, and safety instructions before publishing to the incoming shift.",
    publishHandoverBtn: "Publish Shift Handover",
    structuringBtn: "Structuring Shift Log...",
    clearBtn: "Clear",
    facilityDept: "Facility / Department",
    activeShift: "Active Shift",
    preferredLang: "Preferred Language (Voice & Briefing)",
    searchAnything: "Search Anything...",
    aiAgentsRunning: "AI Agents Running",
    logOut: "Log out",
  },
  hinglish: {
    summary: "Shift Summary",
    safetyWarnings: "Safety Warnings",
    equipmentIssues: "Machine aur Maintenance Status",
    pendingWork: "Pending Kaam",
    completedTasks: "Complete Ho Chuka Kaam",
    listenBtn: "Briefing Sunein",
    stopAudioBtn: "Audio Band Karein",
    ackBtn: "Acknowledge Safety Alert",
    startBtn: "Start Task",
    completeBtn: "Mark Complete",
    activeAlertsTitle: "Active Priority Safety aur Equipment Alerts",
    activeAlertsSub: "Machine ya task shuru karne se pehle hazards check aur acknowledge karein",
    priority: "PRIORITY",
    notYetInspected: "Maintenance: ABHI TAK INSPECT NAHI HUA",
    unackAlert: "PRIORITY SAFETY ALERT (UNACKNOWLEDGED)",
    safetyInstruction: "Safety Instruction",
    outgoingLead: "Outgoing Lead",
    sample: "Sample",
    originalVoiceNote: "Original Outgoing Voice Note",
    markInRepair: "Mark In Repair",
    markResolved: "Mark Resolved",
    noPendingTasks: "Koi pending task darj nahi hai.",
    addFollowUpTask: "Naya follow-up task add karein...",
    addBtn: "Add Karein",
    noCompletedTasks: "Koi completed task list nahi hai.",
    shiftNotesTitle: "Shift Notes aur Audit Comments",
    addNotePlaceholder: "Verification note add karein...",
    noteBtn: "Note",
    noHandoversYet: "Abhi tak koi shift handover record nahi hua hai.",
    noHandoversSub: "Chat Mode ya Record Studio use karke voice ya text shift update save karein.",
    searchPlaceholder: "Machine, patient, batch search karein...",
    allDepartments: "Sabhi Departments",
    allShifts: "Sabhi Shifts",
    unresolvedOnly: "Sirf Unresolved Alerts",
    exportCsv: "CSV Export Karein",
    sampleBannerText: "Sample shift logs dikha rahe hain. Real operations ke liye fresh start karein?",
    clearSampleBtn: "Sample Data Clear Karein & Fresh Start",
    greetingMorning: "Shubh Prabhat",
    greetingAfternoon: "Good Afternoon",
    greetingEvening: "Shubh Sandhya",
    whatsOnYourShift: "AAPKI SHIFT MEIN KYA HAI?",
    hubSubline: "5 bhashaon mein outgoing handover bolein ya live shift logs query karein.",
    composerAskPlaceholder: "Pending kaam, CNC Machine #4, Bed 12 ya safety alert ke baare mein poochein...",
    composerLogPlaceholder: "Apna outgoing shift update bolein ya type karein (Hinglish, Hindi, Marathi, Tamil, English)...",
    askShiftAi: "Shift AI se Poochein",
    logShiftUpdate: "Shift Update Log Karein",
    deepCitations: "Deep Citations",
    wisprFn: "Wispr Fn",
    voiceBtn: "Voice",
    stopBtn: "Stop",
    speakUpdateTitle: "Shift Update Bolein",
    speakUpdateSub: "Outgoing Handover Record Karein",
    inspectHazardsTitle: "Open Hazards Check Karein",
    inspectHazardsSub: "Uninspected Risks Dekhein",
    playBriefingTitle: "Shift Briefing Sunein",
    stopBriefingTitle: "Audio Briefing Band Karein",
    playBriefingSub: "5 Bhashaon Mein Sunein",
    recentShiftContext: "Recent Shift Context",
    seeMore: "Aur Dekhein",
    draftReady: "Structured Handover Taiyar Hai",
    editInStudio: "Studio Mein Edit Karein",
    publishShiftLog: "Shift Log Publish Karein",
    publishing: "Shift Log Publish Ho Raha Hai...",
    chatMode: "Chat Mode",
    overviewMode: "Overview",
    recordStudioMode: "Record Studio",
    welcomeMessage: "Namaste! Pending tasks, machine faults, patient status ya safety alerts ke baare mein kuch bhi poochein. Har jawab persisted logs par grounded hai.",
    askAiTitle: "Ask AI Shift Assistant (Grounded Retrieval)",
    askAiSub: "Department, Shift, Machine Status aur Safety Actions cite karta hai",
    readAloudOn: "Read Answer Aloud: ON",
    readAloudOff: "Read Answer Aloud: OFF",
    quickTapQuestions: "Quick-Tap Shift Questions",
    verifiedLogCitations: "Verified Log Citations",
    replayAudio: "Audio Phir Se Sunein",
    checkingLogs: "Persisted shift logs check kar rahe hain...",
    askPlaceholder: "Voice, Wispr Fn, ya text se poochein: CNC Machine #4, Bed 12...",
    askBtn: "Poochein",
    reviewTitle: "Structured Handover Review & Edit Karein",
    reviewSub: "Incoming shift ko bhejne se pehle priorities aur safety instructions verify karein.",
    publishHandoverBtn: "Shift Handover Publish Karein",
    structuringBtn: "Shift Log Structure Ho Raha Hai...",
    clearBtn: "Clear Karein",
    facilityDept: "Facility / Department",
    activeShift: "Active Shift",
    preferredLang: "Preferred Language (Voice & Briefing)",
    searchAnything: "Kuch bhi search karein...",
    aiAgentsRunning: "AI Agents Running",
    logOut: "Log out",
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
    activeAlertsTitle: "सक्रिय प्राथमिकता सुरक्षा और उपकरण अलर्ट",
    activeAlertsSub: "मशीनरी या शिफ्ट कार्य शुरू करने से पहले खतरों की समीक्षा करें और पुष्टि करें",
    priority: "प्राथमिकता",
    notYetInspected: "मेंटेनेंस: अभी तक निरीक्षण नहीं हुआ",
    unackAlert: "प्राथमिकता सुरक्षा अलर्ट (अस्वीकृत)",
    safetyInstruction: "सुरक्षा निर्देश",
    outgoingLead: "निवर्तमान शिफ्ट प्रभारी",
    sample: "नमूना",
    originalVoiceNote: "मूल आउटगोइंग वॉयस नोट",
    markInRepair: "मरम्मत में चिह्नित करें",
    markResolved: "समाधान चिह्नित करें",
    noPendingTasks: "कोई लंबित कार्य दर्ज नहीं है।",
    addFollowUpTask: "फॉलो-अप कार्य जोड़ें...",
    addBtn: "जोड़ें",
    noCompletedTasks: "कोई पूर्ण कार्य सूचीबद्ध नहीं है।",
    shiftNotesTitle: "शिफ्ट नोट्स और ऑडिट टिप्पणियां",
    addNotePlaceholder: "सत्यापन नोट जोड़ें...",
    noteBtn: "नोट जोड़ें",
    noHandoversYet: "अभी तक कोई शिफ्ट हैंडओवर दर्ज नहीं हुआ है।",
    noHandoversSub: "वॉयस या टेक्स्ट शिफ्ट अपडेट रिकॉर्ड करने के लिए चैट मोड या रिकॉर्ड स्टूडियो का उपयोग करें।",
    searchPlaceholder: "उपकरण, मरीज, बैच खोजें...",
    allDepartments: "सभी विभाग",
    allShifts: "सभी शिफ्ट",
    unresolvedOnly: "केवल अनसुलझे अलर्ट",
    exportCsv: "CSV निर्यात करें",
    sampleBannerText: "वास्तविक रिकॉर्ड के साथ प्रारंभिक नमूना शिफ्ट लॉग दिखाए जा रहे हैं। क्या आप नया प्रारंभ करना चाहते हैं?",
    clearSampleBtn: "नमूना डेटा हटाएं और नया शुरू करें",
    greetingMorning: "शुभ प्रभात",
    greetingAfternoon: "शुभ दोपहर",
    greetingEvening: "शुभ संध्या",
    whatsOnYourShift: "आपकी शिफ्ट में क्या चल रहा है?",
    hubSubline: "5 भाषाओं में हैंडओवर बोलें या प्लांट, वार्ड और डॉक लॉग से प्रश्न पूछें।",
    composerAskPlaceholder: "लंबित कार्य, CNC मशीन #4, बेड 12 या सुरक्षा अलर्ट के बारे में कुछ भी पूछें...",
    composerLogPlaceholder: "अपना आउटगोइंग शिफ्ट अपडेट बोलें या लिखें (हिंदी, मराठी, तमिल, हिंग्लिश, अंग्रेजी)...",
    askShiftAi: "शिफ्ट AI से पूछें",
    logShiftUpdate: "शिफ्ट अपडेट दर्ज करें",
    deepCitations: "गहन संदर्भ",
    wisprFn: "विस्पर Fn",
    voiceBtn: "आवाज",
    stopBtn: "रोकें",
    speakUpdateTitle: "शिफ्ट अपडेट बोलें",
    speakUpdateSub: "आउटगोइंग हैंडओवर रिकॉर्ड करें",
    inspectHazardsTitle: "सक्रिय खतरों की जांच करें",
    inspectHazardsSub: "अनिरीक्षित जोखिमों को देखें",
    playBriefingTitle: "शिफ्ट ब्रीफिंग सुनें",
    stopBriefingTitle: "ऑडियो ब्रीफिंग रोकें",
    playBriefingSub: "5 भाषाओं में सुनें",
    recentShiftContext: "हालिया शिफ्ट संदर्भ",
    seeMore: "और देखें",
    draftReady: "संरचित हैंडओवर तैयार है",
    editInStudio: "स्टूडियो में संपादित करें",
    publishShiftLog: "शिफ्ट लॉग प्रकाशित करें",
    publishing: "शिफ्ट लॉग प्रकाशित हो रहा है...",
    chatMode: "चैट मोड",
    overviewMode: "अवलोकन",
    recordStudioMode: "रिकॉर्ड स्टूडियो",
    welcomeMessage: "नमस्ते! लंबित कार्यों, मशीन दोषों, मरीजों के वाइटल्स या सुरक्षा अलर्ट के बारे में कुछ भी पूछें। प्रत्येक उत्तर आपके सहेजे गए शिफ्ट लॉग पर आधारित है।",
    askAiTitle: "AI शिफ्ट सहायक से पूछें (प्रमाणित उत्तर)",
    askAiSub: "सटीक विभाग, शिफ्ट, मशीन स्थिति और सुरक्षा कार्रवाई उद्धृत करता है",
    readAloudOn: "उत्तर बोलकर पढ़ें: चालू",
    readAloudOff: "उत्तर बोलकर पढ़ें: बंद",
    quickTapQuestions: "त्वरित शिफ्ट प्रश्न",
    verifiedLogCitations: "सत्यापित लॉग संदर्भ",
    replayAudio: "ऑडियो पुनः सुनें",
    checkingLogs: "शिफ्ट लॉग की जांच की जा रही है...",
    askPlaceholder: "आवाज या टेक्स्ट से पूछें: CNC मशीन #4, बेड 12...",
    askBtn: "पूछें",
    reviewTitle: "संरचित हैंडओवर की समीक्षा और संपादन करें",
    reviewSub: "आगामी शिफ्ट को सौंपने से पहले प्राथमिकताओं और सुरक्षा निर्देशों की पुष्टि करें।",
    publishHandoverBtn: "शिफ्ट हैंडओवर प्रकाशित करें",
    structuringBtn: "शिफ्ट लॉग संरचित हो रहा है...",
    clearBtn: "साफ़ करें",
    facilityDept: "सुविधा / विभाग",
    activeShift: "सक्रिय शिफ्ट",
    preferredLang: "पसंदीदा भाषा (आवाज और ब्रीफिंग)",
    searchAnything: "कुछ भी खोजें...",
    aiAgentsRunning: "AI एजेंट्स सक्रिय हैं",
    logOut: "लॉग आउट",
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
    activeAlertsTitle: "सक्रिय प्राधान्य सुरक्षा आणि उपकरण अलर्ट",
    activeAlertsSub: "मशिनरी किंवा काम सुरू करण्यापूर्वी धोके तपासा आणि स्वीकारा",
    priority: "प्राधान्य",
    notYetInspected: "मेंटेनन्स: अद्याप तपासणी झालेली नाही",
    unackAlert: "प्राधान्य सुरक्षा अलर्ट (अस्वीकृत)",
    safetyInstruction: "सुरक्षा सूचना",
    outgoingLead: "मावळता शिफ्ट प्रमुख",
    sample: "नमुना",
    originalVoiceNote: "मूळ आऊटगोइंग व्हॉइस नोट",
    markInRepair: "दुरुस्तीत चिन्हांकित करा",
    markResolved: "दुरुस्त झाले चिन्हांकित करा",
    noPendingTasks: "कोणतेही प्रलंबित काम नोंदवलेले नाही.",
    addFollowUpTask: "फॉलो-अप काम जोडा...",
    addBtn: "जोडा",
    noCompletedTasks: "पूर्ण झालेली कामे नाहीत.",
    shiftNotesTitle: "शिफ्ट नोट्स आणि ऑडिट नोंदी",
    addNotePlaceholder: "पडताळणी नोट जोडा...",
    noteBtn: "नोंदवा",
    noHandoversYet: "अद्याप कोणताही शिफ्ट हस्तांतरण नोंदवला गेला नाही.",
    noHandoversSub: "व्हॉइस किंवा मजकूर अपडेट नोंदवण्यासाठी चॅट मोड किंवा रेकॉर्ड स्टुडिओ वापरा.",
    searchPlaceholder: "उपकरण, रुग्ण, बॅच शोधा...",
    allDepartments: "सर्व विभाग",
    allShifts: "सर्व शिफ्ट",
    unresolvedOnly: "फक्त प्रलंबित अलर्ट",
    exportCsv: "CSV एक्सपोर्ट करा",
    sampleBannerText: "खऱ्या नोंदींसोबत सुरुवातीच्या नमुना नोंदी दाखवत आहोत. नवीन सुरुवात करायची आहे का?",
    clearSampleBtn: "नमुना डेटा हटवा आणि नवीन सुरुवात करा",
    greetingMorning: "शुभ प्रभात",
    greetingAfternoon: "शुभ दुपार",
    greetingEvening: "शुभ संध्याकाळ",
    whatsOnYourShift: "तुमच्या शिफ्टमध्ये काय सुरू आहे?",
    hubSubline: "5 भाषांमध्ये शिफ्ट हस्तांतरण बोला किंवा प्लांट, वॉर्ड आणि डॉक नोंदींबद्दल विचारा.",
    composerAskPlaceholder: "प्रलंबित कामे, CNC मशीन #4, बेड 12 किंवा सुरक्षा अलर्टबद्दल विचारा...",
    composerLogPlaceholder: "तुमचे आऊटगोइंग शिफ्ट अपडेट बोला किंवा लिहा (मराठी, हिंदी, तमिळ, हिंग्लिश, इंग्रजी)...",
    askShiftAi: "शिफ्ट AI ला विचारा",
    logShiftUpdate: "शिफ्ट अपडेट नोंदवा",
    deepCitations: "सखोल संदर्भ",
    wisprFn: "विस्पर Fn",
    voiceBtn: "आवाज",
    stopBtn: "थांबवा",
    speakUpdateTitle: "शिफ्ट अपडेट बोला",
    speakUpdateSub: "आऊटगोइंग हस्तांतरण रेकॉर्ड करा",
    inspectHazardsTitle: "उघड्या धोक्यांची तपासणी करा",
    inspectHazardsSub: "न तपासलेले जोखीम पाहा",
    playBriefingTitle: "शिफ्ट ब्रीफिंग ऐका",
    stopBriefingTitle: "ऑडिओ ब्रीफिंग थांबवा",
    playBriefingSub: "5 भाषांमध्ये ऐका",
    recentShiftContext: "अलीकडील शिफ्ट संदर्भ",
    seeMore: "आणखी पाहा",
    draftReady: "संरचित हस्तांतरण तयार आहे",
    editInStudio: "स्टुडिओमध्ये संपादित करा",
    publishShiftLog: "शिफ्ट नोंद प्रकाशित करा",
    publishing: "शिफ्ट नोंद प्रकाशित होत आहे...",
    chatMode: "चॅट मोड",
    overviewMode: "आढावा",
    recordStudioMode: "रेकॉर्ड स्टुडिओ",
    welcomeMessage: "नमस्कार! प्रलंबित कामे, मशिनमधील बिघाड, रुग्णांची स्थिती किंवा सुरक्षा सूचनांबद्दल काहीही विचारा. प्रत्येक उत्तर शिफ्ट नोंदींवर आधारित आहे.",
    askAiTitle: "AI शिफ्ट सहाय्यकाला विचारा (प्रमाणित उत्तरे)",
    askAiSub: "अचूक विभाग, शिफ्ट, मशीन स्थिती आणि आवश्यक सुरक्षा कृती उद्धृत करतो",
    readAloudOn: "उत्तर मोठ्याने वाचा: सुरू",
    readAloudOff: "उत्तर मोठ्याने वाचा: बंद",
    quickTapQuestions: "जलद शिफ्ट प्रश्न",
    verifiedLogCitations: "सत्यापित लॉग संदर्भ",
    replayAudio: "ऑडिओ पुन्हा ऐका",
    checkingLogs: "शिफ्ट नोंदी तपासत आहोत...",
    askPlaceholder: "आवाज किंवा मजकुराने विचारा: CNC मशीन #4, बेड 12...",
    askBtn: "विचारा",
    reviewTitle: "संरचित हस्तांतरण तपासा आणि संपादित करा",
    reviewSub: "पुढील शिफ्टला देण्यापूर्वी प्राधान्यक्रम आणि सुरक्षा सूचना तपासून घ्या.",
    publishHandoverBtn: "शिफ्ट हस्तांतरण प्रकाशित करा",
    structuringBtn: "संरचना तयार होत आहे...",
    clearBtn: "साफ करा",
    facilityDept: "सुविधा / विभाग",
    activeShift: "सक्रिय शिफ्ट",
    preferredLang: "पसंतीची भाषा (व्हॉइस आणि ब्रीफिंग)",
    searchAnything: "काहीही शोधा...",
    aiAgentsRunning: "AI एजंट्स सुरू आहेत",
    logOut: "लॉग आऊट",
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
    activeAlertsTitle: "செயலில் உள்ள பாதுகாப்பு & இயந்திர எச்சரிக்கைகள்",
    activeAlertsSub: "இயந்திரங்களை இயக்குவதற்கு முன் அபாயங்களை சரிபார்த்து உறுதிப்படுத்தவும்",
    priority: "முன்னுரிமை",
    notYetInspected: "பராமரிப்பு: இன்னும் ஆய்வு செய்யப்படவில்லை",
    unackAlert: "முக்கிய பாதுகாப்பு எச்சரிக்கை (உறுதிப்படுத்தப்படவில்லை)",
    safetyInstruction: "பாதுகாப்பு அறிவுறுத்தல்",
    outgoingLead: "வெளியேறும் ஷிப்ட் மேற்பார்வையாளர்",
    sample: "மாதிரி",
    originalVoiceNote: "அசல் வெளியேறும் குரல் பதிவு",
    markInRepair: "பழுதுபார்ப்பில் என குறி",
    markResolved: "சரிசெய்யப்பட்டது என குறி",
    noPendingTasks: "நிலுவையில் பணிகள் எதுவும் இல்லை.",
    addFollowUpTask: "தொடர் பணியைச் சேர்க்கவும்...",
    addBtn: "சேர்",
    noCompletedTasks: "முடிந்த பணிகள் எதுவும் பட்டியலிடப்படவில்லை.",
    shiftNotesTitle: "ஷிப்ட் குறிப்புகள் & தணிக்கை கருத்துக்கள்",
    addNotePlaceholder: "சரிபார்ப்புக் குறிப்பைச் சேர்க்கவும்...",
    noteBtn: "குறிப்பு",
    noHandoversYet: "ஷிப்ட் பதிவுகள் எதுவும் இதுவரை பதிவு செய்யப்படவில்லை.",
    noHandoversSub: "குரல் அல்லது உரை மூலம் ஷிப்ட் புதுப்பிப்பை பதிவு செய்ய சாட் பயன்முறை அல்லது ரெக்கார்ட் ஸ்டுடியோவை பயன்படுத்தவும்.",
    searchPlaceholder: "இயந்திரம், நோயாளி, பேட்ச் தேடுங்கள்...",
    allDepartments: "அனைத்து துறைகள்",
    allShifts: "அனைத்து ஷிப்டுகள்",
    unresolvedOnly: "தீர்க்கப்படாத எச்சரிக்கைகள் மட்டும்",
    exportCsv: "CSV ஏற்றுமதி செய்",
    sampleBannerText: "உண்மையான பதிவுகளுடன் மாதிரி ஷிப்ட் பதிவுகள் காட்டப்படுகின்றன. புதிதாகத் தொடங்கத் தயாரா?",
    clearSampleBtn: "மாதிரி தரவை நீக்கி புதிதாகத் தொடங்கு",
    greetingMorning: "காலை வணக்கம்",
    greetingAfternoon: "மதிய வணக்கம்",
    greetingEvening: "மாலை வணக்கம்",
    whatsOnYourShift: "உங்கள் ஷிப்டில் என்ன நடக்கிறது?",
    hubSubline: "5 மொழிகளில் ஷிப்ட் மாற்றத்தை பேசுங்கள் அல்லது நேரலை ஆலை, வார்டு பதிவுகளை வினவுங்கள்.",
    composerAskPlaceholder: "நிலுவையில் உள்ள பணிகள், CNC இயந்திரம் #4, படுக்கை 12 அல்லது பாதுகாப்பு எச்சரிக்கைகள் பற்றி கேளுங்கள்...",
    composerLogPlaceholder: "வெளியேறும் ஷிப்ட் புதுப்பிப்பைப் பேசுங்கள் அல்லது தட்டச்சு செய்யுங்கள் (தமிழ், இந்தி, மராத்தி, ஆங்கிலம்)...",
    askShiftAi: "ஷிப்ட் AI-யிடம் கேளுங்கள்",
    logShiftUpdate: "ஷிப்ட் புதுப்பிப்பை பதிவு செய்",
    deepCitations: "ஆழமான குறிப்புகள்",
    wisprFn: "விஸ்பர் Fn",
    voiceBtn: "குரல்",
    stopBtn: "நிறுத்து",
    speakUpdateTitle: "ஷிப்ட் புதுப்பிப்பைப் பேசுங்கள்",
    speakUpdateSub: "வெளியேறும் பதிவை பதிவு செய்",
    inspectHazardsTitle: "அபாயங்களை ஆய்வு செய்",
    inspectHazardsSub: "ஆய்வு செய்யப்படாத அபாயங்களை பார்",
    playBriefingTitle: "ஷிப்ட் விளக்கத்தைக் கேள்",
    stopBriefingTitle: "ஆடியோ விளக்கத்தை நிறுத்து",
    playBriefingSub: "5 மொழிகளில் கேளுங்கள்",
    recentShiftContext: "சமீபத்திய ஷிப்ட் சூழல்",
    seeMore: "மேலும் பார்க்க",
    draftReady: "கட்டமைக்கப்பட்ட பதிவு தயாராக உள்ளது",
    editInStudio: "ஸ்டுடியோவில் திருத்து",
    publishShiftLog: "ஷிப்ட் பதிவை வெளியிடு",
    publishing: "பதிவு வெளியிடப்படுகிறது...",
    chatMode: "சாட் பயன்முறை",
    overviewMode: "கண்ணோட்டம்",
    recordStudioMode: "ரெக்கார்ட் ஸ்டுடியோ",
    welcomeMessage: "வணக்கம்! நிலுவையில் உள்ள பணிகள், இயந்திரக் கோளாறுகள், நோயாளியின் நிலை அல்லது பாதுகாப்பு எச்சரிக்கைகள் பற்றி எதுவும் கேளுங்கள். ஒவ்வொரு பதிலும் உங்கள் சேமிக்கப்பட்ட பதிவுகளின் அடிப்படையில் அமையும்.",
    askAiTitle: "AI ஷிப்ட் உதவியாளரிடம் கேளுங்கள் (ஆதாரப்பூர்வ தகவல்)",
    askAiSub: "துறை, ஷிப்ட், இயந்திர நிலை & பாதுகாப்பு நடவடிக்கைகளை மேற்கோள் காட்டுகிறது",
    readAloudOn: "பதிலை வாசி: ஆன்",
    readAloudOff: "பதிலை வாசி: ஆஃப்",
    quickTapQuestions: "விரைவு ஷிப்ட் கேள்விகள்",
    verifiedLogCitations: "சரிபார்க்கப்பட்ட பதிவு மேற்கோள்கள்",
    replayAudio: "மீண்டும் கேள்",
    checkingLogs: "சேமிக்கப்பட்ட பதிவுகள் சரிபார்க்கப்படுகின்றன...",
    askPlaceholder: "குரல் அல்லது உரை மூலம் கேளுங்கள்: CNC இயந்திரம் #4, படுக்கை 12...",
    askBtn: "கேள்",
    reviewTitle: "கட்டமைக்கப்பட்ட பதிவை மதிப்பாய்வு செய்து திருத்தவும்",
    reviewSub: "அடுத்த ஷிப்டுக்கு வழங்கும் முன் முன்னுரிமைகள் மற்றும் பாதுகாப்பு வழிமுறைகளை சரிபார்க்கவும்.",
    publishHandoverBtn: "ஷிப்ட் மாற்றத்தை வெளியிடு",
    structuringBtn: "கட்டமைக்கப்படுகிறது...",
    clearBtn: "அழி",
    facilityDept: "துறை / வசதி",
    activeShift: "செயலில் உள்ள ஷிப்ட்",
    preferredLang: "விருப்ப மொழி (குரல் & விளக்கம்)",
    searchAnything: "எதையும் தேடுங்கள்...",
    aiAgentsRunning: "AI முகவர்கள் இயங்குகின்றன",
    logOut: "வெளியேறு",
  },
};

export function buildSpeechBriefingText(
  handover: HandoverRecord,
  language: AppLanguage
): string {
  const view = handover.translations[language] || handover.translations.en;
  const dept = localizeDepartment(handover.department, language);
  const sh = localizeShift(handover.shift, language);
  const parts: string[] = [];

  parts.push(`${dept}, ${sh}.`);
  parts.push(view.summary);

  const openWarnings = handover.safetyWarnings.filter((w) => !w.acknowledged);
  if (openWarnings.length > 0) {
    const alertPrefix =
      language === "hi"
        ? "सुरक्षा अलर्ट"
        : language === "mr"
          ? "सुरक्षा इशारा"
          : language === "ta"
            ? "பாதுகாப்பு எச்சரிக்கை"
            : language === "hinglish"
              ? "Safety Alert"
              : "Safety Alert";
    const actionPrefix =
      language === "hi"
        ? "आवश्यक कार्रवाई"
        : language === "mr"
          ? "आवश्यक कारवाई"
          : language === "ta"
            ? "தேவையான நடவடிக்கை"
            : language === "hinglish"
              ? "Action"
              : "Action";

    parts.push(
      openWarnings
        .map((w) => {
          const tw = view.safetyWarnings[w.id];
          return `${alertPrefix}: ${tw?.title || w.title}. ${actionPrefix}: ${tw?.actionRequired || w.actionRequired}.`;
        })
        .join(" ")
    );
  }

  if (handover.equipmentIssues.length > 0) {
    const equipPrefix =
      language === "hi"
        ? "उपकरण"
        : language === "mr"
          ? "मशीन"
          : language === "ta"
            ? "இயந்திரம்"
            : language === "hinglish"
              ? "Machine"
              : "Equipment";
    const statusPrefix =
      language === "hi"
        ? "स्थिति"
        : language === "mr"
          ? "स्थिती"
          : language === "ta"
            ? "நிலை"
            : language === "hinglish"
              ? "status"
              : "status";

    parts.push(
      handover.equipmentIssues
        .map((eq) => {
          const teq = view.equipmentIssues[eq.id];
          return `${equipPrefix} ${teq?.equipment || eq.equipment}, ${statusPrefix} ${eq.maintenanceStatus}: ${teq?.safetyInstruction || eq.safetyInstruction}.`;
        })
        .join(" ")
    );
  }

  const openTasks = handover.pendingWork.filter((t) => t.status !== "COMPLETED");
  if (openTasks.length > 0) {
    const pendingPrefix =
      language === "hi"
        ? "लंबित कार्य"
        : language === "mr"
          ? "प्रलंबित कामे"
          : language === "ta"
            ? "நிலுவையில் உள்ள பணிகள்"
            : language === "hinglish"
              ? "Pending kaam"
              : "Pending items";

    parts.push(
      `${pendingPrefix}: ${openTasks
        .map((t) => view.pendingWork[t.id]?.task || t.task)
        .join(". ")}.`
    );
  }

  return parts.join(" ");
}

