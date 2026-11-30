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
import { localizeDepartment, localizeShift } from "@/lib/presets-and-i18n";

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

// ---------------------------------------------------------------------------
// Multilingual Translation Generator for Structured Items
// ---------------------------------------------------------------------------

export const TERM_DICTIONARIES: Record<AppLanguage, Array<[RegExp, string]>> = {
  en: [],
  hinglish: [
    [/Batch\s*#?(\d+)/gi, "Batch #$1"],
    [/CNC\s*Machine\s*#?(\d+)/gi, "CNC Machine #$1"],
    [/Bay\s*(\d+)\s*Forklift\s*#?(\d+)?/gi, "Bay $1 Forklift #$2"],
    [/Forklift\s*#?(\d+)?/gi, "Forklift #$1"],
    [/Oxygen\s*Concentrator(?:\s*Unit)?\s*([A-Z0-9#]*)/gi, "Oxygen Concentrator $1"],
    [/Bed\s*(?:number\s*)?(\d+)/gi, "Bed #$1"],
    [/Room\s*(\d+)/gi, "Room $1"],
    [/Bay\s*(\d+)/gi, "Bay $1"],
    [/machining work completed/gi, "machining kaam complete ho gaya"],
    [/machining completed/gi, "machining complete ho gayi"],
    [/final packaging pending/gi, "final packaging pending hai"],
    [/final packaging and pallet dispatch prep/gi, "final packaging aur pallet dispatch prep"],
    [/pallet dispatch prep/gi, "pallet dispatch prep"],
    [/dimensional QC completed/gi, "dimensional QC check complete ho gaya"],
    [/spindle inspection required/gi, "spindle inspection zaroori hai"],
    [/spindle check/gi, "spindle check"],
    [/unusual vibration reported since morning/gi, "subah se unusual vibration aa rahi hai"],
    [/unusual vibration detected/gi, "unusual vibration detect hui hai"],
    [/unusual vibration/gi, "unusual vibration"],
    [/Maintenance ticket logged/gi, "Maintenance ticket log kar diya hai"],
    [/Maintenance informed, inspection not yet done/gi, "Maintenance ko inform kiya, inspection abhi baki hai"],
    [/Do not operate above (\d+)\s*RPM/gi, "$1 RPM se upar mat chalana"],
    [/Do not operate at high RPM/gi, "High RPM pe mat chalana"],
    [/Do not run at high RPM/gi, "High RPM pe mat chalana"],
    [/until maintenance completes spindle inspection/gi, "jab tak maintenance spindle inspection complete na kare"],
    [/until maintenance inspects spindle/gi, "jab tak maintenance spindle inspect na kare"],
    [/until maintenance completes inspection/gi, "jab tak maintenance inspection complete na ho"],
    [/Follow up with Maintenance on/gi, "Maintenance team se follow-up karein:"],
    [/Follow up on/gi, "Follow-up karein:"],
    [/Morning medicines administered to all (\d+) patients/gi, "Sabhi $1 patients ko morning medicines de di gayi hain"],
    [/Morning medication rounds completed for all (\d+) ICU-B patients/gi, "ICU-B ke sabhi $1 patients ka morning medication round complete ho gaya"],
    [/requires mandatory (\d+:\d+) BP re-check/gi, "ka $1 baje mandatory BP re-check required hai"],
    [/BP (\d+\/\d+) re-check at (\d+:\d+) and report to duty doctor/gi, "BP $1 ka $2 baje re-check karke doctor ko report karein"],
    [/Elevated BP \((\d+\/\d+)\) — (\d+:\d+) Re-check/gi, "High BP ($1) — $2 Re-check"],
    [/Measure BP promptly at (\d+:\d+)/gi, "$1 baje turant BP check karein"],
    [/escalate to ICU duty doctor if systolic remains >= 150/gi, "systolic >= 150 rehne par ICU duty doctor ko inform karein"],
    [/filter warning alert active/gi, "filter alert warning active hai"],
    [/filter warning alert/gi, "filter warning alert"],
    [/filter alert/gi, "filter alert"],
    [/Intake filter warning alert active/gi, "Intake filter warning alert active hai"],
    [/Spare unit requested from central store/gi, "Central store se spare unit mangwa liya hai"],
    [/spare unit requested from store room/gi, "Store room se spare unit mangwaya hai"],
    [/Confirm arrival and swap spare unit for/gi, "Spare unit receive karke swap confirm karein:"],
    [/switch patient immediately if O2 flow drops/gi, "O2 flow kam hone par patient ko turant switch karein"],
    [/hydraulic pipe oil leak/gi, "hydraulic pipe mein oil leak"],
    [/Minor hydraulic oil leak near lift pipe/gi, "Lift pipe ke paas minor hydraulic oil leak"],
    [/caution tape barrier placed/gi, "caution tape barrier laga diya hai"],
    [/Caution tape perimeter placed around/gi, "Caution tape perimeter laga diya gaya hai:"],
    [/Keep Bay (\d+) cordoned with caution tape/gi, "Bay $1 mein caution tape banaye rakhein"],
    [/do not lift pallets with Forklift #?(\d+) until repaired/gi, "Repair tak Forklift $1 se pallet na uthayein"],
    [/Caution taped; keep Forklift #?(\d+) parked and out of service/gi, "Caution tape laga hai; Forklift $1 park rakhein aur use na karein"],
    [/Slip & Lift Hazard/gi, "Slip aur Lift Hazard"],
    [/standard parcels manifested and dispatched in night wave/gi, "Night wave mein standard parcels dispatch ho gaye"],
    [/parcels dispatched/gi, "parcels dispatch ho gaye"],
    [/cold-chain boxes still pending loading/gi, "cold-chain boxes dock loading pending hai"],
    [/cold-chain boxes are pending dock loading/gi, "cold-chain boxes dock loading ke liye pending hain"],
    [/maintain 2°C–8°C/gi, "2°C–8°C maintain karein"],
    [/AC compressor tripping issue/gi, "AC compressor tripping issue"],
    [/Guest shifted to/gi, "Guest ko shift kiya:"],
    [/Banquet hall setup.*completed/gi, "Banquet hall conference setup 100% complete ho gaya"],
    [/completed/gi, "complete ho gaya"],
    [/pending/gi, "pending hai"],
    [/high priority/gi, "high priority"],
    [/Do not operate/gi, "Mat chalana"],
    [/Caution tape/gi, "Caution tape"],
    [/re-?check/gi, "re-check"],
    [/Awaiting/gi, "Wait kar raha hai:"],
    [/shifted to/gi, "mein shift kar diya"],
    [/Verify area safety/gi, "Area safety verify karein"],
    [/Verify safety clearance/gi, "Safety clearance verify karein"],
  ],
  hi: [
    [/Batch\s*#?(\d+)/gi, "बैच #$1"],
    [/CNC\s*Machine\s*#?(\d+)/gi, "CNC मशीन #$1"],
    [/Bay\s*(\d+)\s*Forklift\s*#?(\d+)?/gi, "बे $1 फोर्कलिफ्ट #$2"],
    [/Forklift\s*#?(\d+)?/gi, "फोर्कलिफ्ट $1"],
    [/Oxygen\s*Concentrator(?:\s*Unit)?\s*([A-Z0-9#]*)/gi, "ऑक्सीजन कंसंट्रेटर $1"],
    [/Bed\s*(?:number\s*)?(\d+)/gi, "बेड $1"],
    [/Room\s*(\d+)/gi, "कमरा $1"],
    [/Bay\s*(\d+)/gi, "बे $1"],
    [/machining work completed/gi, "मशीनिंग कार्य पूरा हो गया"],
    [/machining completed/gi, "मशीनिंग पूरी हो गई"],
    [/final packaging pending/gi, "अंतिम पैकेजिंग लंबित है"],
    [/final packaging and pallet dispatch prep/gi, "अंतिम पैकेजिंग और पैलेट डिस्पैच तैयारी"],
    [/pallet dispatch prep/gi, "पैलेट डिस्पैच तैयारी"],
    [/dimensional QC completed/gi, "डायमेंशनल गुणवत्ता जांच पूरी हुई"],
    [/spindle inspection required/gi, "स्पिंडल निरीक्षण आवश्यक"],
    [/spindle check/gi, "स्पिंडल जांच"],
    [/unusual vibration reported since morning/gi, "सुबह से स्पिंडल में असामान्य कंपन आ रहा है"],
    [/unusual vibration detected/gi, "असामान्य कंपन पाया गया"],
    [/unusual vibration/gi, "असामान्य कंपन"],
    [/Maintenance ticket logged for/gi, "के लिए मेंटेनेंस टिकट दर्ज किया गया:"],
    [/Maintenance ticket logged/gi, "मेंटेनेंस टिकट दर्ज किया गया"],
    [/Maintenance informed, inspection not yet done/gi, "मेंटेनेंस को सूचित किया गया, निरीक्षण अभी बाकी है"],
    [/Do not operate above (\d+)\s*RPM/gi, "$1 RPM से ऊपर न चलाएं"],
    [/Do not operate at high RPM/gi, "हाई RPM पर न चलाएं"],
    [/Do not run at high RPM/gi, "हाई RPM पर न चलाएं"],
    [/until maintenance completes spindle inspection/gi, "जब तक मेंटेनेंस स्पिंडल निरीक्षण पूरा न करे"],
    [/until maintenance inspects spindle/gi, "जब तक मेंटेनेंस द्वारा स्पिंडल जांच न हो"],
    [/until maintenance completes inspection/gi, "जब तक मेंटेनेंस निरीक्षण पूरा न हो"],
    [/Follow up with Maintenance on/gi, "मेंटेनेंस से फॉलो-अप करें:"],
    [/Follow up on/gi, "फॉलो-अप करें:"],
    [/Morning medicines administered to all (\d+) patients/gi, "सभी $1 मरीजों को सुबह की दवाइयां दे दी गई हैं"],
    [/Morning medication rounds completed for all (\d+) ICU-B patients/gi, "ICU-B के सभी $1 मरीजों के लिए सुबह की दवा का राउंड पूरा हुआ"],
    [/requires mandatory (\d+:\d+) BP re-check/gi, "का $1 बजे अनिवार्य बीपी पुनः परीक्षण आवश्यक है"],
    [/BP (\d+\/\d+) re-check at (\d+:\d+) and report to duty doctor/gi, "बेड बीपी $1 की $2 बजे पुनः जांच करें और ड्यूटी डॉक्टर को सूचित करें"],
    [/Elevated BP \((\d+\/\d+)\) — (\d+:\d+) Re-check/gi, "बढ़ा हुआ बीपी ($1) — $2 बजे पुनः जांच"],
    [/Measure BP promptly at (\d+:\d+)/gi, "$1 बजे तुरंत बीपी मापें"],
    [/escalate to ICU duty doctor if systolic remains >= 150/gi, "सिस्टोलिक >= 150 रहने पर ड्यूटी डॉक्टर को सूचित करें"],
    [/filter warning alert active/gi, "फिल्टर चेतावनी अलर्ट सक्रिय है"],
    [/filter warning alert/gi, "फिल्टर चेतावनी अलर्ट"],
    [/filter alert/gi, "फिल्टर अलर्ट"],
    [/Intake filter warning alert active/gi, "इनटेक फिल्टर चेतावनी अलर्ट सक्रिय है"],
    [/Spare unit requested from central store/gi, "सेंट्रल स्टोर से अतिरिक्त यूनिट मंगवाई गई"],
    [/spare unit requested from store room/gi, "स्टोर रूम से अतिरिक्त यूनिट मंगवाई गई है"],
    [/Confirm arrival and swap spare unit for/gi, "अतिरिक्त यूनिट आने की पुष्टि करें और बदलें:"],
    [/switch patient immediately if O2 flow drops/gi, "ऑक्सीजन प्रवाह कम होने पर तुरंत बदलें"],
    [/hydraulic pipe oil leak/gi, "हाइड्रोलिक पाइप में तेल रिसाव"],
    [/Minor hydraulic oil leak near lift pipe/gi, "लिफ्ट पाइप के पास हल्का हाइड्रोलिक तेल रिसाव"],
    [/caution tape barrier placed/gi, "कॉशन टेप बैरियर लगाया गया है"],
    [/Caution tape perimeter placed around/gi, "चारों ओर कॉशन टेप लगाया गया:"],
    [/Keep Bay (\d+) cordoned with caution tape/gi, "बे $1 में कॉशन टेप बनाए रखें"],
    [/do not lift pallets with Forklift #?(\d+) until repaired/gi, "मरम्मत तक फोर्कलिफ्ट $1 से पैलेट न उठाएं"],
    [/Caution taped; keep Forklift #?(\d+) parked and out of service/gi, "कॉशन टेप लगा है; फोर्कलिफ्ट $1 को पार्क रखें और उपयोग न करें"],
    [/Slip & Lift Hazard/gi, "फिसलन और लिफ्ट खतरा"],
    [/standard parcels manifested and dispatched in night wave/gi, "रात की शिफ्ट में 420 मानक पार्सल डिस्पैच किए गए"],
    [/parcels dispatched/gi, "पार्सल डिस्पैच हो गए"],
    [/cold-chain boxes still pending loading/gi, "कोल्ड-चेन बॉक्स लोडिंग लंबित है"],
    [/cold-chain boxes are pending dock loading/gi, "कोल्ड-चेन बॉक्स डॉक लोडिंग के लिए लंबित हैं"],
    [/maintain 2°C–8°C/gi, "2°C–8°C तापमान बनाए रखें"],
    [/AC compressor tripping issue/gi, "AC कंप्रेसर ट्रिपिंग समस्या"],
    [/Guest shifted to/gi, "मेहमान को स्थानांतरित किया गया:"],
    [/Banquet hall setup.*completed/gi, "शाम के सम्मेलन के लिए बैंक्वेट हॉल सेटअप 100% पूरा हो गया"],
    [/completed/gi, "पूरा हो गया"],
    [/pending/gi, "लंबित"],
    [/high priority/gi, "उच्च प्राथमिकता"],
    [/Do not operate/gi, "न चलाएं"],
    [/Caution tape/gi, "कॉशन टेप"],
    [/re-?check/gi, "पुनः जांच"],
    [/Awaiting/gi, "प्रतीक्षारत:"],
    [/shifted to/gi, "में स्थानांतरित किया"],
    [/Verify area safety/gi, "क्षेत्र की सुरक्षा सत्यापित करें"],
    [/Verify safety clearance/gi, "सुरक्षा मंजूरी सत्यापित करें"],
  ],
  mr: [
    [/Batch\s*#?(\d+)/gi, "बॅच #$1"],
    [/CNC\s*Machine\s*#?(\d+)/gi, "CNC मशीन #$1"],
    [/Bay\s*(\d+)\s*Forklift\s*#?(\d+)?/gi, "बे $1 फोर्कलिफ्ट #$2"],
    [/Forklift\s*#?(\d+)?/gi, "फोर्कलिफ्ट $1"],
    [/Oxygen\s*Concentrator(?:\s*Unit)?\s*([A-Z0-9#]*)/gi, "ऑक्सिजन कॉन्सन्ट्रेटर $1"],
    [/Bed\s*(?:number\s*)?(\d+)/gi, "बेड $1"],
    [/Room\s*(\d+)/gi, "खोली $1"],
    [/Bay\s*(\d+)/gi, "बे $1"],
    [/machining work completed/gi, "मशीनिंग काम पूर्ण झाले"],
    [/machining completed/gi, "मशीनिंग काम पूर्ण झाले"],
    [/final packaging pending/gi, "अंतिम पॅकेजिंग प्रलंबित आहे"],
    [/final packaging and pallet dispatch prep/gi, "अंतिम पॅकेजिंग आणि पॅलेट डिस्पॅच तयारी"],
    [/pallet dispatch prep/gi, "पॅलेट डिस्पॅच तयारी"],
    [/dimensional QC completed/gi, "डायमेंशनल गुणवत्ता तपासणी पूर्ण झाली"],
    [/spindle inspection required/gi, "स्पिंडल तपासणी आवश्यक"],
    [/spindle check/gi, "स्पिंडल तपासणी"],
    [/unusual vibration reported since morning/gi, "सकाळपासून स्पिंडलमध्ये असामान्य कंपन जाणवत आहे"],
    [/unusual vibration detected/gi, "असामान्य कंपन आढळले"],
    [/unusual vibration/gi, "असामान्य कंपन"],
    [/Maintenance ticket logged for/gi, "साठी मेंटेनन्स तिकीट नोंदवले:"],
    [/Maintenance ticket logged/gi, "मेंटेनन्स तिकीट नोंदवले गेले"],
    [/Maintenance informed, inspection not yet done/gi, "मेंटेनन्सला कळवले आहे, तपासणी अद्याप झालेली नाही"],
    [/Do not operate above (\d+)\s*RPM/gi, "$1 RPM पेक्षा जास्त वेगाने चालवू नका"],
    [/Do not operate at high RPM/gi, "हाय RPM वर चालवू नका"],
    [/Do not run at high RPM/gi, "हाय RPM वर चालवू नका"],
    [/until maintenance completes spindle inspection/gi, "मेंटेनन्स स्पिंडल तपासणी पूर्ण होईपर्यंत"],
    [/until maintenance inspects spindle/gi, "मेंटेनन्स तपासणी होईपर्यंत"],
    [/until maintenance completes inspection/gi, "मेंटेनन्स तपासणी पूर्ण होईपर्यंत"],
    [/Follow up with Maintenance on/gi, "मेंटेनन्सकडे पाठपुरावा करा:"],
    [/Follow up on/gi, "पाठपुरावा करा:"],
    [/Morning medicines administered to all (\d+) patients/gi, "सर्व $1 रुग्णांना सकाळची औषधे दिली आहेत"],
    [/Morning medication rounds completed for all (\d+) ICU-B patients/gi, "ICU-B मधील सर्व $1 रुग्णांची सकाळची औषधे पूर्ण झाली आहेत"],
    [/requires mandatory (\d+:\d+) BP re-check/gi, "यांची $1 वाजता पुन्हा तपासणी आवश्यक आहे"],
    [/BP (\d+\/\d+) re-check at (\d+:\d+) and report to duty doctor/gi, "बीपी $1 ची $2 वाजता पुन्हा तपासणी करून डॉक्टरांना कळवा"],
    [/Elevated BP \((\d+\/\d+)\) — (\d+:\d+) Re-check/gi, "वाढलेला बीपी ($1) — $2 वाजता तपासणी"],
    [/Measure BP promptly at (\d+:\d+)/gi, "$1 वाजता त्वरित बीपी तपासा"],
    [/escalate to ICU duty doctor if systolic remains >= 150/gi, ">= 150 राहिल्यास ड्युटी डॉक्टरांना कळवा"],
    [/filter warning alert active/gi, "फिल्टर चेतावणी अलर्ट सक्रिय आहे"],
    [/filter warning alert/gi, "फिल्टर अलर्ट"],
    [/filter alert/gi, "फिल्टर अलर्ट"],
    [/Intake filter warning alert active/gi, "इनटेक फिल्टर चेतावणी अलर्ट सक्रिय आहे"],
    [/Spare unit requested from central store/gi, "सेंट्रल स्टोअरमधून स्पेअर युनिट मागवले आहे"],
    [/spare unit requested from store room/gi, "स्टोअर रूममधून स्पेअर युनिट मागवले आहे"],
    [/Confirm arrival and swap spare unit for/gi, "स्पेअर युनिट आल्याची खात्री करून बदला:"],
    [/switch patient immediately if O2 flow drops/gi, "O2 फ्लो कमी झाल्यास त्वरित बदला"],
    [/hydraulic pipe oil leak/gi, "हायड्रॉलिक पाईपमध्ये तेल गळती"],
    [/Minor hydraulic oil leak near lift pipe/gi, "लिफ्ट पाईपजवळ किरकोळ हायड्रॉलिक तेल गळती"],
    [/caution tape barrier placed/gi, "कॉशन टेप लावला आहे"],
    [/Caution tape perimeter placed around/gi, "भोवती कॉशन टेप लावला आहे:"],
    [/Keep Bay (\d+) cordoned with caution tape/gi, "बे $1 मध्ये कॉशन टेप कायम ठेवा"],
    [/do not lift pallets with Forklift #?(\d+) until repaired/gi, "दुरुस्ती होईपर्यंत फोर्कलिफ्ट $1 वापरू नका"],
    [/Caution taped; keep Forklift #?(\d+) parked and out of service/gi, "कॉशन टेप लावला आहे; तंत्रज्ञाने तपासेपर्यंत फोर्कलिफ्ट $1 वापरू नका"],
    [/Slip & Lift Hazard/gi, "घसरणे व लिफ्ट धोका"],
    [/standard parcels manifested and dispatched in night wave/gi, "रात्रीच्या शिफ्टमध्ये मानक पार्सल डिस्पॅच झाले"],
    [/parcels dispatched/gi, "पार्सल डिस्पॅच झाले"],
    [/cold-chain boxes still pending loading/gi, "कोल्ड-चेन बॉक्स लोडिंग प्रलंबित आहे"],
    [/cold-chain boxes are pending dock loading/gi, "कोल्ड-चेन बॉक्स डॉक लोडिंगसाठी प्रलंबित आहेत"],
    [/maintain 2°C–8°C/gi, "2°C–8°C तापमान राखा"],
    [/AC compressor tripping issue/gi, "AC कॉम्प्रेसर ट्रिपिंग समस्या"],
    [/Guest shifted to/gi, "पाहुण्यांना हलवले आहे:"],
    [/Banquet hall setup.*completed/gi, "संध्याकाळच्या कॉन्फरन्ससाठी बँक्वेट हॉल सेटअप 100% पूर्ण झाला"],
    [/completed/gi, "पूर्ण झाले"],
    [/pending/gi, "प्रलंबित"],
    [/high priority/gi, "उच्च प्राधान्य"],
    [/Do not operate/gi, "चालवू नका"],
    [/Caution tape/gi, "कॉशन टेप"],
    [/re-?check/gi, "पुन्हा तपासणी"],
    [/Awaiting/gi, "प्रतीक्षेत:"],
    [/shifted to/gi, "मध्ये हलवले"],
    [/Verify area safety/gi, "परिसराची सुरक्षा तपासा"],
    [/Verify safety clearance/gi, "सुरक्षा मंजुरी तपासा"],
  ],
  ta: [
    [/Batch\s*#?(\d+)/gi, "பேட்ச் #$1"],
    [/CNC\s*Machine\s*#?(\d+)/gi, "CNC இயந்திரம் #$1"],
    [/Bay\s*(\d+)\s*Forklift\s*#?(\d+)?/gi, "பே $1 ஃபோர்க்லிஃப்ட் #$2"],
    [/Forklift\s*#?(\d+)?/gi, "ஃபோர்க்லிஃப்ட் $1"],
    [/Oxygen\s*Concentrator(?:\s*Unit)?\s*([A-Z0-9#]*)/gi, "ஆக்சிஜன் கான்சென்ட்ரேட்டர் $1"],
    [/Bed\s*(?:number\s*)?(\d+)/gi, "படுக்கை $1"],
    [/Room\s*(\d+)/gi, "அறை $1"],
    [/Bay\s*(\d+)/gi, "பே $1"],
    [/machining work completed/gi, "இயந்திர வேலை முடிந்தது"],
    [/machining completed/gi, "இயந்திர வேலை முடிந்தது"],
    [/final packaging pending/gi, "இறுதி பேக்கேஜிங் நிலுவையில் உள்ளது"],
    [/final packaging and pallet dispatch prep/gi, "இறுதி பேக்கேஜிங் மற்றும் அனுப்புதல் தயாரிப்பு"],
    [/pallet dispatch prep/gi, "அனுப்புதல் தயாரிப்பு"],
    [/dimensional QC completed/gi, "தரப் பரிசோதனை முடிந்தது"],
    [/spindle inspection required/gi, "ஸ்பிண்டில் ஆய்வு தேவை"],
    [/spindle check/gi, "ஸ்பிண்டில் ஆய்வு"],
    [/unusual vibration reported since morning/gi, "காலையிலிருந்து ஸ்பிண்டிலில் அசாதாரண அதிர்வு உள்ளது"],
    [/unusual vibration detected/gi, "அசாதாரண அதிர்வு கண்டறியப்பட்டது"],
    [/unusual vibration/gi, "அசாதாரண அதிர்வு"],
    [/Maintenance ticket logged for/gi, "பராமரிப்பு கோரிக்கை பதிவு செய்யப்பட்டது:"],
    [/Maintenance ticket logged/gi, "பராமரிப்பு கோரிக்கை பதிவு செய்யப்பட்டது"],
    [/Maintenance informed, inspection not yet done/gi, "பராமரிப்பு குழுவுக்கு தகவல் அனுப்பப்பட்டது, இன்னும் ஆய்வு செய்யப்படவில்லை"],
    [/Do not operate above (\d+)\s*RPM/gi, "$1 RPM-க்கு மேல் இயக்க வேண்டாம்"],
    [/Do not operate at high RPM/gi, "அதிக RPM-இல் இயக்க வேண்டாம்"],
    [/Do not run at high RPM/gi, "அதிக RPM-இல் இயக்க வேண்டாம்"],
    [/until maintenance completes spindle inspection/gi, "பராமரிப்பு ஆய்வு முடியும் வரை"],
    [/until maintenance inspects spindle/gi, "பராமரிப்பு குழு ஆய்வு செய்யும் வரை"],
    [/until maintenance completes inspection/gi, "பராமரிப்பு ஆய்வு முடியும் வரை"],
    [/Follow up with Maintenance on/gi, "பராமரிப்பு குழுவை பின்தொடரவும்:"],
    [/Follow up on/gi, "பின்தொடரவும்:"],
    [/Morning medicines administered to all (\d+) patients/gi, "அனைத்து $1 நோயாளிகளுக்கும் காலை மருந்துகள் வழங்கப்பட்டன"],
    [/Morning medication rounds completed for all (\d+) ICU-B patients/gi, "ICU-B-இல் உள்ள அனைத்து $1 நோயாளிகளுக்கும் காலை மருந்துகள் வழங்கப்பட்டன"],
    [/requires mandatory (\d+:\d+) BP re-check/gi, "BP-ஐ $1 மணிக்கு மீண்டும் பரிசோதிக்க வேண்டும்"],
    [/BP (\d+\/\d+) re-check at (\d+:\d+) and report to duty doctor/gi, "BP $1-ஐ $2 மணிக்கு மீண்டும் பரிசோதித்து மருத்துவரிடம் தெரிவிக்கவும்"],
    [/Elevated BP \((\d+\/\d+)\) — (\d+:\d+) Re-check/gi, "அதிக BP ($1) — $2 பரிசோதனை"],
    [/Measure BP promptly at (\d+:\d+)/gi, "$1 மணிக்கு உடனே BP பரிசோதிக்கவும்"],
    [/escalate to ICU duty doctor if systolic remains >= 150/gi, ">= 150 இருந்தால் மருத்துவருக்கு தெரிவிக்கவும்"],
    [/filter warning alert active/gi, "ஃபில்டர் எச்சரிக்கை செயலில் உள்ளது"],
    [/filter warning alert/gi, "ஃபில்டர் எச்சரிக்கை"],
    [/filter alert/gi, "ஃபில்டர் எச்சரிக்கை"],
    [/Intake filter warning alert active/gi, "இன்டேக் ஃபில்டர் எச்சரிக்கை செயலில் உள்ளது"],
    [/Spare unit requested from central store/gi, "மத்திய ஸ்டோரிலிருந்து மாற்று கருவி கோரப்பட்டுள்ளது"],
    [/spare unit requested from store room/gi, "ஸ்டோர் ரூமிலிருந்து மாற்று கருவி கோரப்பட்டுள்ளது"],
    [/Confirm arrival and swap spare unit for/gi, "மாற்று கருவியைப் பெற்று மாற்றவும்:"],
    [/switch patient immediately if O2 flow drops/gi, "O2 அளவு குறைந்தால் உடனே மாற்றவும்"],
    [/hydraulic pipe oil leak/gi, "ஹைட்ராலிக் குழாயில் எண்ணெய் கசிவு"],
    [/Minor hydraulic oil leak near lift pipe/gi, "லிஃப்ட் குழாயில் சிறிய ஹைட்ராலிக் எண்ணெய் கசிவு"],
    [/caution tape barrier placed/gi, "எச்சரிக்கை டேப் ஒட்டப்பட்டுள்ளது"],
    [/Caution tape perimeter placed around/gi, "சுற்றி எச்சரிக்கை டேப் அமைக்கப்பட்டது:"],
    [/Keep Bay (\d+) cordoned with caution tape/gi, "பே $1-இல் எச்சரிக்கை டேப் வைத்திருக்கவும்"],
    [/do not lift pallets with Forklift #?(\d+) until repaired/gi, "பழுது நீங்கும் வரை ஃபோர்க்லிஃப்ட் $1-ஐ இயக்க வேண்டாம்"],
    [/Caution taped; keep Forklift #?(\d+) parked and out of service/gi, "எச்சரிக்கை டேப் ஒட்டப்பட்டுள்ளது; ஆய்வு செய்யும் வரை ஃபோர்க்லிஃப்ட் $1-ஐ பயன்படுத்த வேண்டாம்"],
    [/Slip & Lift Hazard/gi, "வழுக்கும் மற்றும் தூக்கும் அபாயம்"],
    [/standard parcels manifested and dispatched in night wave/gi, "இரவு ஷிப்டில் பார்சல்கள் அனுப்பப்பட்டன"],
    [/parcels dispatched/gi, "பார்சல்கள் அனுப்பப்பட்டன"],
    [/cold-chain boxes still pending loading/gi, "கோல்ட்-செயின் பெட்டிகள் லோடிங் நிலுவையில் உள்ளன"],
    [/cold-chain boxes are pending dock loading/gi, "கோல்ட்-செயின் பெட்டிகள் டாக் லோடிங்கிற்கு நிலுவையில் உள்ளன"],
    [/maintain 2°C–8°C/gi, "2°C–8°C பராமரிக்கவும்"],
    [/AC compressor tripping issue/gi, "AC கம்ப்ரசர் டிரிப்பிங் பிரச்சனை"],
    [/Guest shifted to/gi, "விருந்தினர் மாற்றப்பட்டார்:"],
    [/Banquet hall setup.*completed/gi, "மாலை மாநாட்டிற்கான பாங்க்வெட் ஹால் ஏற்பாடு 100% முடிந்தது"],
    [/completed/gi, "முடிந்தது"],
    [/pending/gi, "நிலுவையில் உள்ளது"],
    [/high priority/gi, "அவசரம்"],
    [/Do not operate/gi, "இயக்க வேண்டாம்"],
    [/Caution tape/gi, "எச்சரிக்கை டேப்"],
    [/re-?check/gi, "மீண்டும் பரிசோதனை"],
    [/Awaiting/gi, "காத்திருக்கிறது:"],
    [/shifted to/gi, "மாற்றப்பட்டது"],
    [/Verify area safety/gi, "பகுதியின் பாதுகாப்பை சரிபார்க்கவும்"],
    [/Verify safety clearance/gi, "பாதுகாப்பு அனுமதியை சரிபார்க்கவும்"],
  ],
};

export function translateTextLocal(text: string, lang: AppLanguage): string {
  if (!text) return "";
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
  const existing =
    draft.translations || ({} as Record<AppLanguage, TranslatedHandoverView>);
  const langs: AppLanguage[] = ["en", "hinglish", "hi", "mr", "ta"];
  const freshMap = buildTranslationsMap(
    draft.summary,
    draft.completedTasks,
    draft.pendingWork,
    draft.equipmentIssues,
    draft.safetyWarnings
  );

  const merged = {} as Record<AppLanguage, TranslatedHandoverView>;

  for (const lang of langs) {
    const ex = existing[lang];
    const fr = freshMap[lang];
    if (!ex) {
      merged[lang] = fr;
      continue;
    }

    const summary = ex.summary?.trim() ? ex.summary : fr.summary;

    const completedTasks =
      Array.isArray(ex.completedTasks) &&
      ex.completedTasks.length === draft.completedTasks.length
        ? ex.completedTasks
        : fr.completedTasks;

    const pendingWork: Record<string, { task: string }> = {};
    for (const p of draft.pendingWork) {
      pendingWork[p.id] = {
        task:
          ex.pendingWork?.[p.id]?.task?.trim() ||
          fr.pendingWork[p.id]?.task ||
          p.task,
      };
    }

    const equipmentIssues: Record<
      string,
      { equipment: string; issue: string; safetyInstruction: string }
    > = {};
    for (const eq of draft.equipmentIssues) {
      equipmentIssues[eq.id] = {
        equipment:
          ex.equipmentIssues?.[eq.id]?.equipment?.trim() ||
          fr.equipmentIssues[eq.id]?.equipment ||
          eq.equipment,
        issue:
          ex.equipmentIssues?.[eq.id]?.issue?.trim() ||
          fr.equipmentIssues[eq.id]?.issue ||
          eq.issue,
        safetyInstruction:
          ex.equipmentIssues?.[eq.id]?.safetyInstruction?.trim() ||
          fr.equipmentIssues[eq.id]?.safetyInstruction ||
          eq.safetyInstruction,
      };
    }

    const safetyWarnings: Record<
      string,
      { title: string; actionRequired: string }
    > = {};
    for (const sw of draft.safetyWarnings) {
      safetyWarnings[sw.id] = {
        title:
          ex.safetyWarnings?.[sw.id]?.title?.trim() ||
          fr.safetyWarnings[sw.id]?.title ||
          sw.title,
        actionRequired:
          ex.safetyWarnings?.[sw.id]?.actionRequired?.trim() ||
          fr.safetyWarnings[sw.id]?.actionRequired ||
          sw.actionRequired,
      };
    }

    merged[lang] = {
      summary,
      completedTasks,
      pendingWork,
      equipmentIssues,
      safetyWarnings,
    };
  }

  return merged;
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

function getLocalizedLabels(lang: AppLanguage) {
  switch (lang) {
    case "hinglish":
      return {
        priority: "Priority",
        status: "Status",
        action: "Action",
        equipment: "Equipment",
        task: "Task",
        completedItem: "Completed Item",
        requiredAction: "Zaroori Safety Action",
        allCompleted: "Is shift ke sabhi logged tasks complete ho chuke hain.",
        noAlerts: "Koi active equipment fault ya unacknowledged warning report nahi hai.",
        noOpenTasks: "Sabhi departments ke logged tasks abhi **COMPLETED** hain.",
        noEquipIssues: "Persisted shift handover logs mein koi unresolved equipment ya machine issue nahi mila.",
        noSafetyWarnings: "Sabhi safety warnings acknowledge ho chuki hain aur koi hazard open nahi hai.",
        emptyLogs: "Abhi koi shift handover records store nahi hain. Shift logs query karne ke liye pehle ek handover record karein.",
        summaryIntro: (dept: string, shift: string) => `Latest shift handover (**${dept}**, **${shift}**) ka 3-bullet summary:`,
        bulletCompleted: (dept: string, shift: string) => `• **Completed aur Status (${dept} — ${shift}):**`,
        bulletPending: (prio: string, stat: string) => `• **Pending Kaam [${prio} | ${stat}]:**`,
        bulletEquip: (stat: string) => `• **Equipment aur Safety [${stat}]:**`,
        bulletSafety: (sev: string) => `• **Safety Notice [${sev}]:**`,
        safetyNoticePrefix: "Safety Notice",
        openTasksHeader: (count: number) => `Recorded handovers mein **${count} open task(s)** baki hain:\n\n`,
        equipHeader: "Active shift logs mein yeh equipment flagged hain:\n\n",
        safetyHeader: "Active unresolved safety warnings aur uninspected hazards:\n\n",
        groundedHeader: "Aapki query se match hone wale grounded records:\n\n",
        noMatch: (q: string) => `Persisted logs mein "${q}" ke liye koi matching record nahi mila. Aap pending tasks, CNC Machine #4, Bed 12, Oxygen Concentrator ya Bay 3 Forklift ke baare mein pooch sakte hain.`,
      };
    case "hi":
      return {
        priority: "प्राथमिकता",
        status: "स्थिति",
        action: "कार्रवाई",
        equipment: "उपकरण",
        task: "कार्य",
        completedItem: "पूर्ण कार्य",
        requiredAction: "आवश्यक सुरक्षा कार्रवाई",
        allCompleted: "इस शिफ्ट के सभी दर्ज कार्य पूरे हो चुके हैं।",
        noAlerts: "कोई सक्रिय उपकरण खराबी या चेतावनी दर्ज नहीं है।",
        noOpenTasks: "सभी विभागों के दर्ज कार्य वर्तमान में **पूर्ण** हैं।",
        noEquipIssues: "शिफ्ट हैंडओवर लॉग में कोई अनसुलझी उपकरण या मशीन समस्या नहीं मिली।",
        noSafetyWarnings: "सभी सुरक्षा चेतावनियां स्वीकार कर ली गई हैं और कोई अनिरीक्षित खतरा खुला नहीं है।",
        emptyLogs: "वर्तमान में कोई शिफ्ट हैंडओवर रिकॉर्ड संग्रहीत नहीं है। शिफ्ट लॉग क्वेरी करने के लिए पहले एक हैंडओवर रिकॉर्ड करें।",
        summaryIntro: (dept: string, shift: string) => `नवीनतम शिफ्ट हैंडओवर (**${dept}**, **${shift}**) का 3-बिंदु सारांश:`,
        bulletCompleted: (dept: string, shift: string) => `• **पूर्ण कार्य और स्थिति (${dept} — ${shift}):**`,
        bulletPending: (prio: string, stat: string) => `• **लंबित कार्य [${prio} | ${stat}]:**`,
        bulletEquip: (stat: string) => `• **उपकरण और सुरक्षा [${stat}]:**`,
        bulletSafety: (sev: string) => `• **सुरक्षा नोटिस [${sev}]:**`,
        safetyNoticePrefix: "सुरक्षा नोटिस",
        openTasksHeader: (count: number) => `दर्ज हैंडओवर में **${count} खुले कार्य** लंबित हैं:\n\n`,
        equipHeader: "सक्रिय शिफ्ट लॉग में वर्तमान में ये उपकरण चिह्नित हैं:\n\n",
        safetyHeader: "सक्रिय अनसुलझी सुरक्षा चेतावनियां और अनिरीक्षित खतरे:\n\n",
        groundedHeader: "आपकी क्वेरी से मेल खाने वाले सत्यापित रिकॉर्ड:\n\n",
        noMatch: (q: string) => `शिफ्ट हैंडओवर लॉग में "${q}" के लिए कोई मेल खाता रिकॉर्ड नहीं मिला। आप लंबित कार्यों, CNC मशीन #4, बेड 12, ऑक्सीजन कंसंट्रेटर या बे 3 फोर्कलिफ्ट के बारे में पूछ सकते हैं।`,
      };
    case "mr":
      return {
        priority: "प्राधान्यता",
        status: "स्थिती",
        action: "कृती",
        equipment: "उपकरण",
        task: "काम",
        completedItem: "पूर्ण झालेले काम",
        requiredAction: "आवश्यक सुरक्षा कृती",
        allCompleted: "या शिफ्टसाठी नोंदवलेली सर्व कामे पूर्ण झाली आहेत.",
        noAlerts: "कोणतीही सक्रिय उपकरण त्रुटी किंवा चेतावणी नोंदवलेली नाही.",
        noOpenTasks: "सर्व विभागांमधील नोंदवलेली कामे सध्या **पूर्ण** झाली आहेत.",
        noEquipIssues: "शिफ्ट हँडओव्हर लॉगमध्ये कोणतीही प्रलंबित उपकरण समस्या आढळली नाही.",
        noSafetyWarnings: "सर्व सुरक्षा चेतावण्या मान्य केल्या गेल्या आहेत आणि कोणतेही अनिरीक्षित धोके शिल्लक नाहीत.",
        emptyLogs: "सध्या कोणतेही शिफ्ट हँडओव्हर रेकॉर्ड्स साठवलेले नाहीत. शिफ्ट लॉग तपासण्यासाठी प्रथम एक हँडओव्हर नोंदवा.",
        summaryIntro: (dept: string, shift: string) => `नवीनतम शिफ्ट हँडओव्हरचे (**${dept}**, **${shift}**) 3-मुद्यांचे सारांश:`,
        bulletCompleted: (dept: string, shift: string) => `• **पूर्ण झालेले काम आणि स्थिती (${dept} — ${shift}):**`,
        bulletPending: (prio: string, stat: string) => `• **प्रलंबित कामे [${prio} | ${stat}]:**`,
        bulletEquip: (stat: string) => `• **उपकरणे आणि सुरक्षा [${stat}]:**`,
        bulletSafety: (sev: string) => `• **सुरक्षा सूचना [${sev}]:**`,
        safetyNoticePrefix: "सुरक्षा सूचना",
        openTasksHeader: (count: number) => `नोंदवलेल्या हँडओव्हरमध्ये **${count} खुली कामे** प्रलंबित आहेत:\n\n`,
        equipHeader: "सक्रिय शिफ्ट लॉगमध्ये ही उपकरणे फ्लॅग केली आहेत:\n\n",
        safetyHeader: "सक्रिय न सोडवलेल्या सुरक्षा चेतावण्या आणि अनिरीक्षित धोके:\n\n",
        groundedHeader: "तुमच्या शोधाशी जुळणारे सत्यापित रेकॉर्ड्स:\n\n",
        noMatch: (q: string) => `शिफ्ट हँडओव्हर लॉगमध्ये "${q}" साठी कोणताही जुळणारा रेकॉर्ड सापडला नाही. आपण प्रलंबित कामे, CNC मशीन #4, बेड 12, ऑक्सिजन कॉन्सन्ट्रेटर किंवा बे 3 फोर्कलिफ्टबद्दल विचारू शकता.`,
      };
    case "ta":
      return {
        priority: "முன்னுரிமை",
        status: "நிலை",
        action: "செயல்பாடு",
        equipment: "உபகரணம்",
        task: "பணி",
        completedItem: "நிறைவுற்ற பணி",
        requiredAction: "தேவையான பாதுகாப்பு நடவடிக்கை",
        allCompleted: "இந்த ஷிப்டில் பதிவுசெய்யப்பட்ட அனைத்து பணிகளும் முடிந்துவிட்டன.",
        noAlerts: "உபகரண குறைபாடுகள் அல்லது எச்சரிக்கைகள் எதுவும் பதிவாகவில்லை.",
        noOpenTasks: "அனைத்து துறைகளிலும் உள்ள பணிகள் தற்போது **முடிக்கப்பட்டது** என குறிக்கப்பட்டுள்ளன.",
        noEquipIssues: "ஷிப்ட் ஒப்படைப்பு பதிவுகளில் தீர்க்கப்படாத உபகரண சிக்கல்கள் எதுவும் காணப்படவில்லை.",
        noSafetyWarnings: "அனைத்து பாதுகாப்பு எச்சரிக்கைகளும் ஏற்கப்பட்டுவிட்டன, திறந்த ஆபத்துகள் எதுவும் இல்லை.",
        emptyLogs: "தற்போது எந்த ஷிப்ட் ஒப்படைப்பு பதிவுகளும் சேமிக்கப்படவில்லை. ஷிப்ட் பதிவுகளைக் காண முதலில் ஒரு ஒப்படைப்பைப் பதிவு செய்யவும்.",
        summaryIntro: (dept: string, shift: string) => `சமீபத்திய ஷிப்ட் ஒப்படைப்பின் (**${dept}**, **${shift}**) 3-புள்ளி சுருக்கம்:`,
        bulletCompleted: (dept: string, shift: string) => `• **நிறைவு மற்றும் நிலை (${dept} — ${shift}):**`,
        bulletPending: (prio: string, stat: string) => `• **நிலுவையில் உள்ள பணி [${prio} | ${stat}]:**`,
        bulletEquip: (stat: string) => `• **உபகரணம் மற்றும் பாதுகாப்பு [${stat}]:**`,
        bulletSafety: (sev: string) => `• **பாதுகாப்பு அறிவிப்பு [${sev}]:**`,
        safetyNoticePrefix: "பாதுகாப்பு அறிவிப்பு",
        openTasksHeader: (count: number) => `பதிவுசெய்யப்பட்ட ஒப்படைப்புகளில் **${count} திறந்த பணிகள்** நிலுவையில் உள்ளன:\n\n`,
        equipHeader: "செயலில் உள்ள ஷிப்ட் பதிவுகளில் பின்வரும் உபகரணங்கள் குறிக்கப்பட்டுள்ளன:\n\n",
        safetyHeader: "செயலில் உள்ள தீர்க்கப்படாத பாதுகாப்பு எச்சரிக்கைகள் மற்றும் பரிசோதிக்கப்படாத அபாயங்கள்:\n\n",
        groundedHeader: "உங்கள் வினவலுடன் பொருந்தும் சரிபார்க்கப்பட்ட பதிவுகள்:\n\n",
        noMatch: (q: string) => `ஷிப்ட் ஒப்படைப்பு பதிவுகளில் "${q}" க்கான பொருத்தமான பதிவு எதுவும் கிடைக்கவில்லை. நிலுவையில் உள்ள பணிகள், CNC மெஷின் #4, படுக்கை 12, ஆக்ஸிஜன் செறிவூட்டி அல்லது ஃபோர்க்லிஃப்ட் பற்றி கேட்கலாம்.`,
      };
    default:
      return {
        priority: "Priority",
        status: "Status",
        action: "Action",
        equipment: "Equipment",
        task: "Task",
        completedItem: "Completed Item",
        requiredAction: "Required Safety Action",
        allCompleted: "All recorded tasks for this shift are completed.",
        noAlerts: "No active equipment faults or unacknowledged warnings reported.",
        noOpenTasks: "All logged tasks across all departments are currently marked **COMPLETED**.",
        noEquipIssues: "No unresolved equipment or machine issues were found in the persisted shift handover logs.",
        noSafetyWarnings: "All safety warnings have been acknowledged and no uninspected equipment hazards remain open.",
        emptyLogs: "No shift handover records are currently stored in `/app/data/handovers.json`. Record a handover first to query shift logs.",
        summaryIntro: (dept: string, shift: string) => `Here is the 3-bullet summary of the latest shift handover (**${dept}**, **${shift}**):`,
        bulletCompleted: (dept: string, shift: string) => `• **Completed & Status (${dept} — ${shift}):**`,
        bulletPending: (prio: string, stat: string) => `• **Pending Work [${prio} | ${stat}]:**`,
        bulletEquip: (stat: string) => `• **Equipment & Safety [${stat}]:**`,
        bulletSafety: (sev: string) => `• **Safety Notice [${sev}]:**`,
        safetyNoticePrefix: "Safety Notice",
        openTasksHeader: (count: number) => `There are **${count} open task(s)** across recorded handovers:\n\n`,
        equipHeader: "Equipment currently flagged across active shift logs:\n\n",
        safetyHeader: "Active unresolved safety warnings and uninspected hazards:\n\n",
        groundedHeader: "Grounded records matching your query:\n\n",
        noMatch: (q: string) => `I could not find any matching entry for "${q}" in the persisted shift handover logs. Try asking about pending tasks, CNC Machine #4, Bed 12 (Mr. Sharma), Oxygen Concentrator Unit B, or Bay 3 Forklift #2.`,
      };
  }
}

function getLocalizedTaskText(h: HandoverRecord, task: PendingWorkItem, lang: AppLanguage): string {
  if (lang === "en") return task.task;
  return h.translations?.[lang]?.pendingWork?.[task.id]?.task || translateTextLocal(task.task, lang);
}

function getLocalizedEquipment(h: HandoverRecord, eq: EquipmentIssueItem, lang: AppLanguage) {
  if (lang === "en") return { equipment: eq.equipment, issue: eq.issue, safetyInstruction: eq.safetyInstruction };
  const tr = h.translations?.[lang]?.equipmentIssues?.[eq.id];
  return {
    equipment: tr?.equipment || translateTextLocal(eq.equipment, lang),
    issue: tr?.issue || translateTextLocal(eq.issue, lang),
    safetyInstruction: tr?.safetyInstruction || translateTextLocal(eq.safetyInstruction, lang),
  };
}

function getLocalizedSafetyWarning(h: HandoverRecord, w: SafetyWarningItem, lang: AppLanguage) {
  if (lang === "en") return { title: w.title, actionRequired: w.actionRequired };
  const tr = h.translations?.[lang]?.safetyWarnings?.[w.id];
  return {
    title: tr?.title || translateTextLocal(w.title, lang),
    actionRequired: tr?.actionRequired || translateTextLocal(w.actionRequired, lang),
  };
}

function getLocalizedCompletedOrSummary(h: HandoverRecord, lang: AppLanguage): string {
  if (lang === "en") {
    return h.completedTasks.length > 0 ? h.completedTasks.join("; ") : h.summary;
  }
  const tr = h.translations?.[lang];
  if (tr?.completedTasks && tr.completedTasks.length > 0) {
    return tr.completedTasks.join("; ");
  }
  if (tr?.summary) return tr.summary;
  if (h.completedTasks.length > 0) {
    return h.completedTasks.map((ct) => translateTextLocal(ct, lang)).join("; ");
  }
  return translateTextLocal(h.summary, lang);
}

export function answerShiftQuestionLocal(
  question: string,
  handovers: HandoverRecord[],
  options?: { departmentFilter?: string; language?: AppLanguage }
): { answer: string; citations: ChatCitation[] } {
  const lang: AppLanguage = options?.language || "en";
  const labels = getLocalizedLabels(lang);
  const q = question.trim().toLowerCase();
  const citations: ChatCitation[] = [];

  if (handovers.length === 0) {
    return {
      answer: labels.emptyLogs,
      citations: [],
    };
  }

  // Sort newest first
  const sorted = [...handovers].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // 1. Summarize last shift handover in 3 bullet points
  if (
    /summarize|summary|3\s*bullet|last\s*shift|latest\s*handover|brief|overview|सारांश|संक्षेप|சுருக்கம்|பிரிஃப்|3\s*mudde|3\s*bindu/i.test(
      q
    )
  ) {
    const scoped = options?.departmentFilter
      ? sorted.find((h) => h.department === options.departmentFilter) || sorted[0]
      : sorted[0];

    const topPending = scoped.pendingWork.find((p) => p.status !== "COMPLETED");
    const topEquip = scoped.equipmentIssues[0];
    const topSafety = scoped.safetyWarnings[0];

    const localizedDept = localizeDepartment(scoped.department, lang);
    const localizedShift = localizeShift(scoped.shift, lang);

    const bullet1 = `${labels.bulletCompleted(localizedDept, localizedShift)} ${getLocalizedCompletedOrSummary(scoped, lang)}`;

    let bullet2: string;
    if (topPending) {
      const taskText = getLocalizedTaskText(scoped, topPending, lang);
      bullet2 = `${labels.bulletPending(topPending.priority, topPending.status)} ${taskText}`;
      const safeAction = topSafety
        ? getLocalizedSafetyWarning(scoped, topSafety, lang).actionRequired
        : (lang === "hi" ? "आगामी शिफ्ट के दौरान पूरा करें" : lang === "mr" ? "पुढील शिफ्ट दरम्यान पूर्ण करा" : lang === "ta" ? "அடுத்த ஷிப்டில் முடிக்கவும்" : lang === "hinglish" ? "Next shift mein complete karein" : "Complete during incoming shift");
      citations.push({
        handoverId: scoped.id,
        department: localizedDept,
        shift: localizedShift,
        itemName: taskText,
        status: `${topPending.priority} / ${topPending.status}`,
        safetyAction: safeAction,
      });
    } else {
      bullet2 = `• **${labels.task}:** ${labels.allCompleted}`;
    }

    let bullet3: string;
    if (topEquip) {
      const eqLoc = getLocalizedEquipment(scoped, topEquip, lang);
      bullet3 = `${labels.bulletEquip(topEquip.maintenanceStatus)} ${eqLoc.equipment} — ${eqLoc.issue}. **${labels.requiredAction}:** ${eqLoc.safetyInstruction}`;
      citations.push({
        handoverId: scoped.id,
        department: localizedDept,
        shift: localizedShift,
        itemName: eqLoc.equipment,
        status: topEquip.maintenanceStatus,
        safetyAction: eqLoc.safetyInstruction,
      });
    } else if (topSafety) {
      const safeLoc = getLocalizedSafetyWarning(scoped, topSafety, lang);
      bullet3 = `${labels.bulletSafety(topSafety.severity)} ${safeLoc.title} — **${labels.action}:** ${safeLoc.actionRequired}`;
      citations.push({
        handoverId: scoped.id,
        department: localizedDept,
        shift: localizedShift,
        itemName: safeLoc.title,
        status: topSafety.severity,
        safetyAction: safeLoc.actionRequired,
      });
    } else {
      bullet3 = `• **${labels.equipment}:** ${labels.noAlerts}`;
    }

    return {
      answer: `${labels.summaryIntro(localizedDept, localizedShift)}\n\n${bullet1}\n${bullet2}\n${bullet3}`,
      citations,
    };
  }

  // 2. Pending tasks query
  if (
    /pending|remaining|todo|to-do|left|incomplete|baki|baaki|kaam\s+baki|लंबित|बाकी|शिल्लक|प्रलंबित|மீதமுள்ள|நிலுவை/i.test(
      q
    )
  ) {
    const lines: string[] = [];
    for (const h of sorted) {
      const openTasks = h.pendingWork.filter((t) => t.status !== "COMPLETED");
      const localizedDept = localizeDepartment(h.department, lang);
      const localizedShift = localizeShift(h.shift, lang);

      for (const task of openTasks) {
        const taskText = getLocalizedTaskText(h, task, lang);
        const topEq = h.equipmentIssues[0];
        const topSafe = h.safetyWarnings[0];
        const safetyHint = topEq
          ? getLocalizedEquipment(h, topEq, lang).safetyInstruction
          : topSafe
            ? getLocalizedSafetyWarning(h, topSafe, lang).actionRequired
            : (lang === "hi" ? "मानक शिफ्ट एसओपी का पालन करें" : lang === "mr" ? "मानक शिफ्ट एसओपीचे पालन करा" : lang === "ta" ? "நிலையான ஷிப்ட் SOP ஐப் பின்பற்றவும்" : lang === "hinglish" ? "Standard shift SOP follow karein" : "Follow standard shift SOP");

        lines.push(
          `- **${localizedDept} (${localizedShift})** — **${taskText}** | ${labels.priority}: **${task.priority}** | ${labels.status}: **${task.status}** | ${labels.action}: ${safetyHint}`
        );
        citations.push({
          handoverId: h.id,
          department: localizedDept,
          shift: localizedShift,
          itemName: taskText,
          status: `${task.priority} / ${task.status}`,
          safetyAction: safetyHint,
        });
      }
    }

    if (lines.length === 0) {
      return {
        answer: labels.noOpenTasks,
        citations: [],
      };
    }

    return {
      answer: `${labels.openTasksHeader(lines.length)}${lines.join("\n")}`,
      citations,
    };
  }

  // 3. Machines / equipment needing attention
  if (
    /machine|equipment|repair|maintenance|fault|broken|cnc|forklift|oxygen|compressor|attention|inspection|मशीन|उपकरण|मरम्मत|मेंटेनेंस|दुरुस्ती|பழுது|இயந்திரம்|உபகரணம்/i.test(
      q
    ) &&
    !/safety\s*warning|सुरक्षा|धोका|எச்சரிக்கை/i.test(q)
  ) {
    const lines: string[] = [];
    for (const h of sorted) {
      const localizedDept = localizeDepartment(h.department, lang);
      const localizedShift = localizeShift(h.shift, lang);

      for (const eq of h.equipmentIssues) {
        if (eq.maintenanceStatus !== "RESOLVED" || q.includes(eq.equipment.toLowerCase())) {
          const eqLoc = getLocalizedEquipment(h, eq, lang);
          lines.push(
            `- **${localizedDept} (${localizedShift})** — **${eqLoc.equipment}**: ${eqLoc.issue} | ${labels.status}: **${eq.maintenanceStatus}** | **${labels.requiredAction}:** ${eqLoc.safetyInstruction}`
          );
          citations.push({
            handoverId: h.id,
            department: localizedDept,
            shift: localizedShift,
            itemName: eqLoc.equipment,
            status: eq.maintenanceStatus,
            safetyAction: eqLoc.safetyInstruction,
          });
        }
      }
    }

    if (lines.length === 0) {
      return {
        answer: labels.noEquipIssues,
        citations: [],
      };
    }

    return {
      answer: `${labels.equipHeader}${lines.join("\n")}`,
      citations,
    };
  }

  // 4. Safety warnings query
  if (/safety|warning|alert|critical|danger|hazard|unacknowledged|unresolved|सुरक्षा|खतरा|चेतावनी|धोका|காப்பு|எச்சரிக்கை/i.test(q)) {
    const lines: string[] = [];
    for (const h of sorted) {
      const localizedDept = localizeDepartment(h.department, lang);
      const localizedShift = localizeShift(h.shift, lang);

      for (const w of h.safetyWarnings) {
        if (!w.acknowledged) {
          const safeLoc = getLocalizedSafetyWarning(h, w, lang);
          lines.push(
            `- **[${w.severity}] ${localizedDept} (${localizedShift})** — **${safeLoc.title}** | ${labels.status}: **UNACKNOWLEDGED** | **${labels.requiredAction}:** ${safeLoc.actionRequired}`
          );
          citations.push({
            handoverId: h.id,
            department: localizedDept,
            shift: localizedShift,
            itemName: safeLoc.title,
            status: `${w.severity} (UNACKNOWLEDGED)`,
            safetyAction: safeLoc.actionRequired,
          });
        }
      }
      for (const eq of h.equipmentIssues) {
        if (eq.maintenanceStatus === "UNINSPECTED") {
          const eqLoc = getLocalizedEquipment(h, eq, lang);
          lines.push(
            `- **[UNINSPECTED] ${localizedDept} (${localizedShift})** — **${eqLoc.equipment}**: ${eqLoc.issue} | ${labels.status}: **${eq.maintenanceStatus}** | **${labels.requiredAction}:** ${eqLoc.safetyInstruction}`
          );
          citations.push({
            handoverId: h.id,
            department: localizedDept,
            shift: localizedShift,
            itemName: eqLoc.equipment,
            status: eq.maintenanceStatus,
            safetyAction: eqLoc.safetyInstruction,
          });
        }
      }
    }

    if (lines.length === 0) {
      return {
        answer: labels.noSafetyWarnings,
        citations: [],
      };
    }

    return {
      answer: `${labels.safetyHeader}${lines.join("\n")}`,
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
    const localizedDept = localizeDepartment(h.department, lang);
    const localizedShift = localizeShift(h.shift, lang);

    for (const eq of h.equipmentIssues) {
      const eqLoc = getLocalizedEquipment(h, eq, lang);
      const hay = `${h.department} ${localizedDept} ${h.shift} ${eq.equipment} ${eqLoc.equipment} ${eq.issue} ${eqLoc.issue} ${eq.safetyInstruction}`;
      if (matchesTokens(hay)) {
        matchedLines.push(
          `- **${localizedDept} (${localizedShift})** — ${labels.equipment} **${eqLoc.equipment}**: ${eqLoc.issue} | ${labels.status}: **${eq.maintenanceStatus}** | **${labels.requiredAction}:** ${eqLoc.safetyInstruction}`
        );
        citations.push({
          handoverId: h.id,
          department: localizedDept,
          shift: localizedShift,
          itemName: eqLoc.equipment,
          status: eq.maintenanceStatus,
          safetyAction: eqLoc.safetyInstruction,
        });
      }
    }

    for (const pw of h.pendingWork) {
      const taskText = getLocalizedTaskText(h, pw, lang);
      const hay = `${h.department} ${localizedDept} ${h.shift} ${pw.task} ${taskText}`;
      if (matchesTokens(hay)) {
        const topSafe = h.safetyWarnings[0];
        const action = topSafe
          ? getLocalizedSafetyWarning(h, topSafe, lang).actionRequired
          : `${labels.action} (${pw.priority})`;
        matchedLines.push(
          `- **${localizedDept} (${localizedShift})** — ${labels.task}: **${taskText}** | ${labels.status}: **${pw.status} (${pw.priority})** | ${labels.action}: ${action}`
        );
        citations.push({
          handoverId: h.id,
          department: localizedDept,
          shift: localizedShift,
          itemName: taskText,
          status: `${pw.priority} / ${pw.status}`,
          safetyAction: action,
        });
      }
    }

    for (const ct of h.completedTasks) {
      const localizedCt = lang === "en" ? ct : translateTextLocal(ct, lang);
      const hay = `${h.department} ${localizedDept} ${h.shift} ${ct} ${localizedCt}`;
      if (matchesTokens(hay)) {
        matchedLines.push(
          `- **${localizedDept} (${localizedShift})** — ${labels.completedItem}: **${localizedCt}** | ${labels.status}: **COMPLETED**`
        );
        citations.push({
          handoverId: h.id,
          department: localizedDept,
          shift: localizedShift,
          itemName: localizedCt,
          status: "COMPLETED",
          safetyAction: "No action required",
        });
      }
    }
  }

  if (matchedLines.length === 0) {
    return {
      answer: labels.noMatch(question.trim()),
      citations: [],
    };
  }

  return {
    answer: `${labels.groundedHeader}${matchedLines.slice(0, 8).join("\n")}`,
    citations: citations.slice(0, 8),
  };
}
