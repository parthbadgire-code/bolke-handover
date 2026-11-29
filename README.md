# Bolke Handover — Voice-First Shift Handover Platform

> **Built for Build for Bharat** — Multilingual, voice-first shift continuity for Indian frontline workplaces: factories, hospitals, warehouses, and hotels.

Frontline supervisors at shift change rarely have time to type long English reports on a desktop. **Bolke Handover** lets outgoing staff speak naturally in **English, Hinglish, Hindi (हिन्दी), Marathi (मराठी), or Tamil (தமிழ்)**, structures the spoken update into actionable tasks, equipment faults, and critical safety warnings, and lets incoming staff **listen**, **translate**, **acknowledge**, and **query** shift logs hands-free.

---

## Key Capabilities

1. **Zero-Key Boot Guarantee (`Engine: Local Smart Parser (No-Key Mode)`)**:
   - Boots cleanly via `docker compose up --build` on `http://localhost:3000` with **no `.env` file or external API keys required**.
   - Dual-mode AI engine (`src/lib/ai-engine.ts`): uses `@google/genai` (`gemini-4-hydrogen`) or OpenAI (`gpt-4o-mini`) when `GEMINI_API_KEY` or `OPENAI_API_KEY` is provided, and runs our deterministic multilingual NLP parser & grounded retrieval responder (`src/lib/local-nlp.ts`) automatically whenever no key is set (or if external calls fail).
2. **Voice-First Outgoing Handover (`Record Handover` tab)**:
   - Live browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) dynamically localized for `en-IN`, `hi-IN`, `mr-IN`, and `ta-IN`, with live audio waveform bars, recording timer, interim preview, and editable fallback box.
   - 4 one-click realistic Indian workplace presets (Factory Hinglish, Hospital ICU-B Hinglish/Hindi, Warehouse English/Hinglish, Hotel Marathi/Hinglish).
   - Inline review editor for priorities, maintenance statuses, safety warnings, and multilingual previews before publishing.
3. **Incoming Shift Safety & Accountability (`Shift Dashboard` tab)**:
   - High-contrast Crimson Red alert banner surfacing `UNINSPECTED` machinery faults and unacknowledged `CRITICAL` safety warnings.
   - Instant 5-language switching (`English`, `Hinglish`, `हिन्दी`, `मराठी`, `தமிழ்`) and hands-free **"Listen to Briefing"** audio playback (`window.speechSynthesis`).
   - One-tap sign-off actions (`Acknowledge Safety Alert`, `Start Task`, `Mark Complete`, `Mark In Repair`, `Mark Resolved`) with persistent audit timestamps.
4. **Grounded Shift Q&A (`Ask AI` tab)**:
   - Voice + text conversational assistant with **"Read Answer Aloud"** TTS toggle and quick-tap starter chips.
   - Answers strictly from persisted logs in `/app/data/handovers.json`, citing **Department**, **Shift**, **Item Name**, **Status**, and **Required Safety Action**.

---

## Architecture

```
Browser (Next.js 15 App Router + Industrial Dark UI)
  ├── Web Speech API (en-IN / hi-IN / mr-IN / ta-IN STT + speechSynthesis TTS)
  ├── /api/handovers           -> Read & Publish persisted shift logs
  ├── /api/handovers/structure -> Dual-mode AI extraction (Live LLM OR Local NLP)
  ├── /api/handovers/[id]      -> Accountability sign-offs & audit timestamps
  └── /api/chat                -> Grounded retrieval Q&A with log citations
                                        │
                                        ▼
                           /app/data/handovers.json
                     (Auto-seeded on first boot via instrumentation)
```

---

## Quickstart (Zero-Key Docker)

Start the production app with zero `.env` configuration:

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000).
- On first startup, `/app/data/handovers.json` (volume-mounted to `./data:/app/data`) is auto-created with 3 pre-seeded shift handovers (Factory Plant A, Hospital Ward ICU-B, Warehouse Logistics Hub).
- The header displays `Engine: Local Smart Parser (No-Key Mode)` when no API key is configured.

### Optional: Enable Live LLM Mode

Copy `.env.example` to `.env` and add either key:

```bash
cp .env.example .env
# Edit .env to set GEMINI_API_KEY or OPENAI_API_KEY
docker compose up --build
```

---

## Local Development (Without Docker)

```bash
npm install
npm run dev
```

For production verification:

```bash
npm run typecheck
npm run build
npm start
```

---

## 3-Minute Hackathon Demo Script

1. **0:00–0:40 — Incoming Shift Safety First (`Shift Dashboard`)**:
   - Open `http://localhost:3000` and switch to **Shift Dashboard**.
   - Point out the red **Critical Safety Banner** at the top flagging `CNC Machine #4 — Unusual vibration detected | Maintenance: NOT YET INSPECTED`.
   - Switch the top **Preferred Language** selector from `Hinglish` -> `Hindi (हिन्दी)` -> `Marathi (मराठी)` -> `Tamil (தமிழ்)` to show instant multilingual translation, then click **Listen to Briefing** to demonstrate hands-free audio readout.
   - Click **Acknowledge Safety Alert** or **Mark Complete** on a pending task and highlight the audit timestamp (`Acknowledged by Incoming Shift at ...`).
2. **0:40–1:50 — Voice-First Outgoing Handover (`Record Handover`)**:
   - Switch to **Record Handover** and tap the pulsing cyan **Tap to Speak Shift Update** button (or click the **Hotel Ops • Marathi/Hinglish** preset for noisy demo rooms).
   - Click **Generate Structured Handover** to watch the Hinglish/Marathi speech transform into structured `Safety Warnings`, `Equipment Issues`, `Pending Work`, and `Completed Tasks`.
   - Adjust a priority inline, preview the Tamil/Hindi translation pills, and tap **Publish Shift Handover**.
3. **1:50–2:40 — Grounded Shift Q&A (`Ask AI`)**:
   - Switch to **Ask AI** and tap `"Are there any machines that need attention?"` or `"What tasks are still pending?"` (or ask by voice).
   - Show that every answer cites the exact **Department**, **Shift**, **Equipment/Task**, **Maintenance Status**, and **Safety Action** from `handovers.json`.
4. **2:40–3:00 — Zero-Key Reliability (`Settings`)**:
   - Open the **Settings** gear icon to show the `"API key not set — running in built-in Local Parser mode"` banner and **Reset Demo Data** button for instant repeatability.
