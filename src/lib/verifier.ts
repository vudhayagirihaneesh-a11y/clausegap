import { findVagueTermRisks } from "@/lib/lexicon";
import {
  computeCategoryReadiness,
  generateScopeExclusions,
  getRubricForProjectType,
} from "@/lib/rubrics";
import {
  TO_BE_CONFIRMED,
  type AnalysisResponse,
  type AuditItem,
  type AuditStatus,
  type BriefData,
  type BriefField,
  type Deliverable,
  type Question,
  type QuestionPriority,
  type QuoteSpan,
  type VerificationTraceItem,
} from "@/types/clausegap";

const SMART_SINGLE_QUOTES = /[\u2018\u2019\u201A\u201B\u2032]/g;
const SMART_DOUBLE_QUOTES = /[\u201C\u201D\u201E\u201F\u2033]/g;
const SINGLE_QUOTE_CHAR_SET = new Set([
  "\u2018",
  "\u2019",
  "\u201A",
  "\u201B",
  "\u2032",
]);
const DOUBLE_QUOTE_CHAR_SET = new Set([
  "\u201C",
  "\u201D",
  "\u201E",
  "\u201F",
  "\u2033",
]);
const HAS_ALPHANUMERIC = /[\p{L}\p{N}]/u;

interface NormalizedTextWithMap {
  normalized: string;
  origStarts: number[];
  origEnds: number[];
}

function normalizeChar(ch: string): string {
  if (SINGLE_QUOTE_CHAR_SET.has(ch)) {
    return "'";
  }
  if (DOUBLE_QUOTE_CHAR_SET.has(ch)) {
    return '"';
  }
  return ch.toLowerCase();
}

/**
 * Normalizes whitespace, curly quotes, and casing while preserving character
 * index mappings back to the original `rawText`.
 */
function buildNormalizedIndexMap(text: string): NormalizedTextWithMap {
  let normalized = "";
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      const start = i;
      while (i < text.length && /\s/.test(text[i])) {
        i += 1;
      }
      if (normalized.length > 0 && i < text.length) {
        normalized += " ";
        origStarts.push(start);
        origEnds.push(i);
      }
      continue;
    }

    const mapped = normalizeChar(ch);
    for (let k = 0; k < mapped.length; k += 1) {
      normalized += mapped[k];
      origStarts.push(i);
      origEnds.push(i + 1);
    }
    i += 1;
  }

  return { normalized, origStarts, origEnds };
}

/**
 * Normalizes a candidate quote for case-insensitive, whitespace- and
 * smart-quote-tolerant substring comparison.
 */
