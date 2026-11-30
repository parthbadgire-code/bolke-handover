export type DefaultFacilityDepartment =
  | "Factory Floor (Plant A)"
  | "Hospital Ward (ICU-B)"
  | "Warehouse (Logistics Hub)"
  | "Hotel Operations";

export type FacilityDepartment = DefaultFacilityDepartment | (string & {});

export type DefaultShiftType =
  | "Morning (06:00–14:00)"
  | "Evening (14:00–22:00)"
  | "Night (22:00–06:00)";

export type ShiftType = DefaultShiftType | (string & {});

export type AppLanguage = "en" | "hinglish" | "hi" | "mr" | "ta";

export type PendingPriority = "HIGH" | "MEDIUM" | "LOW";
export type PendingStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";
export type MaintenanceStatus =
  | "UNINSPECTED"
  | "REPORTED"
  | "IN_REPAIR"
  | "RESOLVED";
export type SafetySeverity = "CRITICAL" | "WARNING";

export type AIProviderChoice =
  | "auto"
  | "gemini"
  | "openai"
  | "groq"
  | "ollama"
  | "local-nlp";

export interface PendingWorkItem {
  id: string;
  task: string;
  priority: PendingPriority;
  status: PendingStatus;
  auditNote?: string;
  updatedAt?: string;
}

export interface EquipmentIssueItem {
  id: string;
  equipment: string;
  issue: string;
  maintenanceStatus: MaintenanceStatus;
  safetyInstruction: string;
  auditNote?: string;
  updatedAt?: string;
}

export interface SafetyWarningItem {
  id: string;
  title: string;
  severity: SafetySeverity;
  actionRequired: string;
  acknowledged: boolean;
  auditNote?: string;
  acknowledgedAt?: string;
}

export interface ShiftNoteItem {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface TranslatedHandoverView {
  summary: string;
  completedTasks: string[];
  pendingWork: Record<string, { task: string }>;
  equipmentIssues: Record<
    string,
    { equipment: string; issue: string; safetyInstruction: string }
  >;
  safetyWarnings: Record<string, { title: string; actionRequired: string }>;
}

export interface AuditEvent {
  id: string;
  action: string;
  actor: string;
  timestamp: string;
  displayMessage: string;
}

export interface StructuredHandoverDraft {
  summary: string;
  completedTasks: string[];
  pendingWork: PendingWorkItem[];
  equipmentIssues: EquipmentIssueItem[];
  safetyWarnings: SafetyWarningItem[];
  translations: Record<AppLanguage, TranslatedHandoverView>;
}

export interface HandoverRecord extends StructuredHandoverDraft {
  id: string;
  department: FacilityDepartment;
  shift: ShiftType;
  createdAt: string;
  outgoingWorkerName: string;
  sourceLanguage: AppLanguage;
  rawTranscript: string;
  aiEngineUsed: "live-llm" | "local-parser";
  aiProviderUsed?: string;
  audioUrl?: string;
  audioDurationSec?: number;
  shiftNotes?: ShiftNoteItem[];
  isSeed?: boolean;
  auditEvents: AuditEvent[];
}

export interface EngineStatus {
  mode: "live-llm" | "local-parser";
  provider: "gemini" | "openai" | "groq" | "ollama" | "local-nlp";
  modelName?: string;
  label: string;
  hasApiKey: boolean;
  hasServerStt: boolean;
  hasWisprKey: boolean;
  sttLabel: string;
}

export interface RuntimeSettings {
  preferredProvider: AIProviderChoice;
  wisprApiKey: string;
  geminiApiKey: string;
  geminiModel: string;
  openaiApiKey: string;
  openaiModel: string;
  groqApiKey: string;
  groqModel: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
  operatorName: string;
  customDepartments: string[];
  customDictionary: string[];
}

export interface PublicSettingsSummary {
  preferredProvider: AIProviderChoice;
  hasWisprKey: boolean;
  wisprKeyMasked: string;
  hasGeminiKey: boolean;
  geminiKeyMasked: string;
  geminiModel: string;
  hasOpenAIKey: boolean;
  openaiKeyMasked: string;
  openaiModel: string;
  hasGroqKey: boolean;
  groqKeyMasked: string;
  groqModel: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
  operatorName: string;
  customDepartments: string[];
  customDictionary: string[];
  storageMode?: "postgres" | "file";
  envKeysDetected: {
    wispr: boolean;
    gemini: boolean;
    openai: boolean;
    groq: boolean;
  };
}

export interface ChatCitation {
  handoverId: string;
  department: FacilityDepartment;
  shift: ShiftType;
  itemName: string;
  status: string;
  safetyAction: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  citations?: ChatCitation[];
  engineLabel?: string;
}
