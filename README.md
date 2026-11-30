# Bolke Handover — Voice-First Shift Handover Platform

> **Built for Scaler × Wispr Flow ("India Runs on Voice")** — Multilingual, voice-first shift continuity for Indian frontline workplaces: factories, hospitals, warehouses, and hotels.

Frontline supervisors at shift change rarely have time to type long English reports on a desktop. **Bolke Handover** lets outgoing staff speak naturally in **English, Hinglish, Hindi (हिन्दी), Marathi (मराठी), or Tamil (தமிழ்)**, structures the spoken update into actionable tasks, equipment faults, and critical safety warnings, and lets incoming staff **listen**, **translate**, **acknowledge**, and **query** shift logs hands-free.

---

## Scaler × Wispr Flow Integration

Bolke Handover natively integrates **Wispr Flow** in two complementary ways so it works both **with a Wispr Flow Developer Key** and **immediately with Wispr Flow Desktop (zero key)**:

1. **Wispr Flow Voice Interface API (`platform-api.wisprflow.ai`)**:
   - **16kHz Mono PCM16 WAV Pipeline**: Browser microphone recordings (`MediaRecorder`) and uploaded voice notes are converted client-side into Base64 16kHz PCM16 WAV (`src/lib/audio-wav.ts`), matching Wispr Flow's REST API format (`POST /api/v1/dash/api`).
   - **Cold-Start Warmup**: Tapping the microphone fires a non-blocking warmup (`GET /api/v1/dash/warmup_dash` via `POST /api/transcribe/warmup`).
   - **Context-Aware `dictionary_context` & Continuation**: Every call automatically injects active facility terminology, custom jargon, and live equipment/patient names (`src/lib/wispr-dictionary.ts`) plus `textbox_contents.before_text` so code-switched Hinglish machine IDs (`CNC Machine #4`, `ICU-B`, `Cold-chain`, `SpO2`) transcribe with auto-edits and high precision.
2. **Wispr Flow Desktop Push-to-Talk (`Fn`) Mode**:
   - Click **"Wispr Fn"** in Chat Mode or **"Dictate with Wispr Flow Desktop (`Fn`)"** in **Record Studio**, hold `Fn`, and speak naturally—Wispr Flow auto-edits filler words and mid-sentence corrections straight into the transcript, with an optional **Auto-Structure on Pause (1.8s)** trigger and 1-click **Copy Terms for Wispr Flow App**.

---

## Key Capabilities

1. **Live Multi-Provider AI Engine + Zero-Key Local Fallback (`src/lib/ai-engine.ts`)**:
   - Supports **Groq** (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `whisper-large-v3-turbo`, `canopylabs/orpheus-v1-english` with automatic live `/openai/v1/models` discovery), **Google Gemini** (`gemini-4-hydrogen`), **OpenAI** (`gpt-4o-mini`), **Local Ollama**, and the built-in **Local Smart Parser** (`src/lib/local-nlp.ts`).
2. **Voice-First Outgoing Handover & Multilingual Neural TTS (`POST /api/tts`)**:
   - Live browser Web Speech API (`en-IN`, `hi-IN`, `mr-IN`, `ta-IN`) paired with server-side 16kHz WAV STT and native server-side neural TTS audio playback across all 5 languages.
3. **Real-Time Multi-Screen Sync (`GET /api/events` SSE) & Authenticated Audit Trails**:
   - All workspace routes verify signed `Authorization: Bearer <token>` / `bolke_session` sessions, stamp audit events per logged-in supervisor, and push live updates across connected tabs and devices via Server-Sent Events.
4. **Dual Persistence (`PostgreSQL` or Local Disk `/app/data`)**:
   - Uses PostgreSQL (`DATABASE_URL`) automatically in cloud deployments (including uploaded `.wav` voice notes) and falls back cleanly to `/app/data` JSON files for zero-config Docker Compose.

---

## Quickstart (Zero-Key Docker)

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000).
- On first startup, `/app/data/handovers.json` is auto-created with 3 pre-seeded shift handovers (Factory Plant A, Hospital Ward ICU-B, Warehouse Logistics Hub).

---

## Split Deployment: Vercel (Frontend) + Render (Backend)

### 1. Deploy Backend on Render (`render.yaml`)
Create a new **Web Service** on Render pointing to this repository (it detects `render.yaml` / `Dockerfile` automatically). Set environment variables on Render:
- `AUTH_SECRET`: random 32+ char string (auto-generated via `render.yaml`)
- `GROQ_API_KEY` (and optional `WISPR_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`)
- `CORS_ALLOWED_ORIGINS`: your Vercel URL (e.g. `https://bolke-handover.vercel.app`)
- `DATABASE_URL` *(recommended for Render Free Tier)*: Postgres connection string (e.g. free Neon / Supabase / Render Postgres) so users, logs, and audio recordings persist across restarts.

Verify backend health at `https://<your-render-service>.onrender.com/api/health`.

### 2. Deploy Frontend on Vercel (`vercel.json`)
Import the same repository in Vercel (`vercel.json` is pre-configured) and set:
- `NEXT_PUBLIC_API_BASE_URL`: `https://<your-render-service>.onrender.com` (no trailing slash)

Frontend browser requests automatically attach `Authorization: Bearer <token>` and hit Render directly with CORS enabled.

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