export function normalizeForQuoteMatch(text: string): string {
  return text
    .replace(SMART_SINGLE_QUOTES, "'")
    .replace(SMART_DOUBLE_QUOTES, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export interface VerbatimQuoteMatch {
  quote: string;
  start: number;
  end: number;
}

/**
 * Checks whether `candidateQuote` exists in `rawText` (normalizing whitespace,
 * smart/curly quotes, and letter casing). Returns the exact verbatim slice and
 * `[start, end]` character offsets in `rawText` when matched, or `null`.
 */
export function findVerbatimQuoteWithSpan(
  rawText: string,
  candidateQuote: string | null | undefined
): VerbatimQuoteMatch | null {
  if (!rawText || typeof candidateQuote !== "string") {
    return null;
  }

  const normalizedQuote = normalizeForQuoteMatch(candidateQuote);
  if (!normalizedQuote || !HAS_ALPHANUMERIC.test(normalizedQuote)) {
    return null;
  }

  const { normalized, origStarts, origEnds } = buildNormalizedIndexMap(rawText);
  if (!normalized) {
    return null;
  }

  const matchIndex = normalized.indexOf(normalizedQuote);
  if (matchIndex === -1) {
    return null;
  }

  const endIdx = matchIndex + normalizedQuote.length - 1;
  const rawStart = origStarts[matchIndex];
  const rawEnd = origEnds[endIdx];
  if (rawStart === undefined || rawEnd === undefined || rawEnd <= rawStart) {
    return null;
  }

  const untrimmed = rawText.slice(rawStart, rawEnd);
  const leadingWs = untrimmed.length - untrimmed.trimStart().length;
  const trailingWs = untrimmed.length - untrimmed.trimEnd().length;
  const start = rawStart + leadingWs;
  const end = rawEnd - trailingWs;
  if (end <= start) {
    return null;
  }

  const quote = rawText.slice(start, end);
  return quote.length > 0 ? { quote, start, end } : null;
}

/**
 * Checks whether `candidateQuote` exists in `rawText` (normalizing whitespace,
 * smart/curly quotes, and letter casing). Returns the exact verbatim slice from
 * `rawText` when matched, or `null` if invalid/fabricated.
 */
export function findVerbatimQuote(
  rawText: string,
  candidateQuote: string | null | undefined
): string | null {
  return findVerbatimQuoteWithSpan(rawText, candidateQuote)?.quote ?? null;
}

function normalizeAuditStatus(status: unknown): AuditStatus {
  if (typeof status === "string") {
    const lower = status.trim().toLowerCase();
    if (lower === "confirmed") return "confirmed";
    if (lower === "unclear") return "unclear";
  }
  return "missing";
}

function normalizePriority(priority: unknown): QuestionPriority {
  if (typeof priority === "string") {
    const lower = priority.trim().toLowerCase();
    if (lower === "high" || lower === "medium" || lower === "low") {
      return lower;
    }
  }
  return "medium";
}

function extractCandidateQuote(record: {
  quote?: unknown;
  verbatim_quote?: unknown;
}): string | null {
  if (typeof record.quote === "string") {
    return record.quote;
  }
  if (typeof record.verbatim_quote === "string") {
    return record.verbatim_quote;
  }
  return null;
}

function makeUnsettledField(): BriefField {
  return {
    value: TO_BE_CONFIRMED,
    status: "to_be_confirmed",
    quote: null,
  };
}

function isQuoteBackedByConfirmed(
  quote: string,
  confirmedNormQuotes: string[]
): boolean {
  const norm = normalizeForQuoteMatch(quote);
  if (!norm) {
    return false;
  }
  return confirmedNormQuotes.some(
    (confirmed) =>
      confirmed === norm || confirmed.includes(norm) || norm.includes(confirmed)
  );
}

interface RequiredOmissionSlot {
  id: string;
  category: string;
  label: string;
  description: string;
  whyItMatters: string;
  pattern: RegExp;
  isBriefConfirmed?: (brief: BriefData) => boolean;
}

const BUDGET_PATTERN = /\b(budget|pricing|price\s*range|cost|fee|cap)\b/i;
const TIMELINE_PATTERN =
  /\b(target\s*deadline|launch\s*date|deadline|timeline|target\s*timeframe|schedule|delivery\s*date)\b/i;
const REVISIONS_PATTERN =
  /\b(revision\s*rounds?|revisions?|feedback\s*cycles?|revision\s*policy)\b/i;
const COPY_OWNERSHIP_PATTERN =
  /\b(content\s*(?:&|and)?\s*copy|copy\s*ownership|content\s*ownership|copywriting|seed\s*data|messaging\s*(?:&|and)?\s*brand\s*copy|final\s*text|copy\s*(?:&|and)\s*imagery)\b/i;
const BRAND_ASSETS_PATTERN =
  /\b(brand\s*(?:assets?|guidelines?|kit)|existing\s*assets?|visual\s*assets?|design\s*inputs?|logo\s*files?|design\s*assets?)\b/i;
const AUDIENCE_PATTERN =
  /\b(target\s*audience|audience|end\s*users?|user\s*persona|demographics?)\b/i;
const GOALS_PATTERN =
  /\b(goals?|objectives?|business\s*outcomes?|purpose|kpi)\b/i;
const SCOPE_OUT_PATTERN =
  /\b(out[\s-]*of[\s-]*scope|scope\s*out|exclusions?|excluded|not\s*included)\b/i;
const PROJECT_TITLE_PATTERN =
  /\b(project\s*title|project\s*name|client\s*name|brand\s*name)\b/i;
const HOSTING_PATTERN =
  /\b(hosting|deployment|domain\s*(?:&|and)?\s*dns|ci\/cd|asset\s*hosting|file\s*handoff)\b/i;
const DONE_CRITERIA_PATTERN =
  /\b(definition\s*of\s*done|launch\s*&\s*qa|qa\s*criteria|acceptance\s*criteria|production\s*acceptance|license\s*sign-off)\b/i;

const RUBRIC_SLOT_MATCHERS: Record<
  string,
  {
    pattern: RegExp;
    isBriefConfirmed?: (brief: BriefData) => boolean;
  }
> = {
  "page-screen-count": {
    pattern:
      /\b(page[\s/-]*screen[\s/-]*count|page\s*count|screen\s*count|user-flow\s*count|deliverable\s*&\s*screen\s*count|sitemap|number\s*of\s*pages|pages?\s*&\s*sitemap|page\s*or\s*screen|pages?\s*\/\s*screens?|page\s*list)\b/i,
    isBriefConfirmed: (brief) =>
      brief.scopeIn.status === "confirmed" &&
      /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|landing\s*page|pages?|screens?)\b/i.test(
        brief.scopeIn.value
      ),
  },
  "core-features": {
    pattern:
      /\b(core\s*(?:website\s*|app\s*|brand\s*)?(?:features?|functionality|deliverables?)|functional\s*scope|features?\s*(?:&|and)\s*integrations?|required\s*features?|feature\s*list|key\s*features?)\b/i,
  },
  "content-copy-ownership": {
    pattern: COPY_OWNERSHIP_PATTERN,
    isBriefConfirmed: (brief) =>
      brief.clientDependencies.status === "confirmed" &&
      /\b(copy|content|text|copywriting)\b/i.test(
        brief.clientDependencies.value
      ),
  },
  "brand-assets": {
    pattern: BRAND_ASSETS_PATTERN,
    isBriefConfirmed: (brief) =>
      brief.clientDependencies.status === "confirmed" &&
      /\b(brand|logo|assets?|fonts?|guidelines)\b/i.test(
        brief.clientDependencies.value
      ),
  },
  "target-deadline": {
    pattern: TIMELINE_PATTERN,
    isBriefConfirmed: (brief) => brief.timeline.status === "confirmed",
  },
  "revision-rounds": {
    pattern: REVISIONS_PATTERN,
    isBriefConfirmed: (brief) => brief.revisionsPolicy.status === "confirmed",
  },
  "hosting-deployment": {
    pattern: HOSTING_PATTERN,
  },
  "definition-of-done": {
    pattern: DONE_CRITERIA_PATTERN,
  },
};

function isNonDeliverableMetaItem(item: AuditItem): boolean {
  const haystack = `${item.id} ${item.category} ${item.label}`;
  return (
    BUDGET_PATTERN.test(haystack) ||
    TIMELINE_PATTERN.test(haystack) ||
    REVISIONS_PATTERN.test(haystack) ||
    COPY_OWNERSHIP_PATTERN.test(haystack) ||
    BRAND_ASSETS_PATTERN.test(haystack) ||
    AUDIENCE_PATTERN.test(haystack) ||
    GOALS_PATTERN.test(haystack) ||
    SCOPE_OUT_PATTERN.test(haystack) ||
    PROJECT_TITLE_PATTERN.test(haystack) ||
    HOSTING_PATTERN.test(haystack) ||
    DONE_CRITERIA_PATTERN.test(haystack)
  );
}

function deriveConfirmedValue(item: AuditItem): string {
  const quote = item.quote ?? "";
  const summary = item.summary.trim();
  if (!summary || summary.toLowerCase() === TO_BE_CONFIRMED.toLowerCase()) {
    return quote;
  }
  return summary.replace(
    /^(?:Stated budget|Target date stated|Target timeframe|Included revisions|Explicit scope count):\s*/i,
    ""
  );
}

/**
 * Ensures verified `Confirmed` audit items stay 100% consistent with `brief`
 * and `deliverables` when the model left corresponding brief fields as
 * `"To be confirmed"` or omitted verified deliverables.
 */
function syncConfirmedToBriefAndDeliverables(
  auditItems: AuditItem[],
  brief: BriefData,
  deliverables: Deliverable[]
): { brief: BriefData; deliverables: Deliverable[] } {
  const syncedBrief: BriefData = { ...brief };
  const syncedDeliverables: Deliverable[] = [...deliverables];

  const confirmedItems = auditItems.filter(
    (item): item is AuditItem & { quote: string } =>
      item.status === "confirmed" && typeof item.quote === "string" && item.quote.length > 0
  );

  const hasTimelineConflict = auditItems.some(
    (item) =>
      item.status === "unclear" &&
      /\b(timeline\s*conflict|conflicting.*deadline|target\s*deadline)\b/i.test(
        `${item.category} ${item.label}`
      )
  );

  const scopeCandidates: Array<AuditItem & { quote: string }> = [];

  for (const item of confirmedItems) {
    const haystack = `${item.id} ${item.category} ${item.label}`;

    if (
      syncedBrief.budget.status !== "confirmed" &&
      BUDGET_PATTERN.test(haystack)
    ) {
      syncedBrief.budget = {
        value: deriveConfirmedValue(item),
        status: "confirmed",
        quote: item.quote,
      };
      continue;
    }

    if (
      syncedBrief.timeline.status !== "confirmed" &&
      !hasTimelineConflict &&
      TIMELINE_PATTERN.test(haystack)
    ) {
      syncedBrief.timeline = {
        value: deriveConfirmedValue(item),
        status: "confirmed",
        quote: item.quote,
      };
      continue;
    }

    if (
      syncedBrief.revisionsPolicy.status !== "confirmed" &&
      REVISIONS_PATTERN.test(haystack)
    ) {
      syncedBrief.revisionsPolicy = {
        value: deriveConfirmedValue(item),
        status: "confirmed",
        quote: item.quote,
      };
      continue;
    }

    if (
      syncedBrief.clientDependencies.status !== "confirmed" &&
      (COPY_OWNERSHIP_PATTERN.test(haystack) ||
        BRAND_ASSETS_PATTERN.test(haystack))
    ) {
      syncedBrief.clientDependencies = {
        value: deriveConfirmedValue(item),
        status: "confirmed",
        quote: item.quote,
      };
      continue;
    }

    if (
      syncedBrief.targetAudience.status !== "confirmed" &&
      AUDIENCE_PATTERN.test(haystack)
    ) {
      syncedBrief.targetAudience = {
        value: deriveConfirmedValue(item),
        status: "confirmed",
        quote: item.quote,
      };
      continue;
    }

    if (
      syncedBrief.goals.status !== "confirmed" &&
      GOALS_PATTERN.test(haystack)
    ) {
      syncedBrief.goals = {
        value: deriveConfirmedValue(item),
        status: "confirmed",
        quote: item.quote,
      };
      continue;
    }

    if (
      syncedBrief.scopeOut.status !== "confirmed" &&
      SCOPE_OUT_PATTERN.test(haystack)
    ) {
      syncedBrief.scopeOut = {
        value: deriveConfirmedValue(item),
        status: "confirmed",
        quote: item.quote,
      };
      continue;
    }

    if (
      syncedBrief.projectTitle.status !== "confirmed" &&
      PROJECT_TITLE_PATTERN.test(haystack)
    ) {
      syncedBrief.projectTitle = {
        value: deriveConfirmedValue(item),
        status: "confirmed",
        quote: item.quote,
      };
      continue;
    }

    if (!isNonDeliverableMetaItem(item)) {
      scopeCandidates.push(item);
    }
  }

  // Sync confirmed deliverables that were omitted from `deliverables`
  const existingTitles = new Set(
    syncedDeliverables.map((d) => d.title.trim().toLowerCase())
  );
  const existingQuotes = syncedDeliverables.map((d) =>
    normalizeForQuoteMatch(d.quote)
  );
  const existingIds = new Set(syncedDeliverables.map((d) => d.id));

  for (const item of scopeCandidates) {
    const title = item.label.trim() || item.quote;
    const normTitle = title.toLowerCase();
    const quoteCovered = isQuoteBackedByConfirmed(item.quote, existingQuotes);
    if (existingTitles.has(normTitle) || quoteCovered) {
      continue;
    }

    let id = `deliv-sync-${syncedDeliverables.length + 1}`;
    let suffix = 2;
    while (existingIds.has(id)) {
      id = `deliv-sync-${syncedDeliverables.length + 1}-${suffix}`;
      suffix += 1;
    }
    existingIds.add(id);
    existingTitles.add(normTitle);
    existingQuotes.push(normalizeForQuoteMatch(item.quote));

    syncedDeliverables.push({
      id,
      title,
      description: deriveConfirmedValue(item),
      quote: item.quote,
      quoteSpan: item.quoteSpan ?? null,
    });
  }

  // Sync brief.scopeIn if left unsettled while confirmed scope/deliverables exist
  if (syncedBrief.scopeIn.status !== "confirmed") {
    if (scopeCandidates.length > 0) {
      const combinedScope = scopeCandidates
        .map((item) => deriveConfirmedValue(item))
        .join("; ");
      syncedBrief.scopeIn = {
        value: combinedScope,
        status: "confirmed",
        quote: scopeCandidates[0].quote,
      };
    } else if (syncedDeliverables.length > 0) {
      syncedBrief.scopeIn = {
        value: syncedDeliverables.map((d) => d.title).join(", "),
        status: "confirmed",
        quote: syncedDeliverables[0].quote,
      };
    }
  }

  return { brief: syncedBrief, deliverables: syncedDeliverables };
}

function appendMissingRubricItems(
  auditItems: AuditItem[],
  brief: BriefData,
  deliverables: Deliverable[],
  projectType: string
): AuditItem[] {
  const rubric = getRubricForProjectType(projectType);
  const requiredSlots: RequiredOmissionSlot[] = rubric.map((item) => {
    const matcher = RUBRIC_SLOT_MATCHERS[item.id];
    return {
      id: item.id,
      category: item.category,
      label: item.label,
      description: item.description,
      whyItMatters: item.whyItMatters,
      pattern:
        matcher?.pattern ??
        new RegExp(item.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
      isBriefConfirmed: matcher?.isBriefConfirmed,
    };
  });

  requiredSlots.push({
    id: "budget",
    category: "Commercial Terms",
    label: "Budget & pricing range",
    description:
      "No target budget, price ceiling, or payment terms are stated in the client message.",
    whyItMatters:
      "Without a confirmed budget range, scope recommendations and estimates risk major misalignment.",
    pattern: BUDGET_PATTERN,
    isBriefConfirmed: (b) => b.budget.status === "confirmed",
  });

  const existingIds = new Set(auditItems.map((item) => item.id));
  const missingLabelsSeen = new Set(
    auditItems
      .filter((item) => item.status === "missing")
      .map((item) => item.label.trim().toLowerCase())
  );

  const appended: AuditItem[] = [];

  for (const slot of requiredSlots) {
    if (slot.isBriefConfirmed?.(brief)) {
      continue;
    }

    const coveredByDeliverable =
      slot.id === "core-features" &&
      deliverables.some(
        (d) =>
          !/^\d+\s+(?:pages?|screens?)/i.test(d.title) &&
          !/^\d+-(?:page|screen)/i.test(d.title)
      );
    if (coveredByDeliverable) {
      continue;
    }

    const coveredByAudit = auditItems.some((item) => {
      const idAndTitle = `${item.id} ${item.category} ${item.label}`;
      return (
        item.id.includes(slot.id) ||
        slot.pattern.test(idAndTitle)
      );
    });
    if (coveredByAudit) {
      continue;
    }

    const normLabel = slot.label.trim().toLowerCase();
    if (missingLabelsSeen.has(normLabel)) {
      continue;
    }
    missingLabelsSeen.add(normLabel);

    let candidateId = `missing-${slot.id}`;
    let suffix = 2;
    while (existingIds.has(candidateId)) {
      candidateId = `missing-${slot.id}-${suffix}`;
      suffix += 1;
    }
    existingIds.add(candidateId);

    appended.push({
      id: candidateId,
      category: slot.category,
      label: slot.label,
      status: "missing",
      summary: slot.description,
      quote: null,
      quoteSpan: null,
      rationale: slot.whyItMatters,
    });
  }

  return [...auditItems, ...appended];
}

/**
 * Layer 3 Programmatic Quote Substring Verifier.
 *
 * Ensures every Confirmed and Unclear item carries a non-empty verbatim quote
 * present in `rawText`, strips fabricated/unconfirmed deliverables, locks all
 * unsettled `brief` fields to `"To be confirmed"`, appends deterministic
 * `missing` items for uncovered rubric/commercial slots, and computes accurate
 * verification counts over quote-bearing claims only.
 */
export function verifyAnalysis(
  rawText: string,
  analysis: AnalysisResponse,
  projectType?: string
): AnalysisResponse {
  let totalClaims = 0;
  let verifiedQuotes = 0;
  let blockedClaims = 0;

  const seenClaimNormQuotes = new Set<string>();
  const verifiedConfirmedNormQuotes: string[] = [];
  const verifiedAuditItems: AuditItem[] = [];
  const missingLabelsSeen = new Set<string>();
  const verificationTrace: VerificationTraceItem[] = [];
  const tracedClaimIds = new Set<string>();

  const rawAuditItems = Array.isArray(analysis.auditItems)
    ? analysis.auditItems
    : [];

  for (const rawItem of rawAuditItems) {
    if (!rawItem || typeof rawItem !== "object") {
      continue;
    }

    const itemWithLegacy = rawItem as AuditItem & { verbatim_quote?: unknown };
    const status = normalizeAuditStatus(rawItem.status);
    const label =
      typeof rawItem.label === "string" && rawItem.label.trim().length > 0
        ? rawItem.label.trim()
        : "Unspecified requirement";
    const category =
      typeof rawItem.category === "string" && rawItem.category.trim().length > 0
        ? rawItem.category.trim()
        : "General";
    const id =
      typeof rawItem.id === "string" && rawItem.id.trim().length > 0
        ? rawItem.id.trim()
        : `audit-${verifiedAuditItems.length + 1}`;

    if (status === "confirmed" || status === "unclear") {
      totalClaims += 1;
      const candidateQuote = extractCandidateQuote(itemWithLegacy);
      const normCandidate = candidateQuote
        ? normalizeForQuoteMatch(candidateQuote)
        : "";
      if (normCandidate) {
        seenClaimNormQuotes.add(normCandidate);
      }

      const spanMatch = findVerbatimQuoteWithSpan(rawText, candidateQuote);
      if (spanMatch) {
        const matchedQuote = spanMatch.quote;
        const quoteSpan: QuoteSpan = {
          start: spanMatch.start,
          end: spanMatch.end,
        };
        const matchType: VerificationTraceItem["matchType"] =
          typeof candidateQuote === "string" &&
          rawText.slice(spanMatch.start, spanMatch.end) === candidateQuote.trim()
            ? "exact"
            : "normalized";

        verifiedQuotes += 1;
        seenClaimNormQuotes.add(normalizeForQuoteMatch(matchedQuote));

        if (status === "confirmed") {
          verifiedConfirmedNormQuotes.push(normalizeForQuoteMatch(matchedQuote));
        }

        const summary =
          typeof rawItem.summary === "string" && rawItem.summary.trim().length > 0
            ? rawItem.summary.trim()
            : matchedQuote;

        const conflictRisks = findVagueTermRisks(`${matchedQuote} ${summary}`);

        verifiedAuditItems.push({
          id,
          category,
          label,
          status,
          summary,
          quote: matchedQuote,
          quoteSpan,
          ...(conflictRisks.length > 0 ? { conflictRisks } : {}),
          ...(typeof rawItem.rationale === "string" && rawItem.rationale.trim()
            ? { rationale: rawItem.rationale.trim() }
            : {}),
        });

        tracedClaimIds.add(id);
        verificationTrace.push({
          claimId: id,
          label,
          status,
          matchType,
          quote: matchedQuote,
          span: quoteSpan,
        });
      } else {
        blockedClaims += 1;
        const normalizedLabel = label.toLowerCase();
        if (!missingLabelsSeen.has(normalizedLabel)) {
          missingLabelsSeen.add(normalizedLabel);
          verifiedAuditItems.push({
            id,
            category,
            label,
            status: "missing",
            summary: TO_BE_CONFIRMED,
            quote: null,
            quoteSpan: null,
            rationale:
              "Unverified claim downgraded: no matching verbatim quote found in source text.",
          });
        }
        tracedClaimIds.add(id);
        verificationTrace.push({
          claimId: id,
          label,
          status: "missing",
          matchType: "rejected",
          quote: null,
          span: null,
        });
      }
      continue;
    }

    const normalizedLabel = label.toLowerCase();
    if (!missingLabelsSeen.has(normalizedLabel)) {
      missingLabelsSeen.add(normalizedLabel);
      verifiedAuditItems.push({
        id,
        category,
        label,
        status: "missing",
        summary:
          typeof rawItem.summary === "string" && rawItem.summary.trim().length > 0
            ? rawItem.summary.trim()
            : TO_BE_CONFIRMED,
        quote: null,
        quoteSpan: null,
        ...(typeof rawItem.rationale === "string" && rawItem.rationale.trim()
          ? { rationale: rawItem.rationale.trim() }
          : {}),
      });
      tracedClaimIds.add(id);
      verificationTrace.push({
        claimId: id,
        label,
        status: "missing",
        matchType: "none",
        quote: null,
        span: null,
      });
    }
  }

  const rawDeliverables = Array.isArray(analysis.deliverables)
    ? analysis.deliverables
    : [];
  const verifiedDeliverables: Deliverable[] = [];
  const seenDeliverableTitles = new Set<string>();

  for (const rawDeliv of rawDeliverables) {
    if (!rawDeliv || typeof rawDeliv !== "object") {
      continue;
    }

    const delivWithLegacy = rawDeliv as Deliverable & { verbatim_quote?: unknown };
    const candidateQuote = extractCandidateQuote(delivWithLegacy);
    const delivSpanMatch = findVerbatimQuoteWithSpan(rawText, candidateQuote);
    const matchedQuote = delivSpanMatch?.quote ?? null;
    const normCandidate = candidateQuote
      ? normalizeForQuoteMatch(candidateQuote)
      : "";

    const backedByConfirmed =
      matchedQuote !== null &&
      isQuoteBackedByConfirmed(matchedQuote, verifiedConfirmedNormQuotes);

    if (!delivSpanMatch || !matchedQuote || !backedByConfirmed) {
      if (!normCandidate || !seenClaimNormQuotes.has(normCandidate)) {
        totalClaims += 1;
        blockedClaims += 1;
        if (normCandidate) {
          seenClaimNormQuotes.add(normCandidate);
        }
      }
      continue;
    }

    const title =
      typeof rawDeliv.title === "string" && rawDeliv.title.trim().length > 0
        ? rawDeliv.title.trim()
        : matchedQuote;
    const normTitle = title.toLowerCase();
    if (seenDeliverableTitles.has(normTitle)) {
      continue;
    }
    seenDeliverableTitles.add(normTitle);

    verifiedDeliverables.push({
      id:
        typeof rawDeliv.id === "string" && rawDeliv.id.trim().length > 0
          ? rawDeliv.id.trim()
          : `deliv-${verifiedDeliverables.length + 1}`,
      title,
      description:
        typeof rawDeliv.description === "string" &&
        rawDeliv.description.trim().length > 0
          ? rawDeliv.description.trim()
          : matchedQuote,
      quote: matchedQuote,
      quoteSpan: {
        start: delivSpanMatch.start,
        end: delivSpanMatch.end,
      },
      ...(typeof rawDeliv.checked === "boolean"
        ? { checked: rawDeliv.checked }
        : {}),
    });
  }

  const verifyBriefField = (field: BriefField | undefined): BriefField => {
    if (!field || typeof field !== "object") {
      return makeUnsettledField();
    }

    const fieldWithLegacy = field as BriefField & { verbatim_quote?: unknown };
    const rawStatus =
      typeof field.status === "string"
        ? field.status.trim().toLowerCase()
        : "to_be_confirmed";

    if (rawStatus !== "confirmed") {
      return makeUnsettledField();
    }

    const rawValue = typeof field.value === "string" ? field.value.trim() : "";
    const candidateQuote = extractCandidateQuote(fieldWithLegacy);
    const matchedQuote = findVerbatimQuote(rawText, candidateQuote);
    const isUnsettledValue =
      !rawValue || rawValue.toLowerCase() === TO_BE_CONFIRMED.toLowerCase();

    if (isUnsettledValue || !matchedQuote) {
      const normCandidate = candidateQuote
        ? normalizeForQuoteMatch(candidateQuote)
        : "";
      if (!normCandidate || !seenClaimNormQuotes.has(normCandidate)) {
        totalClaims += 1;
        blockedClaims += 1;
        if (normCandidate) {
          seenClaimNormQuotes.add(normCandidate);
        }
      }
      return makeUnsettledField();
    }

    return {
      value: rawValue,
      status: "confirmed",
      quote: matchedQuote,
    };
  };

  const rawBrief = analysis.brief ?? ({} as Partial<BriefData>);
  const verifiedBrief: BriefData = {
    projectTitle: verifyBriefField(rawBrief.projectTitle),
    projectType:
      typeof rawBrief.projectType === "string" &&
      rawBrief.projectType.trim().length > 0
        ? rawBrief.projectType.trim()
        : "Auto-detect",
    summary: verifyBriefField(rawBrief.summary),
    goals: verifyBriefField(rawBrief.goals),
    targetAudience: verifyBriefField(rawBrief.targetAudience),
    scopeIn: verifyBriefField(rawBrief.scopeIn),
    scopeOut: verifyBriefField(rawBrief.scopeOut),
    timeline: verifyBriefField(rawBrief.timeline),
    budget: verifyBriefField(rawBrief.budget),
    revisionsPolicy: verifyBriefField(rawBrief.revisionsPolicy),
    clientDependencies: verifyBriefField(rawBrief.clientDependencies),
  };

  const rawQuestions = Array.isArray(analysis.questions)
    ? analysis.questions
    : [];
  const verifiedQuestions: Question[] = [];

  for (const rawQ of rawQuestions) {
    if (!rawQ || typeof rawQ !== "object") {
      continue;
    }
    const questionText =
      typeof rawQ.question === "string" ? rawQ.question.trim() : "";
    if (!questionText) {
      continue;
    }

    const relatedCandidate =
      typeof rawQ.relatedQuote === "string" ? rawQ.relatedQuote : null;
    const matchedRelatedQuote = relatedCandidate
      ? findVerbatimQuote(rawText, relatedCandidate)
      : null;

    verifiedQuestions.push({
      id:
        typeof rawQ.id === "string" && rawQ.id.trim().length > 0
          ? rawQ.id.trim()
          : `q-${verifiedQuestions.length + 1}`,
      priority: normalizePriority(rawQ.priority),
      category:
        typeof rawQ.category === "string" && rawQ.category.trim().length > 0
          ? rawQ.category.trim()
          : "General",
      question: questionText,
      whyItMatters:
        typeof rawQ.whyItMatters === "string" &&
        rawQ.whyItMatters.trim().length > 0
          ? rawQ.whyItMatters.trim()
          : "Clarifies open scope before quoting or starting implementation.",
      relatedQuote: matchedRelatedQuote,
    });
  }

  const { brief: syncedBrief, deliverables: syncedDeliverables } =
    syncConfirmedToBriefAndDeliverables(
      verifiedAuditItems,
      verifiedBrief,
      verifiedDeliverables
    );

  const explicitProjectType =
    typeof projectType === "string" && projectType.trim().length > 0
      ? projectType.trim()
      : undefined;
  const resolvedProjectType =
    explicitProjectType && explicitProjectType !== "Auto-detect"
      ? explicitProjectType
      : syncedBrief.projectType && syncedBrief.projectType !== "Auto-detect"
        ? syncedBrief.projectType
        : explicitProjectType ?? syncedBrief.projectType ?? "Auto-detect";

  const finalAuditItems = appendMissingRubricItems(
    verifiedAuditItems,
    syncedBrief,
    syncedDeliverables,
    resolvedProjectType
  );

  for (const item of finalAuditItems) {
    if (!tracedClaimIds.has(item.id)) {
      tracedClaimIds.add(item.id);
      verificationTrace.push({
        claimId: item.id,
        label: item.label,
        status: item.status,
        matchType: "none",
        quote: null,
        span: null,
      });
    }
  }

  const categoryReadiness = computeCategoryReadiness(
    finalAuditItems,
    resolvedProjectType
  );
  const exclusions = generateScopeExclusions(
    finalAuditItems,
    syncedBrief,
    resolvedProjectType
  );

  return {
    mode: analysis.mode === "llm" ? "llm" : "offline_fallback",
    verification: {
      totalClaims,
      verifiedQuotes,
      blockedClaims,
    },
    maskedText:
      typeof analysis.maskedText === "string" ? analysis.maskedText : rawText,
    auditItems: finalAuditItems,
    brief: syncedBrief,
    deliverables: syncedDeliverables,
    questions: verifiedQuestions,
    verificationTrace,
    categoryReadiness,
    exclusions,
  };
}
