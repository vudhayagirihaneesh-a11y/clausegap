export const TO_BE_CONFIRMED = "To be confirmed" as const;

export type AnalysisMode = "llm" | "offline_fallback";

export type AuditStatus = "confirmed" | "unclear" | "missing";

export type QuestionPriority = "high" | "medium" | "low";

export interface QuoteSpan {
  start: number;
  end: number;
}

export interface ConflictRiskNote {
  term: string;
  riskLevel: "high" | "medium";
  note: string;
  suggestedQuestion: string;
}

export interface VerificationTraceItem {
  claimId: string;
  label: string;
  status: AuditStatus;
  matchType: "exact" | "normalized" | "rejected" | "none";
  quote: string | null;
  span: QuoteSpan | null;
}

export interface CategoryReadiness {
  category: string;
  confirmed: number;
  unclear: number;
  missing: number;
  total: number;
  readinessPct: number;
}

export interface ScopeExclusionItem {
  id: string;
  category: string;
  label: string;
  reason: string;
  status: "excluded_until_confirmed";
}

export interface ContradictionFlag {
  id: string;
  field: string;
  previousQuote: string;
  newQuote: string;
  explanation: string;
}

export interface BriefDiffItem {
  id: string;
  field: keyof Omit<BriefData, "projectType">;
  label: string;
  beforeValue: string;
  afterValue: string;
  quote: string;
  span: QuoteSpan | null;
  contradiction?: string;
  decision: "pending" | "accepted" | "rejected";
}

export interface AnalysisRequest {
  rawText: string;
  projectType: string;
  maskPii: boolean;
}

export interface VerificationSummary {
  totalClaims: number;
  verifiedQuotes: number;
  blockedClaims: number;
}

export interface AuditItem {
  id: string;
  category: string;
  label: string;
  status: AuditStatus;
  summary: string;
  /** Exact verbatim substring from the analyzed text, or null for missing items. */
  quote: string | null;
  quoteSpan?: QuoteSpan | null;
  conflictRisks?: ConflictRiskNote[];
  rationale?: string;
}

export interface BriefField {
  value: string;
  status: "confirmed" | "to_be_confirmed";
  /** Exact verbatim substring supporting a confirmed value, or null when unsettled. */
  quote: string | null;
}

export interface BriefData {
  projectTitle: BriefField;
  projectType: string;
  summary: BriefField;
  goals: BriefField;
  targetAudience: BriefField;
  scopeIn: BriefField;
  scopeOut: BriefField;
  timeline: BriefField;
  budget: BriefField;
  revisionsPolicy: BriefField;
  clientDependencies: BriefField;
}

export interface Deliverable {
  id: string;
  title: string;
  description: string;
  /** Confirmed-only deliverables must always cite an exact verbatim quote. */
  quote: string;
  quoteSpan?: QuoteSpan | null;
  checked?: boolean;
}

export interface Question {
  id: string;
  priority: QuestionPriority;
  category: string;
  question: string;
  whyItMatters: string;
  relatedQuote?: string | null;
}

export interface AnalysisResponse {
  mode: AnalysisMode;
  verification: VerificationSummary;
  maskedText: string;
  auditItems: AuditItem[];
  brief: BriefData;
  deliverables: Deliverable[];
  questions: Question[];
  verificationTrace?: VerificationTraceItem[];
  categoryReadiness?: CategoryReadiness[];
  exclusions?: ScopeExclusionItem[];
}
