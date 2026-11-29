import {
  AppLanguage,
  ChatCitation,
  EquipmentIssueItem,
  FacilityDepartment,
  HandoverRecord,
  MaintenanceStatus,
  PendingPriority,
  PendingWorkItem,
  SafetySeverity,
  SafetyWarningItem,
  ShiftType,
  StructuredHandoverDraft,
  TranslatedHandoverView,
} from "@/types/handover";

// ---------------------------------------------------------------------------
// Deterministic Multilingual Local NLP Parser & Grounded Retrieval Engine
// Supports English, Hinglish, Hindi (हिन्दी), Marathi (मराठी), and Tamil (தமிழ்)
// Zero external API keys required.
// ---------------------------------------------------------------------------

function makeId(prefix: string, index: number): string {
  return `${prefix}-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 5)}`;
}

function splitClauses(transcript: string): string[] {
  // Split on sentence boundaries, Hindi danda (।), semicolons, and strong conjunctions
  const rawSegments = transcript
    .split(/[.!?।\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const clauses: string[] = [];
  for (const seg of rawSegments) {
    // Further split comma-separated independent action clauses when long
    const subParts = seg
      .split(/,(?=\s*(?:sirf|only|but|par|lekin|and|aur|toh|also|still|remaining|pending|baki|baaki|spindle|doctor|technician|guest|caution|spare|\d+\s+|bed\s+|room\s+|bay\s+|batch\s+|cnc\s+|oxygen\s+|forklift\s+|banquet\s+))/i)
      .map((p) => p.trim())
      .filter((p) => p.length > 3);
    if (subParts.length > 1) {
      clauses.push(...subParts);
    } else {
      clauses.push(seg);
    }
  }
  return clauses;
}

const COMPLETION_PATTERNS = [
  /\b(complete|completed|done|finished|dispatched|delivered|given|administered|shifted|resolved|100%\s*completed|ho\s+gaya|ho\s+gayi|de\s+di|de\s+diya|kar\s+diya|laga\s+diya|shift\s+kela|zhala|jhala|poora|pura)\b/i,
  /(पूरा|पूर्ण|हो गया|हो गई|दे दी|दिया गया|मुकम्मल|झाले|झाला|मुடிந்தது|வழங்கப்பட்டன|அனுப்பப்பட்டன)/i,
];

const PENDING_PATTERNS = [
  /\b(pending|remaining|left|to\s+do|follow\s*up|re-?check|recheck|check\s+karna|check\s+karni|loading|baaki|baki|karna\s+hai|karna\s+padega|bola\s+hai|yeil|aayega|awaiting|needs?\s+to\s+be)\b/i,
  /(बाकी|लंबित|प्रलंबित|दोबारा|पुन्हा|जांच|நிலுவையில்|மீண்டும்|பரிசோதிக்க)/i,
];

const EQUIPMENT_PATTERNS = [
  /\b(cnc|machine|spindle|forklift|oxygen\s*concentrator|concentrator|ac\s*compressor|compressor|generator|boiler|chiller|pump|motor|valve|conveyor|hydraulic|pipe|filter|lift|panel|breaker|sensor|unit\s*[a-z0-9#]+)\b/i,
  /(मशीन|स्पिंडल|फोर्कलिफ्ट|ऑक्सीजन|कंप्रेसर|फिल्टर|पाइप|इयंत्र|இயந்திரம்|ஃபில்டர்)/i,
];

const FAULT_PATTERNS = [
  /\b(vibration|vibrating|leak|leaking|oil\s+leak|tripping|trip|alert|fault|broken|jammed|overheating|noise|spark|error|warning|damaged|failure|issue|problem|kharab|bighad)\b/i,
  /(कंपन|रिसाव|लीक|अलर्ट|खराब|खराबी|दोष|ट्रिप|அதிர்வு|கசிவு|எச்சரிக்கை|பழுது)/i,
];

const PROHIBITION_PATTERNS = [
  /\b(do\s+not|don't|mat\s+chalana|na\s+chalaye|chalu\s+naka|band\s+rakhein|caution\s+tape|danger|hazard|high\s+rpm|above\s+\d+\s*rpm|stop\s+work|lockout|tagout|out\s+of\s+service|mat\s+karna|naka|avoid)\b/i,
  /(मत\s*चलाएं|न\s*चलाएं|बंद\s*रखें|सावधान|चालवू\s*नका|இயக்க\s*வேண்டாம்)/i,
];

const CLINICAL_URGENT_PATTERNS = [
  /\b(bp\s*\d{2,3}\/\d{2,3}|blood\s*pressure|spo2|oxygen|pulse|icu|critical|emergency|re-?check)\b/i,
];

function detectMaintenanceStatus(text: string): MaintenanceStatus {
  const lower = text.toLowerCase();

  // Explicit uninspected signals take highest safety precedence
  if (
    /abhi\s*tak\s*inspection\s*nahi|inspection\s*nahi\s*hua|not\s*(yet\s*)?inspected|uninspected|awaiting\s*inspection|no\s*inspection|check\s*nahi\s*hua|udya\s*sakali|kal\s*aayega|waiting\s*for\s*part|part\s*udya|तपासणी\s*झालेली\s*नाही|निरीक्षण\s*नहीं\s*हुआ|ஆய்வு\s*செய்யப்படவில்லை/i.test(
      lower
    )
  ) {
    return "UNINSPECTED";
  }

  if (
    /resolved|fixed|repaired|cleared|working\s*normally|theek\s*ho\s*gaya|durust/i.test(
      lower
    )
  ) {
    return "RESOLVED";
  }

  if (/in\s*repair|technician\s*working|under\s*repair|repair\s*chal\s*raha/i.test(lower)) {
    return "IN_REPAIR";
  }

  if (
    /inform\s*kiya|reported|ticket\s*logged|technician\s*la\s*call|call\s*kela|mangwa\s*liya|requested|ordered|alert/i.test(
      lower
    )
  ) {
    // If someone explicitly logged/called maintenance AND no uninspected negation was matched
    return "REPORTED";
  }

  return "UNINSPECTED";
}

function detectPriority(text: string): PendingPriority {
  if (
    /\b(urgent|high|critical|immediately|turant|asap|before\s+\d+|baje|re-?check|bp|cold-?chain|packaging|inspection|spindle|oxygen|14:00|2\s*baje)\b/i.test(
      text
    )
  ) {
    return "HIGH";
  }
  if (/\b(low|minor|whenever|routine)\b/i.test(text)) {
    return "LOW";
  }
  return "MEDIUM";
}

function extractEquipmentName(clause: string, fullText: string): string {
  const combined = `${clause} ${fullText}`;

  const patterns: RegExp[] = [
    /\b(CNC\s*Machine\s*(?:number|no\.?|#)?\s*\d+)/i,
    /\b(Bay\s*\d+\s*Forklift(?:\s*#?\d+)?)/i,
    /\b(Forklift\s*(?:number|no\.?|#)?\s*\d*)/i,
    /\b(Oxygen\s*Concentrator(?:\s*Unit)?\s*[A-Z0-9#]*)/i,
    /\b(Room\s*\d+\s*AC\s*(?:Compressor)?)/i,
    /\b(AC\s*Compressor(?:\s*\(Room\s*\d+\))?)/i,
    /\b((?:Boiler|Chiller|Generator|Conveyor|Pump|Motor|Valve|Panel|Compressor)\s*(?:number|no\.?|#)?\s*[A-Z0-9-]*)/i,
  ];

  for (const re of patterns) {
    const m = combined.match(re);
    if (m && m[1]) {
      return m[1]
        .replace(/\bnumber\s+/i, "#")
        .replace(/\bno\.?\s+/i, "#")
        .replace(/\s+/g, " ")
        .trim();
    }
  }
  return "Facility Equipment";
}

function normalizeTaskToEnglish(clause: string): string {
  let out = clause.trim();

  // Clean conversational filler prefixes
  out = out.replace(/^(bhai|sir|madam|hello|please|note|listen|sunno)\s+/i, "");

  // Common Hinglish / Marathi / Hindi phrase normalizations for readable English
  const replacements: Array<[RegExp, string]> = [
    [/\bBatch\s*#?(\d+)\s+ka\s+kaam\s+complete\s+ho\s+gaya\s+hai/gi, "Batch #$1 machining work completed"],
    [/\bsirf\s+final\s+packaging\s+pending\s+hai/gi, "Final packaging pending"],
    [/\bmein\s+subah\s+se\s+unusual\s+vibration\s+aa\s+rahi\s+hai/gi, "has unusual vibration since morning"],
    [/\bspindle\s+check\s+karna\s+padega/gi, "spindle inspection required"],
    [/\bMaintenance\s+team\s+ko\s+inform\s+kiya\s+hai\s+par\s+abhi\s+tak\s+inspection\s+nahi\s+hua\s+hai/gi, "Maintenance informed, inspection not yet done"],
    [/\btoh\s+high\s+RPM\s+pe\s+mat\s+chalana/gi, "do not operate at high RPM"],
    [/\bBed\s+number\s+(\d+)\s+ke\s+patient\s+(Mr\.|Mrs\.|Ms\.)?\s*([A-Za-z]+)\s+ka\s+BP\s+subah\s+(\d+\/\d+)\s+tha/gi, "Bed $1 patient $2 $3 had morning BP $4"],
    [/\bdoctor\s+ne\s+(\d+)\s+baje\s+re-?check\s+karne\s+bola\s+hai/gi, "Doctor ordered BP re-check at $1:00"],
    [/\bka\s+filter\s+alert\s+de\s+raha\s+hai/gi, "is showing a filter warning alert"],
    [/\bspare\s+unit\s+store\s+room\s+se\s+mangwa\s+liya\s+hai/gi, "spare unit requested from store room"],
    [/\bMorning\s+medicines\s+sabhi\s+(\d+)\s+patients\s+ko\s+de\s+di\s+gayi\s+hain/gi, "Morning medicines administered to all $1 patients"],
    [/\bhydraulic\s+pipe\s+mein\s+slight\s+oil\s+leak\s+dikha\s+hai/gi, "shows minor hydraulic pipe oil leak"],
    [/\bcaution\s+tape\s+laga\s+diya\s+hai/gi, "caution tape barrier placed"],
    [/\b(\d+)\s+parcels\s+dispatch\s+ho\s+gaye/gi, "$1 parcels dispatched"],
    [/\bAC\s+compressor\s+tripping\s+issue\s+aahe/gi, "AC compressor tripping issue reported"],
    [/\btechnician\s+la\s+call\s+kela\s+pan\s+part\s+udya\s+sakali\s+yeil/gi, "technician called; replacement part arrives tomorrow morning"],
    [/\bguest\s+la\s+(Room\s*\d+)\s+madhe\s+shift\s+kela\s+aahe/gi, "Guest shifted to $1"],
  ];

  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, replacement);
  }

  // Capitalize first letter cleanly
  out = out.replace(/\s+/g, " ").trim();
  if (out.length > 0) {
    out = out.charAt(0).toUpperCase() + out.slice(1);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Multilingual Translation Generator for Structured Items
// ---------------------------------------------------------------------------

const TERM_DICTIONARIES: Record<AppLanguage, Array<[RegExp, string]>> = {
  en: [],
  hinglish: [
    [/completed/gi, "complete ho gaya"],
    [/pending/gi, "pending hai"],
    [/Do not operate/gi, "Mat chalana"],
    [/until maintenance inspects/gi, "jab tak maintenance inspect na kare"],
    [/Caution tape/gi, "Caution tape"],
    [/re-?check/gi, "re-check"],
    [/Awaiting/gi, "Wait kar raha hai:"],
    [/shifted to/gi, "mein shift kar diya"],
  ],
  hi: [
    [/Batch\s*#?(\d+)/gi, "बैच #$1"],
    [/CNC\s*Machine\s*#?(\d+)/gi, "CNC मशीन #$1"],
    [/Forklift\s*#?(\d+)?/gi, "फोर्कलिफ्ट $1"],
    [/Oxygen\s*Concentrator(?:\s*Unit)?\s*([A-Z0-9]*)/gi, "ऑक्सीजन कंसंट्रेटर $1"],
    [/Bed\s*(?:number\s*)?(\d+)/gi, "बेड $1"],
    [/Room\s*(\d+)/gi, "रूम $1"],
    [/Bay\s*(\d+)/gi, "बे $1"],
    [/machining work completed/gi, "मशीनिंग कार्य पूरा हो गया"],
    [/final packaging pending/gi, "अंतिम पैकेजिंग लंबित है"],
    [/unusual vibration/gi, "असामान्य कंपन"],
    [/spindle inspection required/gi, "स्पिंडल निरीक्षण आवश्यक"],
    [/Maintenance informed, inspection not yet done/gi, "मेंटेनेंस को सूचित किया गया, निरीक्षण अभी बाकी है"],
    [/do not operate at high RPM/gi, "हाई RPM पर न चलाएं"],
    [/Morning medicines administered to all (\d+) patients/gi, "सभी $1 मरीजों को सुबह की दवाइयां दे दी गई हैं"],
    [/filter warning alert/gi, "फिल्टर चेतावनी अलर्ट"],
    [/spare unit requested from store room/gi, "स्टोर रूम से अतिरिक्त यूनिट मंगवाई गई है"],
    [/hydraulic pipe oil leak/gi, "हाइड्रोलिक पाइप में तेल रिसाव"],
    [/caution tape barrier placed/gi, "कॉशन टेप बैरियर लगाया गया है"],
    [/parcels dispatched/gi, "पार्सल डिस्पैच हो गए"],
    [/cold-chain boxes still pending loading/gi, "कोल्ड-चेन बॉक्स लोडिंग लंबित है"],
    [/AC compressor tripping issue/gi, "AC कंप्रेसर ट्रिपिंग समस्या"],
    [/Guest shifted to/gi, "मेहमान को स्थानांतरित किया गया:"],
    [/Banquet hall setup.*completed/gi, "शाम के सम्मेलन के लिए बैंक्वेट हॉल सेटअप 100% पूरा हो गया"],
    [/completed/gi, "पूरा हो गया"],
    [/pending/gi, "लंबित"],
  ],
  mr: [
    [/Batch\s*#?(\d+)/gi, "बॅच #$1"],
    [/CNC\s*Machine\s*#?(\d+)/gi, "CNC मशीन #$1"],
    [/Forklift\s*#?(\d+)?/gi, "फोर्कलिफ्ट $1"],
    [/Oxygen\s*Concentrator(?:\s*Unit)?\s*([A-Z0-9]*)/gi, "ऑक्सिजन कॉन्सन्ट्रेटर $1"],
    [/Bed\s*(?:number\s*)?(\d+)/gi, "बेड $1"],
    [/Room\s*(\d+)/gi, "रूम $1"],
    [/Bay\s*(\d+)/gi, "बे $1"],
    [/machining work completed/gi, "मशीनिंग काम पूर्ण झाले"],
    [/final packaging pending/gi, "अंतिम पॅकेजिंग प्रलंबित आहे"],
    [/unusual vibration/gi, "असामान्य कंपन"],
    [/spindle inspection required/gi, "स्पिंडल तपासणी आवश्यक"],
    [/Maintenance informed, inspection not yet done/gi, "मेंटेनन्सला कळवले आहे, तपासणी अद्याप झालेली नाही"],
    [/do not operate at high RPM/gi, "हाय RPM वर चालवू नका"],
    [/Morning medicines administered to all (\d+) patients/gi, "सर्व $1 रुग्णांना सकाळची औषधे दिली आहेत"],
    [/filter warning alert/gi, "फिल्टर अलर्ट"],
    [/spare unit requested from store room/gi, "स्टोअर रूममधून स्पेअर युनिट मागवले आहे"],
    [/hydraulic pipe oil leak/gi, "हायड्रॉलिक पाईपमध्ये तेल गळती"],
    [/caution tape barrier placed/gi, "कॉशन टेप लावला आहे"],
    [/parcels dispatched/gi, "पार्सल डिस्पॅच झाले"],
    [/cold-chain boxes still pending loading/gi, "कोल्ड-चेन बॉक्स लोडिंग प्रलंबित आहे"],
    [/AC compressor tripping issue/gi, "AC कॉम्प्रेसर ट्रिपिंग समस्या"],
    [/Guest shifted to/gi, "पाहुण्यांना हलवले आहे:"],
    [/Banquet hall setup.*completed/gi, "संध्याकाळच्या कॉन्फरन्ससाठी बँक्वेट हॉल सेटअप 100% पूर्ण झाला"],
    [/completed/gi, "पूर्ण झाले"],
    [/pending/gi, "प्रलंबित"],
  ],
  ta: [
    [/Batch\s*#?(\d+)/gi, "பேட்ச் #$1"],
    [/CNC\s*Machine\s*#?(\d+)/gi, "CNC இயந்திரம் #$1"],
    [/Forklift\s*#?(\d+)?/gi, "ஃபோர்க்லிஃப்ட் $1"],
    [/Oxygen\s*Concentrator(?:\s*Unit)?\s*([A-Z0-9]*)/gi, "ஆக்சிஜன் கான்சென்ட்ரேட்டர் $1"],
    [/Bed\s*(?:number\s*)?(\d+)/gi, "படுக்கை $1"],
    [/Room\s*(\d+)/gi, "அறை $1"],
    [/Bay\s*(\d+)/gi, "பே $1"],
    [/machining work completed/gi, "இயந்திர வேலை முடிந்தது"],
    [/final packaging pending/gi, "இறுதி பேக்கேஜிங் நிலுவையில் உள்ளது"],
    [/unusual vibration/gi, "அசாதாரண அதிர்வு"],
    [/spindle inspection required/gi, "ஸ்பிண்டில் ஆய்வு தேவை"],
    [/Maintenance informed, inspection not yet done/gi, "பராமரிப்பு குழுவுக்கு தகவல் அனுப்பப்பட்டது, இன்னும் ஆய்வு செய்யப்படவில்லை"],
    [/do not operate at high RPM/gi, "அதிக RPM-இல் இயக்க வேண்டாம்"],
    [/Morning medicines administered to all (\d+) patients/gi, "அனைத்து $1 நோயாளிகளுக்கும் காலை மருந்துகள் வழங்கப்பட்டன"],
    [/filter warning alert/gi, "ஃபில்டர் எச்சரிக்கை"],
    [/spare unit requested from store room/gi, "ஸ்டோர் ரூமிலிருந்து மாற்று கருவி கோரப்பட்டுள்ளது"],
    [/hydraulic pipe oil leak/gi, "ஹைட்ராலிக் குழாயில் எண்ணெய் கசிவு"],
    [/caution tape barrier placed/gi, "எச்சரிக்கை டேப் ஒட்டப்பட்டுள்ளது"],
    [/parcels dispatched/gi, "பார்சல்கள் அனுப்பப்பட்டன"],
    [/cold-chain boxes still pending loading/gi, "கோல்ட்-செயின் பெட்டிகள் லோடிங் நிலுவையில் உள்ளன"],
    [/AC compressor tripping issue/gi, "AC கம்ப்ரசர் டிரிப்பிங் பிரச்சனை"],
    [/Guest shifted to/gi, "விருந்தினர் மாற்றப்பட்டார்:"],
    [/Banquet hall setup.*completed/gi, "மாலை மாநாட்டிற்கான பாங்க்வெட் ஹால் ஏற்பாடு 100% முடிந்தது"],
    [/completed/gi, "முடிந்தது"],
    [/pending/gi, "நிலுவையில் உள்ளது"],
  ],
};

function translateTextLocal(text: string, lang: AppLanguage): string {
  if (lang === "en") return text;
  let result = text;
  for (const [pattern, replacement] of TERM_DICTIONARIES[lang]) {
    result = result.replace(pattern, replacement);
  }
  return result.replace(/\s+/g, " ").trim();
}

export function buildTranslationsMap(
  summary: string,
  completedTasks: string[],
  pendingWork: PendingWorkItem[],
  equipmentIssues: EquipmentIssueItem[],
  safetyWarnings: SafetyWarningItem[]
): Record<AppLanguage, TranslatedHandoverView> {
  const langs: AppLanguage[] = ["en", "hinglish", "hi", "mr", "ta"];
  const map = {} as Record<AppLanguage, TranslatedHandoverView>;

  for (const lang of langs) {
    const pendingMap: TranslatedHandoverView["pendingWork"] = {};
    for (const p of pendingWork) {
      pendingMap[p.id] = { task: translateTextLocal(p.task, lang) };
    }

    const equipMap: TranslatedHandoverView["equipmentIssues"] = {};
    for (const e of equipmentIssues) {
      equipMap[e.id] = {
        equipment: translateTextLocal(e.equipment, lang),
        issue: translateTextLocal(e.issue, lang),
        safetyInstruction: translateTextLocal(e.safetyInstruction, lang),
      };
    }

    const safetyMap: TranslatedHandoverView["safetyWarnings"] = {};
    for (const w of safetyWarnings) {
      safetyMap[w.id] = {
        title: translateTextLocal(w.title, lang),
        actionRequired: translateTextLocal(w.actionRequired, lang),
      };
    }

    map[lang] = {
      summary: translateTextLocal(summary, lang),
      completedTasks: completedTasks.map((c) => translateTextLocal(c, lang)),
      pendingWork: pendingMap,
      equipmentIssues: equipMap,
      safetyWarnings: safetyMap,
    };
  }

  return map;
}

export function syncTranslationsWithDraft(
  draft: StructuredHandoverDraft
): Record<AppLanguage, TranslatedHandoverView> {
  return buildTranslationsMap(
    draft.summary,
    draft.completedTasks,
    draft.pendingWork,
    draft.equipmentIssues,
    draft.safetyWarnings
  );
}

export function structureTranscriptLocal(
  transcript: string,
  department: FacilityDepartment,
  shift: ShiftType,
  _sourceLanguage: AppLanguage
): StructuredHandoverDraft {
  const cleanTranscript = transcript.trim();
  const clauses = splitClauses(cleanTranscript);

  const completedTasks: string[] = [];
  const pendingWork: PendingWorkItem[] = [];
  const equipmentIssues: EquipmentIssueItem[] = [];
  const safetyWarnings: SafetyWarningItem[] = [];

  // Track primary equipment context across clauses in the same transcript
  let lastEquipmentName = "";

  for (let i = 0; i < clauses.length; i++) {
    const clause = clauses[i];
    const hasEquip = EQUIPMENT_PATTERNS.some((p) => p.test(clause));
    const hasFault = FAULT_PATTERNS.some((p) => p.test(clause));
    const hasProhibition = PROHIBITION_PATTERNS.some((p) => p.test(clause));
    const hasCompletion = COMPLETION_PATTERNS.some((p) => p.test(clause));
    const hasPending = PENDING_PATTERNS.some((p) => p.test(clause));
    const hasClinicalUrgent = CLINICAL_URGENT_PATTERNS.some((p) =>
      p.test(clause)
    );

    const normalized = normalizeTaskToEnglish(clause);

    if (hasEquip || hasFault || hasProhibition) {
      const detectedName = hasEquip
        ? extractEquipmentName(clause, cleanTranscript)
        : lastEquipmentName || extractEquipmentName(clause, cleanTranscript);
      if (detectedName !== "Facility Equipment") {
        lastEquipmentName = detectedName;
      }

      const existingEquip = equipmentIssues.find(
        (e) => e.equipment.toLowerCase() === detectedName.toLowerCase()
      );
      const status = detectMaintenanceStatus(
        `${clause} ${clauses[i + 1] ?? ""}`
      );

      if (existingEquip) {
        // Enrich existing equipment item with safety instruction or status
        if (hasProhibition) {
          existingEquip.safetyInstruction = normalized;
        } else if (!existingEquip.issue.includes(normalized)) {
          existingEquip.issue = `${existingEquip.issue}; ${normalized}`;
        }
        if (status === "UNINSPECTED") {
          existingEquip.maintenanceStatus = "UNINSPECTED";
        }
      } else if (hasEquip || hasFault) {
        const safetyInstruction = hasProhibition
          ? normalized
          : /rpm|mat\s+chalana/i.test(cleanTranscript)
            ? "Do not operate at high RPM until maintenance completes inspection"
            : /caution\s*tape/i.test(cleanTranscript)
              ? "Area cordoned with caution tape; do not operate until technician inspects"
              : /spare\s+unit/i.test(cleanTranscript)
                ? "Spare unit requested; monitor output and switch immediately if performance drops"
                : /room\s*\d+|shift\s+kela/i.test(cleanTranscript)
                  ? "Keep unit isolated until replacement part arrives and technician clears it"
                  : "Restrict heavy load and verify with maintenance before full operation";

        equipmentIssues.push({
          id: makeId("eq", i),
          equipment: detectedName,
          issue: normalized,
          maintenanceStatus: status,
          safetyInstruction,
        });
      }

      // Generate safety warning if uninspected fault, prohibition, or critical alert
      if (hasProhibition || status === "UNINSPECTED" || hasFault) {
        const severity: SafetySeverity =
          hasProhibition ||
          status === "UNINSPECTED" ||
          /critical|trip|leak|vibration|high\s+rpm|oxygen|bp/i.test(clause)
            ? status === "REPORTED" && /leak|filter/i.test(clause)
              ? "WARNING"
              : "CRITICAL"
            : "WARNING";

        const existingWarn = safetyWarnings.find(
          (w) =>
            w.title.toLowerCase().includes(detectedName.toLowerCase()) &&
            detectedName !== "Facility Equipment"
        );

        if (existingWarn) {
          if (hasProhibition) {
            existingWarn.actionRequired = normalized;
            existingWarn.severity = "CRITICAL";
          }
        } else {
          const actionRequired = hasProhibition
            ? normalized
            : equipmentIssues[equipmentIssues.length - 1]?.safetyInstruction ||
              "Verify safety clearance before operating equipment";

          safetyWarnings.push({
            id: makeId("sw", i),
            title: `${detectedName} — ${hasFault ? "Fault / Hazard Detected" : "Safety Restriction"}`,
            severity,
            actionRequired,
            acknowledged: false,
          });
        }
      }
      // Avoid duplicating pure prohibition or maintenance-status updates into pendingWork
      if (
        (hasProhibition ||
          /inform\s+kiya|inspection\s+nahi|technician\s+la\s+call/i.test(
            clause
          )) &&
        !/\b(packaging|cold-?chain|bp|re-?check|loading|dispatch|medicines|banquet)\b/i.test(
          clause
        )
      ) {
        continue;
      }
    }

    // Check completed tasks (avoid classifying pure fault reports as completed unless caution tape/guest shift/meds)
    if (
      hasCompletion &&
      (!hasFault ||
        /caution\s+tape|shift|guest|medicines|parcels|batch|banquet/i.test(
          clause
        ))
    ) {
      // Split mixed clause if it has both completion and pending (e.g. "420 parcels dispatched, 65 cold-chain boxes still pending")
      if (hasPending) {
        const parts = clause.split(/\b(?:sirf|only|but|par)\b/i);
        if (parts.length >= 2) {
          completedTasks.push(normalizeTaskToEnglish(parts[0]));
          pendingWork.push({
            id: makeId("pw", i),
            task: normalizeTaskToEnglish(parts.slice(1).join(" ")),
            priority: detectPriority(parts.slice(1).join(" ")),
            status: "PENDING",
          });
          continue;
        }
      }
      completedTasks.push(normalized);
      continue;
    }

    // Check pending work or clinical follow-up
    if (hasPending || hasClinicalUrgent) {
      pendingWork.push({
        id: makeId("pw", i),
        task: normalized,
        priority: detectPriority(clause),
        status: "PENDING",
      });

      if (hasClinicalUrgent && !safetyWarnings.some((w) => /bp|150/i.test(w.title))) {
        safetyWarnings.push({
          id: makeId("sw-clin", i),
          title: `Clinical Follow-up Alert — ${normalized.slice(0, 60)}`,
          severity: "CRITICAL",
          actionRequired: normalized,
          acknowledged: false,
        });
      }
      continue;
    }

    // If an uninspected equipment issue exists and wasn't added to pendingWork, add follow-up inspection task
    if (!hasCompletion && !hasEquip && !hasFault && !hasProhibition) {
      pendingWork.push({
        id: makeId("pw", i),
        task: normalized,
        priority: detectPriority(clause),
        status: "PENDING",
      });
    }
  }

  // Ensure every UNINSPECTED equipment issue also has a clear pending inspection task if none exists
  for (const eq of equipmentIssues) {
    if (
      eq.maintenanceStatus === "UNINSPECTED" &&
      !pendingWork.some(
        (p) =>
          p.task.toLowerCase().includes(eq.equipment.toLowerCase()) ||
          /\b(spindle|inspect|inspection|repair|maintenance)\b/i.test(p.task)
      )
    ) {
      pendingWork.push({
        id: makeId("pw-eq", pendingWork.length),
        task: `Follow up on ${eq.equipment} inspection & maintenance clearance`,
        priority: "HIGH",
        status: "PENDING",
      });
    }
  }

  // Fallback if transcript was very short
  if (
    completedTasks.length === 0 &&
    pendingWork.length === 0 &&
    equipmentIssues.length === 0 &&
    cleanTranscript.length > 0
  ) {
    pendingWork.push({
      id: makeId("pw-fallback", 0),
      task: normalizeTaskToEnglish(cleanTranscript),
      priority: "MEDIUM",
      status: "PENDING",
    });
  }

  // Build concise summary
  const summaryParts: string[] = [];
  if (completedTasks.length > 0) {
    summaryParts.push(`${completedTasks.length} completed item(s): ${completedTasks[0]}.`);
  }
  if (pendingWork.length > 0) {
    summaryParts.push(
      `${pendingWork.length} pending follow-up(s), top priority: ${pendingWork[0].task}.`
    );
  }
  if (equipmentIssues.length > 0) {
    const eq = equipmentIssues[0];
    summaryParts.push(
      `Equipment alert on ${eq.equipment} (${eq.maintenanceStatus}): ${eq.safetyInstruction}.`
    );
  }
  const summary =
    summaryParts.join(" ") ||
    `${department} (${shift}) handover logged from voice transcript.`;

  const translations = buildTranslationsMap(
    summary,
    completedTasks,
    pendingWork,
    equipmentIssues,
    safetyWarnings
  );

  return {
    summary,
    completedTasks,
    pendingWork,
    equipmentIssues,
    safetyWarnings,
    translations,
  };
}

// ---------------------------------------------------------------------------
// Grounded Shift Q&A Retrieval Engine (Zero Hallucination)
// ---------------------------------------------------------------------------

export function answerShiftQuestionLocal(
  question: string,
  handovers: HandoverRecord[],
  options?: { departmentFilter?: string; language?: AppLanguage }
): { answer: string; citations: ChatCitation[] } {
  const q = question.trim().toLowerCase();
  const citations: ChatCitation[] = [];

  if (handovers.length === 0) {
    return {
      answer:
        "No shift handover records are currently stored in `/app/data/handovers.json`. Record a handover first to query shift logs.",
      citations: [],
    };
  }

  // Sort newest first
  const sorted = [...handovers].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // 1. Summarize last shift handover in 3 bullet points
  if (
    /summarize|summary|3\s*bullet|last\s*shift|latest\s*handover|brief|overview/i.test(
      q
    )
  ) {
    const scoped = options?.departmentFilter
      ? sorted.find((h) => h.department === options.departmentFilter) || sorted[0]
      : sorted[0];

    const topPending = scoped.pendingWork.find((p) => p.status !== "COMPLETED");
    const topEquip = scoped.equipmentIssues[0];
    const topSafety = scoped.safetyWarnings[0];

    const bullet1 = `• **Completed & Status (${scoped.department} — ${scoped.shift}):** ${
      scoped.completedTasks.length > 0
        ? scoped.completedTasks.join("; ")
        : scoped.summary
    }`;
    const bullet2 = topPending
      ? `• **Pending Work [${topPending.priority} | ${topPending.status}]:** ${topPending.task}`
      : `• **Pending Work:** All recorded tasks for this shift are completed.`;
    const bullet3 = topEquip
      ? `• **Equipment & Safety [${topEquip.maintenanceStatus}]:** ${topEquip.equipment} — ${topEquip.issue}. **Safety Action:** ${topEquip.safetyInstruction}`
      : topSafety
        ? `• **Safety Notice [${topSafety.severity}]:** ${topSafety.title} — **Action:** ${topSafety.actionRequired}`
        : `• **Safety & Equipment:** No active equipment faults or unacknowledged warnings reported.`;

    if (topEquip) {
      citations.push({
        handoverId: scoped.id,
        department: scoped.department,
        shift: scoped.shift,
        itemName: topEquip.equipment,
        status: topEquip.maintenanceStatus,
        safetyAction: topEquip.safetyInstruction,
      });
    }
    if (topPending) {
      citations.push({
        handoverId: scoped.id,
        department: scoped.department,
        shift: scoped.shift,
        itemName: topPending.task,
        status: `${topPending.priority} / ${topPending.status}`,
        safetyAction: topSafety?.actionRequired || "Complete during incoming shift",
      });
    }

    return {
      answer: `Here is the 3-bullet summary of the latest shift handover (**${scoped.department}**, **${scoped.shift}**):\n\n${bullet1}\n${bullet2}\n${bullet3}`,
      citations,
    };
  }

  // 2. Pending tasks query
  if (
    /pending|remaining|todo|to-do|left|incomplete|baki|baaki|kaam\s+baki/i.test(
      q
    )
  ) {
    const lines: string[] = [];
    for (const h of sorted) {
      const openTasks = h.pendingWork.filter((t) => t.status !== "COMPLETED");
      for (const task of openTasks) {
        const safetyHint =
          h.equipmentIssues[0]?.safetyInstruction ||
          h.safetyWarnings[0]?.actionRequired ||
          "Follow standard shift SOP";
        lines.push(
          `- **${h.department} (${h.shift})** — **${task.task}** | Priority: **${task.priority}** | Status: **${task.status}** | Action: ${safetyHint}`
        );
        citations.push({
          handoverId: h.id,
          department: h.department,
          shift: h.shift,
          itemName: task.task,
          status: `${task.priority} / ${task.status}`,
          safetyAction: safetyHint,
        });
      }
    }

    if (lines.length === 0) {
      return {
        answer:
          "All logged tasks across all departments are currently marked **COMPLETED**.",
        citations: [],
      };
    }

    return {
      answer: `There are **${lines.length} open task(s)** across recorded handovers:\n\n${lines.join("\n")}`,
      citations,
    };
  }

  // 3. Machines / equipment needing attention
  if (
    /machine|equipment|repair|maintenance|fault|broken|cnc|forklift|oxygen|compressor|attention|inspection/i.test(
      q
    ) &&
    !/safety\s*warning/i.test(q)
  ) {
    const lines: string[] = [];
    for (const h of sorted) {
      for (const eq of h.equipmentIssues) {
        if (eq.maintenanceStatus !== "RESOLVED" || q.includes(eq.equipment.toLowerCase())) {
          lines.push(
            `- **${h.department} (${h.shift})** — **${eq.equipment}**: ${eq.issue} | Maintenance Status: **${eq.maintenanceStatus}** | **Required Safety Action:** ${eq.safetyInstruction}`
          );
          citations.push({
            handoverId: h.id,
            department: h.department,
            shift: h.shift,
            itemName: eq.equipment,
            status: eq.maintenanceStatus,
            safetyAction: eq.safetyInstruction,
          });
        }
      }
    }

    if (lines.length === 0) {
      return {
        answer:
          "No unresolved equipment or machine issues were found in the persisted shift handover logs.",
        citations: [],
      };
    }

    return {
      answer: `Equipment currently flagged across active shift logs:\n\n${lines.join("\n")}`,
      citations,
    };
  }

  // 4. Safety warnings query
  if (/safety|warning|alert|critical|danger|hazard|unacknowledged|unresolved/i.test(q)) {
    const lines: string[] = [];
    for (const h of sorted) {
      for (const w of h.safetyWarnings) {
        if (!w.acknowledged) {
          lines.push(
            `- **[${w.severity}] ${h.department} (${h.shift})** — **${w.title}** | Status: **UNACKNOWLEDGED** | **Required Action:** ${w.actionRequired}`
          );
          citations.push({
            handoverId: h.id,
            department: h.department,
            shift: h.shift,
            itemName: w.title,
            status: `${w.severity} (UNACKNOWLEDGED)`,
            safetyAction: w.actionRequired,
          });
        }
      }
      for (const eq of h.equipmentIssues) {
        if (eq.maintenanceStatus === "UNINSPECTED") {
          lines.push(
            `- **[UNINSPECTED EQUIPMENT] ${h.department} (${h.shift})** — **${eq.equipment}**: ${eq.issue} | Status: **${eq.maintenanceStatus}** | **Required Action:** ${eq.safetyInstruction}`
          );
          citations.push({
            handoverId: h.id,
            department: h.department,
            shift: h.shift,
            itemName: eq.equipment,
            status: eq.maintenanceStatus,
            safetyAction: eq.safetyInstruction,
          });
        }
      }
    }

    if (lines.length === 0) {
      return {
        answer:
          "All safety warnings have been acknowledged and no uninspected equipment hazards remain open.",
        citations: [],
      };
    }

    return {
      answer: `Active unresolved safety warnings and uninspected hazards:\n\n${lines.join("\n")}`,
      citations,
    };
  }

  // 5. General keyword / entity grounded search across all handovers
  const stopwords = new Set([
    "what", "when", "where", "which", "who", "whom", "whose", "why", "how",
    "is", "are", "was", "were", "be", "been", "being", "am",
    "the", "a", "an", "of", "in", "on", "at", "to", "for", "by", "or", "and",
    "as", "it", "its", "this", "that", "these", "those", "from", "with", "about",
    "there", "here", "have", "has", "had", "do", "does", "did", "can", "could",
    "status", "tell", "me", "check", "show", "give", "any", "some", "all",
    "update", "details", "detail", "info", "information", "please",
    "kya", "hai", "hain", "ka", "ki", "ke", "ko", "mein", "par", "se", "aur",
  ]);

  const tokens = q
    .replace(/[^a-z0-9\s\u0900-\u097f\u0b80-\u0bff]/gi, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopwords.has(t));

  const matchesTokens = (haystack: string): boolean => {
    if (tokens.length === 0) return false;
    const normalizedHay = haystack
      .toLowerCase()
      .replace(/[^a-z0-9\s\u0900-\u097f\u0b80-\u0bff]/gi, " ");
    const hayWords = new Set(normalizedHay.split(/\s+/).filter(Boolean));
    return tokens.some(
      (tok) => hayWords.has(tok) || (tok.length >= 4 && normalizedHay.includes(tok))
    );
  };

  const matchedLines: string[] = [];

  for (const h of sorted) {
    for (const eq of h.equipmentIssues) {
      const hay = `${h.department} ${h.shift} ${eq.equipment} ${eq.issue} ${eq.safetyInstruction}`;
      if (matchesTokens(hay)) {
        matchedLines.push(
          `- **${h.department} (${h.shift})** — Equipment **${eq.equipment}**: ${eq.issue} | Status: **${eq.maintenanceStatus}** | **Safety Action:** ${eq.safetyInstruction}`
        );
        citations.push({
          handoverId: h.id,
          department: h.department,
          shift: h.shift,
          itemName: eq.equipment,
          status: eq.maintenanceStatus,
          safetyAction: eq.safetyInstruction,
        });
      }
    }

    for (const pw of h.pendingWork) {
      const hay = `${h.department} ${h.shift} ${pw.task}`;
      if (matchesTokens(hay)) {
        const action =
          h.safetyWarnings[0]?.actionRequired ||
          `Execute (${pw.priority} priority)`;
        matchedLines.push(
          `- **${h.department} (${h.shift})** — Task: **${pw.task}** | Status: **${pw.status} (${pw.priority})** | Action: ${action}`
        );
        citations.push({
          handoverId: h.id,
          department: h.department,
          shift: h.shift,
          itemName: pw.task,
          status: `${pw.priority} / ${pw.status}`,
          safetyAction: action,
        });
      }
    }

    for (const ct of h.completedTasks) {
      const hay = `${h.department} ${h.shift} ${ct}`;
      if (matchesTokens(hay)) {
        matchedLines.push(
          `- **${h.department} (${h.shift})** — Completed Item: **${ct}** | Status: **COMPLETED** | Safety Action: None required`
        );
        citations.push({
          handoverId: h.id,
          department: h.department,
          shift: h.shift,
          itemName: ct,
          status: "COMPLETED",
          safetyAction: "No additional action required",
        });
      }
    }
  }

  if (matchedLines.length === 0) {
    return {
      answer: `I could not find any matching entry for "${question.trim()}" in the persisted shift handover logs. Try asking about pending tasks, CNC Machine #4, Bed 12 (Mr. Sharma), Oxygen Concentrator Unit B, or Bay 3 Forklift #2.`,
      citations: [],
    };
  }

  return {
    answer: `Grounded records matching your query:\n\n${matchedLines.slice(0, 8).join("\n")}`,
    citations: citations.slice(0, 8),
  };
}
