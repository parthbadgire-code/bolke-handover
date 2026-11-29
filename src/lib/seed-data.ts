import { HandoverRecord } from "@/types/handover";

export function getInitialSeedHandovers(): HandoverRecord[] {
  const now = Date.now();
  const oneHourAgo = new Date(now - 60 * 60 * 1000).toISOString();
  const threeHoursAgo = new Date(now - 3 * 60 * 60 * 1000).toISOString();
  const sevenHoursAgo = new Date(now - 7 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: "ho-factory-morning-1",
      isSeed: true,
      department: "Factory Floor (Plant A)",
      shift: "Morning (06:00–14:00)",
      createdAt: oneHourAgo,
      outgoingWorkerName: "Rajesh Verma (Line Lead)",
      sourceLanguage: "hinglish",
      rawTranscript:
        "Bhai CNC Machine number 4 mein subah se unusual vibration aa rahi hai, spindle check karna padega. Maintenance team ko inform kiya hai par abhi tak inspection nahi hua hai, toh high RPM pe mat chalana. Batch 104 ka kaam complete ho gaya hai, sirf final packaging pending hai.",
      aiEngineUsed: "local-parser",
      summary:
        "Batch #104 machining completed; final packaging is high priority. CRITICAL: CNC Machine #4 has unusual spindle vibration and remains UNINSPECTED — do not operate above 1500 RPM.",
      completedTasks: [
        "Batch #104 machining and dimensional QC completed",
        "Maintenance ticket logged for CNC Machine #4 spindle check",
      ],
      pendingWork: [
        {
          id: "pw-fac-1",
          task: "Batch #104 final packaging and pallet dispatch prep",
          priority: "HIGH",
          status: "PENDING",
        },
        {
          id: "pw-fac-2",
          task: "Follow up with Maintenance on CNC Machine #4 spindle inspection",
          priority: "HIGH",
          status: "PENDING",
        },
      ],
      equipmentIssues: [
        {
          id: "eq-fac-1",
          equipment: "CNC Machine #4",
          issue: "Unusual spindle vibration reported since morning",
          maintenanceStatus: "UNINSPECTED",
          safetyInstruction:
            "Do not operate above 1500 RPM until maintenance inspects spindle",
        },
      ],
      safetyWarnings: [
        {
          id: "sw-fac-1",
          title: "CNC Machine #4 — Unusual vibration detected",
          severity: "CRITICAL",
          actionRequired:
            "Do not run at high RPM (limit < 1500 RPM) until maintenance completes spindle inspection",
          acknowledged: false,
        },
      ],
      translations: {
        en: {
          summary:
            "Batch #104 machining completed; final packaging is high priority. CRITICAL: CNC Machine #4 has unusual spindle vibration and remains UNINSPECTED — do not operate above 1500 RPM.",
          completedTasks: [
            "Batch #104 machining and dimensional QC completed",
            "Maintenance ticket logged for CNC Machine #4 spindle check",
          ],
          pendingWork: {
            "pw-fac-1": {
              task: "Batch #104 final packaging and pallet dispatch prep",
            },
            "pw-fac-2": {
              task: "Follow up with Maintenance on CNC Machine #4 spindle inspection",
            },
          },
          equipmentIssues: {
            "eq-fac-1": {
              equipment: "CNC Machine #4",
              issue: "Unusual spindle vibration reported since morning",
              safetyInstruction:
                "Do not operate above 1500 RPM until maintenance inspects spindle",
            },
          },
          safetyWarnings: {
            "sw-fac-1": {
              title: "CNC Machine #4 — Unusual vibration detected",
              actionRequired:
                "Do not run at high RPM (limit < 1500 RPM) until maintenance completes spindle inspection",
            },
          },
        },
        hinglish: {
          summary:
            "Batch #104 ka machining kaam complete ho gaya hai; final packaging high-priority pending hai. CRITICAL: CNC Machine #4 mein unusual spindle vibration hai aur abhi tak inspection nahi hua — 1500 RPM se upar mat chalana.",
          completedTasks: [
            "Batch #104 machining aur dimensional QC complete ho gaya",
            "CNC Machine #4 spindle check ke liye maintenance team ko inform kar diya",
          ],
          pendingWork: {
            "pw-fac-1": {
              task: "Batch #104 final packaging aur pallet dispatch prep complete karna hai",
            },
            "pw-fac-2": {
              task: "Maintenance team se CNC Machine #4 spindle inspection follow-up lena hai",
            },
          },
          equipmentIssues: {
            "eq-fac-1": {
              equipment: "CNC Machine #4",
              issue: "Subah se spindle mein unusual vibration aa rahi hai",
              safetyInstruction:
                "Jab tak maintenance spindle inspect na kare, 1500 RPM se upar mat chalana",
            },
          },
          safetyWarnings: {
            "sw-fac-1": {
              title: "CNC Machine #4 — Unusual vibration detected",
              actionRequired:
                "High RPM pe mat chalana (1500 RPM limit) jab tak maintenance inspection complete na ho",
            },
          },
        },
        hi: {
          summary:
            "बैच #104 की मशीनिंग पूरी हो गई है; अंतिम पैकेजिंग उच्च प्राथमिकता पर लंबित है। गंभीर चेतावनी: CNC मशीन #4 में असामान्य स्पिंडल कंपन है और अभी तक निरीक्षण नहीं हुआ है — 1500 RPM से ऊपर न चलाएं।",
          completedTasks: [
            "बैच #104 मशीनिंग और डायमेंशनल QC पूरा हो गया",
            "CNC मशीन #4 स्पिंडल जांच के लिए मेंटेनेंस टीम को सूचित किया गया",
          ],
          pendingWork: {
            "pw-fac-1": {
              task: "बैच #104 की अंतिम पैकेजिंग और पैलेट डिस्पैच तैयारी",
            },
            "pw-fac-2": {
              task: "CNC मशीन #4 स्पिंडल निरीक्षण के लिए मेंटेनेंस से फॉलो-अप करें",
            },
          },
          equipmentIssues: {
            "eq-fac-1": {
              equipment: "CNC मशीन #4",
              issue: "सुबह से स्पिंडल में असामान्य कंपन आ रहा है",
              safetyInstruction:
                "मेंटेनेंस द्वारा स्पिंडल जांच होने तक 1500 RPM से ऊपर न चलाएं",
            },
          },
          safetyWarnings: {
            "sw-fac-1": {
              title: "CNC मशीन #4 — असामान्य कंपन (अत्यंत गंभीर)",
              actionRequired:
                "मेंटेनेंस निरीक्षण पूरा होने तक हाई RPM (1500 RPM से अधिक) पर मशीन न चलाएं",
            },
          },
        },
        mr: {
          summary:
            "बॅच #104 चे मशीनिंग काम पूर्ण झाले आहे; अंतिम पॅकेजिंग उच्च प्राधान्याने प्रलंबित आहे. गंभीर इशारा: CNC मशीन #4 मध्ये असामान्य स्पिंडल कंपन आहे आणि अद्याप तपासणी झालेली नाही — 1500 RPM वर चालवू नका.",
          completedTasks: [
            "बॅच #104 मशीनिंग आणि गुणवत्ता तपासणी पूर्ण झाली",
            "CNC मशीन #4 स्पिंडल तपासणीसाठी मेंटेनन्स टीमला कळवले आहे",
          ],
          pendingWork: {
            "pw-fac-1": {
              task: "बॅच #104 अंतिम पॅकेजिंग आणि पॅलेट डिस्पॅच तयारी",
            },
            "pw-fac-2": {
              task: "CNC मशीन #4 स्पिंडल तपासणीसाठी मेंटेनन्सकडे पाठपुरावा करा",
            },
          },
          equipmentIssues: {
            "eq-fac-1": {
              equipment: "CNC मशीन #4",
              issue: "सकाळपासून स्पिंडलमध्ये असामान्य कंपन जाणवत आहे",
              safetyInstruction:
                "मेंटेनन्स तपासणी होईपर्यंत 1500 RPM पेक्षा जास्त वेगाने चालवू नका",
            },
          },
          safetyWarnings: {
            "sw-fac-1": {
              title: "CNC मशीन #4 — असामान्य कंपन आढळले",
              actionRequired:
                "मेंटेनन्स स्पिंडल तपासणी पूर्ण होईपर्यंत हाय RPM (1500 RPM वर) चालवू नका",
            },
          },
        },
        ta: {
          summary:
            "பேட்ச் #104 இயந்திர வேலை முடிந்தது; இறுதி பேக்கேஜிங் அவசர நிலுவையில் உள்ளது. முக்கிய எச்சரிக்கை: CNC இயந்திரம் #4-இல் அசாதாரண அதிர்வு உள்ளது, இன்னும் ஆய்வு செய்யப்படவில்லை — 1500 RPM-க்கு மேல் இயக்க வேண்டாம்.",
          completedTasks: [
            "பேட்ச் #104 இயந்திர வேலை மற்றும் தரப் பரிசோதனை முடிந்தது",
            "CNC இயந்திரம் #4 ஸ்பிண்டில் ஆய்வுக்கு பராமரிப்பு குழுவுக்கு தகவல் அனுப்பப்பட்டது",
          ],
          pendingWork: {
            "pw-fac-1": {
              task: "பேட்ச் #104 இறுதி பேக்கேஜிங் மற்றும் அனுப்புதல் தயாரிப்பு",
            },
            "pw-fac-2": {
              task: "CNC இயந்திரம் #4 ஸ்பிண்டில் ஆய்வுக்கு பராமரிப்பு குழுவை பின்தொடரவும்",
            },
          },
          equipmentIssues: {
            "eq-fac-1": {
              equipment: "CNC இயந்திரம் #4",
              issue: "காலையிலிருந்து ஸ்பிண்டிலில் அசாதாரண அதிர்வு உள்ளது",
              safetyInstruction:
                "பராமரிப்பு குழு ஆய்வு செய்யும் வரை 1500 RPM-க்கு மேல் இயக்க வேண்டாம்",
            },
          },
          safetyWarnings: {
            "sw-fac-1": {
              title: "CNC இயந்திரம் #4 — அசாதாரண அதிர்வு எச்சரிக்கை",
              actionRequired:
                "பராமரிப்பு ஆய்வு முடியும் வரை அதிக RPM (1500 RPM-க்கு மேல்) இயக்க வேண்டாம்",
            },
          },
        },
      },
      auditEvents: [
        {
          id: "ae-fac-1",
          action: "CREATED",
          actor: "Rajesh Verma (Line Lead)",
          timestamp: oneHourAgo,
          displayMessage: "Handover logged by Outgoing Shift (Plant A)",
        },
      ],
    },
    {
      id: "ho-hospital-morning-2",
      isSeed: true,
      department: "Hospital Ward (ICU-B)",
      shift: "Morning (06:00–14:00)",
      createdAt: threeHoursAgo,
      outgoingWorkerName: "Sister Anjali Nair (ICU Charge Nurse)",
      sourceLanguage: "hinglish",
      rawTranscript:
        "Bed number 12 ke patient Mr. Sharma ka BP subah 150/95 tha, doctor ne 2 baje re-check karne bola hai. Oxygen concentrator B ka filter alert de raha hai, spare unit store room se mangwa liya hai. Morning medicines sabhi 14 patients ko de di gayi hain.",
      aiEngineUsed: "local-parser",
      summary:
        "Morning medication rounds completed for all 14 ICU-B patients. Bed 12 (Mr. Sharma) requires mandatory 14:00 BP re-check (150/95 morning reading), and Oxygen Concentrator Unit B has an active filter alert with a spare unit requested.",
      completedTasks: [
        "Morning medication rounds completed for all 14 ICU-B patients",
        "Spare oxygen concentrator unit requested from central store",
      ],
      pendingWork: [
        {
          id: "pw-hos-1",
          task: "Bed 12 (Mr. Sharma) BP 150/95 re-check at 14:00 and report to duty doctor",
          priority: "HIGH",
          status: "PENDING",
        },
        {
          id: "pw-hos-2",
          task: "Confirm arrival and swap spare unit for Oxygen Concentrator Unit B",
          priority: "MEDIUM",
          status: "PENDING",
        },
      ],
      equipmentIssues: [
        {
          id: "eq-hos-1",
          equipment: "Oxygen Concentrator Unit B",
          issue: "Intake filter warning alert active",
          maintenanceStatus: "REPORTED",
          safetyInstruction:
            "Spare unit requested from store room; switch patient immediately if O2 flow drops",
        },
      ],
      safetyWarnings: [
        {
          id: "sw-hos-1",
          title: "Bed 12 (Mr. Sharma) Elevated BP (150/95) — 14:00 Re-check",
          severity: "CRITICAL",
          actionRequired:
            "Measure BP promptly at 14:00 and escalate to ICU duty doctor if systolic remains >= 150",
          acknowledged: false,
        },
      ],
      translations: {
        en: {
          summary:
            "Morning medication rounds completed for all 14 ICU-B patients. Bed 12 (Mr. Sharma) requires mandatory 14:00 BP re-check (150/95 morning reading), and Oxygen Concentrator Unit B has an active filter alert with a spare unit requested.",
          completedTasks: [
            "Morning medication rounds completed for all 14 ICU-B patients",
            "Spare oxygen concentrator unit requested from central store",
          ],
          pendingWork: {
            "pw-hos-1": {
              task: "Bed 12 (Mr. Sharma) BP 150/95 re-check at 14:00 and report to duty doctor",
            },
            "pw-hos-2": {
              task: "Confirm arrival and swap spare unit for Oxygen Concentrator Unit B",
            },
          },
          equipmentIssues: {
            "eq-hos-1": {
              equipment: "Oxygen Concentrator Unit B",
              issue: "Intake filter warning alert active",
              safetyInstruction:
                "Spare unit requested from store room; switch patient immediately if O2 flow drops",
            },
          },
          safetyWarnings: {
            "sw-hos-1": {
              title: "Bed 12 (Mr. Sharma) Elevated BP (150/95) — 14:00 Re-check",
              actionRequired:
                "Measure BP promptly at 14:00 and escalate to ICU duty doctor if systolic remains >= 150",
            },
          },
        },
        hinglish: {
          summary:
            "Sabhi 14 ICU-B patients ki morning medicines complete ho gayi hain. Bed 12 (Mr. Sharma) ka BP subah 150/95 tha — 14:00 (2 baje) re-check zaroori hai. Oxygen Concentrator Unit B filter alert de raha hai, spare unit store se mangwaya hai.",
          completedTasks: [
            "Sabhi 14 ICU-B patients ko morning medicines de di gayi hain",
            "Store room se spare oxygen concentrator unit mangwa liya hai",
          ],
          pendingWork: {
            "pw-hos-1": {
              task: "Bed 12 (Mr. Sharma) ka BP 150/95 14:00 baje re-check karke doctor ko report karna",
            },
            "pw-hos-2": {
              task: "Oxygen Concentrator Unit B ka spare unit receive karke swap confirm karna",
            },
          },
          equipmentIssues: {
            "eq-hos-1": {
              equipment: "Oxygen Concentrator Unit B",
              issue: "Filter alert warning active hai",
              safetyInstruction:
                "Store room se spare unit mangwaya hai; O2 flow kam ho toh turant switch karein",
            },
          },
          safetyWarnings: {
            "sw-hos-1": {
              title: "Bed 12 (Mr. Sharma) High BP (150/95) — 14:00 Re-check",
              actionRequired:
                "14:00 baje turant BP check karein aur >= 150 rehne par duty doctor ko inform karein",
            },
          },
        },
        hi: {
          summary:
            "ICU-B के सभी 14 मरीजों की सुबह की दवाइयां पूरी हो गई हैं। बेड 12 (मि. शर्मा) का बीपी सुबह 150/95 था — दोपहर 2:00 बजे दोबारा जांच आवश्यक है। ऑक्सीजन कंसंट्रेटर यूनिट B में फिल्टर अलर्ट है, स्टोर से अतिरिक्त यूनिट मंगवाई गई है।",
          completedTasks: [
            "ICU-B के सभी 14 मरीजों को सुबह की दवाइयां दे दी गई हैं",
            "सेंट्रल स्टोर से अतिरिक्त ऑक्सीजन कंसंट्रेटर यूनिट मंगवाई गई",
          ],
          pendingWork: {
            "pw-hos-1": {
              task: "बेड 12 (मि. शर्मा) का बीपी 14:00 बजे दोबारा जांचें और ड्यूटी डॉक्टर को बताएं",
            },
            "pw-hos-2": {
              task: "ऑक्सीजन कंसंट्रेटर यूनिट B के लिए अतिरिक्त यूनिट आने की पुष्टि करें और बदलें",
            },
          },
          equipmentIssues: {
            "eq-hos-1": {
              equipment: "ऑक्सीजन कंसंट्रेटर यूनिट B",
              issue: "इनटेक फिल्टर चेतावनी अलर्ट सक्रिय है",
              safetyInstruction:
                "स्टोर से अतिरिक्त यूनिट मंगवाई गई है; ऑक्सीजन फ्लो कम होने पर तुरंत बदलें",
            },
          },
          safetyWarnings: {
            "sw-hos-1": {
              title: "बेड 12 (मि. शर्मा) बढ़ा हुआ बीपी (150/95) — 14:00 पर पुनः जांच",
              actionRequired:
                "14:00 बजे तुरंत बीपी जांचें और सिस्टोलिक >= 150 रहने पर डॉक्टर को सूचित करें",
            },
          },
        },
        mr: {
          summary:
            "ICU-B मधील सर्व 14 रुग्णांची सकाळची औषधे पूर्ण झाली आहेत. बेड 12 (श्री. शर्मा) यांचा बीपी सकाळी 150/95 होता — दुपारी 14:00 वाजता पुन्हा तपासणी आवश्यक आहे. ऑक्सिजन कॉन्सन्ट्रेटर युनिट B मध्ये फिल्टर अलर्ट आहे, स्टोअरमधून स्पेअर युनिट मागवले आहे.",
          completedTasks: [
            "ICU-B मधील सर्व 14 रुग्णांना सकाळची औषधे दिली आहेत",
            "सेंट्रल स्टोअरमधून स्पेअर ऑक्सिजन कॉन्सन्ट्रेटर युनिट मागवले आहे",
          ],
          pendingWork: {
            "pw-hos-1": {
              task: "बेड 12 (श्री. शर्मा) बीपी 150/95 ची 14:00 वाजता पुन्हा तपासणी करून डॉक्टरांना कळवा",
            },
            "pw-hos-2": {
              task: "ऑक्सिजन कॉन्सन्ट्रेटर युनिट B साठी स्पेअर युनिट आल्याची खात्री करून बदला",
            },
          },
          equipmentIssues: {
            "eq-hos-1": {
              equipment: "ऑक्सिजन कॉन्सन्ट्रेटर युनिट B",
              issue: "फिल्टर चेतावणी अलर्ट सक्रिय आहे",
              safetyInstruction:
                "स्टोअरमधून स्पेअर युनिट मागवले आहे; O2 फ्लो कमी झाल्यास त्वरित बदला",
            },
          },
          safetyWarnings: {
            "sw-hos-1": {
              title: "बेड 12 (श्री. शर्मा) वाढलेला बीपी (150/95) — 14:00 वाजता तपासणी",
              actionRequired:
                "14:00 वाजता त्वरित बीपी तपासा आणि >= 150 राहिल्यास ड्युटी डॉक्टरांना कळवा",
            },
          },
        },
        ta: {
          summary:
            "ICU-B-இல் உள்ள 14 நோயாளிகளுக்கும் காலை மருந்துகள் வழங்கப்பட்டன. படுக்கை 12 (திரு. சர்மா) BP 150/95 இருந்ததால் 14:00 மணிக்கு மீண்டும் பரிசோதிக்க வேண்டும். ஆக்சிஜன் கான்சென்ட்ரேட்டர் யூனிட் B-இல் ஃபில்டர் எச்சரிக்கை உள்ளது; மாற்று கருவி கோரப்பட்டுள்ளது.",
          completedTasks: [
            "ICU-B-இல் உள்ள 14 நோயாளிகளுக்கும் காலை மருந்துகள் வழங்கப்பட்டன",
            "ஸ்டோர் ரூமிலிருந்து மாற்று ஆக்சிஜன் கான்சென்ட்ரேட்டர் கோரப்பட்டுள்ளது",
          ],
          pendingWork: {
            "pw-hos-1": {
              task: "படுக்கை 12 (திரு. சர்மா) BP 150/95-ஐ 14:00 மணிக்கு மீண்டும் பரிசோதித்து மருத்துவரிடம் தெரிவிக்கவும்",
            },
            "pw-hos-2": {
              task: "ஆக்சிஜன் கான்சென்ட்ரேட்டர் யூனிட் B-க்கான மாற்று கருவியை பெற்று மாற்றவும்",
            },
          },
          equipmentIssues: {
            "eq-hos-1": {
              equipment: "ஆக்சிஜன் கான்சென்ட்ரேட்டர் யூனிட் B",
              issue: "ஃபில்டர் எச்சரிக்கை செயலில் உள்ளது",
              safetyInstruction:
                "ஸ்டோரிலிருந்து மாற்று கருவி கோரப்பட்டுள்ளது; O2 அளவு குறைந்தால் உடனே மாற்றவும்",
            },
          },
          safetyWarnings: {
            "sw-hos-1": {
              title: "படுக்கை 12 (திரு. சர்மா) அதிக BP (150/95) — 14:00 பரிசோதனை",
              actionRequired:
                "14:00 மணிக்கு உடனே BP பரிசோதித்து >= 150 இருந்தால் மருத்துவருக்கு தெரிவிக்கவும்",
            },
          },
        },
      },
      auditEvents: [
        {
          id: "ae-hos-1",
          action: "CREATED",
          actor: "Sister Anjali Nair (ICU Charge Nurse)",
          timestamp: threeHoursAgo,
          displayMessage: "Handover logged by Outgoing Shift (ICU-B)",
        },
      ],
    },
    {
      id: "ho-warehouse-night-3",
      isSeed: true,
      department: "Warehouse (Logistics Hub)",
      shift: "Night (22:00–06:00)",
      createdAt: sevenHoursAgo,
      outgoingWorkerName: "Vikram Deshmukh (Dock Supervisor)",
      sourceLanguage: "en",
      rawTranscript:
        "Bay 3 forklift #2 hydraulic pipe mein slight oil leak dikha hai, caution tape laga diya hai and awaiting technician inspection. 420 parcels dispatch ho gaye, 65 cold-chain boxes still pending dock loading before 4 PM.",
      aiEngineUsed: "local-parser",
      summary:
        "420 parcels dispatched. 65 cold-chain boxes are pending dock loading (high priority). Bay 3 Forklift #2 has a minor hydraulic oil leak — cordoned with caution tape and awaiting technician inspection.",
      completedTasks: [
        "420 standard parcels manifested and dispatched in night wave",
        "Caution tape perimeter placed around Bay 3 Forklift #2",
      ],
      pendingWork: [
        {
          id: "pw-wh-1",
          task: "65 cold-chain boxes pending dock loading (maintain 2°C–8°C)",
          priority: "HIGH",
          status: "PENDING",
        },
      ],
      equipmentIssues: [
        {
          id: "eq-wh-1",
          equipment: "Bay 3 Forklift #2",
          issue: "Minor hydraulic oil leak near lift pipe",
          maintenanceStatus: "UNINSPECTED",
          safetyInstruction:
            "Caution taped; keep Forklift #2 parked and out of service until technician inspects",
        },
      ],
      safetyWarnings: [
        {
          id: "sw-wh-1",
          title: "Bay 3 Forklift #2 Hydraulic Oil Leak — Slip & Lift Hazard",
          severity: "WARNING",
          actionRequired:
            "Keep Bay 3 cordoned with caution tape; do not lift pallets with Forklift #2 until repaired",
          acknowledged: false,
        },
      ],
      translations: {
        en: {
          summary:
            "420 parcels dispatched. 65 cold-chain boxes are pending dock loading (high priority). Bay 3 Forklift #2 has a minor hydraulic oil leak — cordoned with caution tape and awaiting technician inspection.",
          completedTasks: [
            "420 standard parcels manifested and dispatched in night wave",
            "Caution tape perimeter placed around Bay 3 Forklift #2",
          ],
          pendingWork: {
            "pw-wh-1": {
              task: "65 cold-chain boxes pending dock loading (maintain 2°C–8°C)",
            },
          },
          equipmentIssues: {
            "eq-wh-1": {
              equipment: "Bay 3 Forklift #2",
              issue: "Minor hydraulic oil leak near lift pipe",
              safetyInstruction:
                "Caution taped; keep Forklift #2 parked and out of service until technician inspects",
            },
          },
          safetyWarnings: {
            "sw-wh-1": {
              title: "Bay 3 Forklift #2 Hydraulic Oil Leak — Slip & Lift Hazard",
              actionRequired:
                "Keep Bay 3 cordoned with caution tape; do not lift pallets with Forklift #2 until repaired",
            },
          },
        },
        hinglish: {
          summary:
            "420 parcels dispatch ho gaye hain. 65 cold-chain boxes dock loading ke liye pending hain (high priority). Bay 3 Forklift #2 mein minor hydraulic oil leak hai — caution tape laga diya hai, technician inspection pending hai.",
          completedTasks: [
            "Night wave mein 420 standard parcels dispatch ho gaye",
            "Bay 3 Forklift #2 ke paas caution tape laga diya gaya",
          ],
          pendingWork: {
            "pw-wh-1": {
              task: "65 cold-chain boxes dock loading complete karna hai (2°C–8°C maintain karein)",
            },
          },
          equipmentIssues: {
            "eq-wh-1": {
              equipment: "Bay 3 Forklift #2",
              issue: "Hydraulic lift pipe mein halka oil leak dikha hai",
              safetyInstruction:
                "Caution tape laga hai; technician check karne tak Forklift #2 use na karein",
            },
          },
          safetyWarnings: {
            "sw-wh-1": {
              title: "Bay 3 Forklift #2 Hydraulic Oil Leak — Caution Zone",
              actionRequired:
                "Bay 3 mein caution tape banaye rakhein aur repair tak Forklift #2 se load na uthayein",
            },
          },
        },
        hi: {
          summary:
            "420 पार्सल डिस्पैच हो चुके हैं। 65 कोल्ड-चेन बॉक्स डॉक लोडिंग के लिए लंबित हैं (उच्च प्राथमिकता)। बे 3 फोर्कलिफ्ट #2 में हल्का हाइड्रोलिक तेल रिसाव है — कॉशन टेप लगाया गया है और तकनीशियन निरीक्षण लंबित है।",
          completedTasks: [
            "रात्रि शिफ्ट में 420 मानक पार्सल डिस्पैच किए गए",
            "बे 3 फोर्कलिफ्ट #2 के चारों ओर कॉशन टेप लगाया गया",
          ],
          pendingWork: {
            "pw-wh-1": {
              task: "65 कोल्ड-चेन बॉक्स की डॉक लोडिंग बाकी है (2°C–8°C तापमान बनाए रखें)",
            },
          },
          equipmentIssues: {
            "eq-wh-1": {
              equipment: "बे 3 फोर्कलिफ्ट #2",
              issue: "लिफ्ट पाइप के पास हल्का हाइड्रोलिक तेल रिसाव",
              safetyInstruction:
                "कॉशन टेप लगा है; तकनीशियन की जांच तक फोर्कलिफ्ट #2 का उपयोग न करें",
            },
          },
          safetyWarnings: {
            "sw-wh-1": {
              title: "बे 3 फोर्कलिफ्ट #2 हाइड्रोलिक तेल रिसाव — फिसलन खतरा",
              actionRequired:
                "बे 3 में कॉशन टेप बनाए रखें; मरम्मत तक फोर्कलिफ्ट #2 से लोड न उठाएं",
            },
          },
        },
        mr: {
          summary:
            "420 पार्सल डिस्पॅच झाले आहेत. 65 कोल्ड-चेन बॉक्स डॉक लोडिंगसाठी प्रलंबित आहेत (उच्च प्राधान्य). बे 3 फोर्कलिफ्ट #2 मध्ये किरकोळ हायड्रॉलिक तेल गळती आहे — कॉशन टेप लावला आहे आणि तंत्रज्ञ तपासणी प्रलंबित आहे.",
          completedTasks: [
            "रात्रीच्या शिफ्टमध्ये 420 पार्सल डिस्पॅच झाले",
            "बे 3 फोर्कलिफ्ट #2 भोवती कॉशन टेप लावला आहे",
          ],
          pendingWork: {
            "pw-wh-1": {
              task: "65 कोल्ड-चेन बॉक्सचे डॉक लोडिंग प्रलंबित आहे (2°C–8°C राखा)",
            },
          },
          equipmentIssues: {
            "eq-wh-1": {
              equipment: "बे 3 फोर्कलिफ्ट #2",
              issue: "लिफ्ट पाईपजवळ किरकोळ हायड्रॉलिक तेल गळती",
              safetyInstruction:
                "कॉशन टेप लावला आहे; तंत्रज्ञाने तपासेपर्यंत फोर्कलिफ्ट #2 वापरू नका",
            },
          },
          safetyWarnings: {
            "sw-wh-1": {
              title: "बे 3 फोर्कलिफ्ट #2 तेल गळती — सावधानता क्षेत्र",
              actionRequired:
                "बे 3 मध्ये कॉशन टेप कायम ठेवा आणि दुरुस्ती होईपर्यंत फोर्कलिफ्ट #2 वापरू नका",
            },
          },
        },
        ta: {
          summary:
            "420 பார்சல்கள் அனுப்பப்பட்டன. 65 கோல்ட்-செயின் பெட்டிகள் டாக் லோடிங்கிற்கு நிலுவையில் உள்ளன (அவசரம்). பே 3 ஃபோர்க்லிஃப்ட் #2-இல் சிறிய ஹைட்ராலிக் எண்ணெய் கசிவு உள்ளது — எச்சரிக்கை டேப் ஒட்டப்பட்டு தொழில்நுட்ப ஆய்வுக்காக காத்திருக்கிறது.",
          completedTasks: [
            "இரவு ஷிப்டில் 420 பார்சல்கள் அனுப்பப்பட்டன",
            "பே 3 ஃபோர்க்லிஃப்ட் #2 சுற்றி எச்சரிக்கை டேப் அமைக்கப்பட்டது",
          ],
          pendingWork: {
            "pw-wh-1": {
              task: "65 கோல்ட்-செயின் பெட்டிகள் டாக் லோடிங் நிலுவையில் உள்ளன (2°C–8°C பராமரிக்கவும்)",
            },
          },
          equipmentIssues: {
            "eq-wh-1": {
              equipment: "பே 3 ஃபோர்க்லிஃப்ட் #2",
              issue: "லிஃப்ட் குழாயில் சிறிய ஹைட்ராலிக் எண்ணெய் கசிவு",
              safetyInstruction:
                "எச்சரிக்கை டேப் ஒட்டப்பட்டுள்ளது; தொழில்நுட்பர் ஆய்வு செய்யும் வரை ஃபோர்க்லிஃப்ட் #2-ஐ பயன்படுத்த வேண்டாம்",
            },
          },
          safetyWarnings: {
            "sw-wh-1": {
              title: "பே 3 ஃபோர்க்லிஃப்ட் #2 எண்ணெய் கசிவு — எச்சரிக்கை பகுதி",
              actionRequired:
                "பே 3-இல் எச்சரிக்கை டேப் வைத்திருக்கவும்; பழுது நீங்கும் வரை ஃபோர்க்லிஃப்ட் #2-ஐ இயக்க வேண்டாம்",
            },
          },
        },
      },
      auditEvents: [
        {
          id: "ae-wh-1",
          action: "CREATED",
          actor: "Vikram Deshmukh (Dock Supervisor)",
          timestamp: sevenHoursAgo,
          displayMessage: "Handover logged by Outgoing Shift (Warehouse)",
        },
      ],
    },
  ];
}
