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

/**
 * Checks whether `candidateQuote` exists in `rawText` (normalizing whitespace,
 * smart/curly quotes, and letter casing). Returns the exact verbatim slice from
 * `rawText` when matched, or `null` if invalid/fabricated.
 */
export function findVerbatimQuote(
  rawText: string,
  candidateQuote: string | null | undefined
): string | null {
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

  const exactSlice = rawText.slice(rawStart, rawEnd).trim();
  return exactSlice.length > 0 ? exactSlice : null;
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

/**
 * Layer 3 Programmatic Quote Substring Verifier.
 *
 * Ensures every Confirmed and Unclear item carries a non-empty verbatim quote
 * present in `rawText`, strips fabricated/unconfirmed deliverables, locks all
 * unsettled `brief` fields to `"To be confirmed"`, and computes accurate
 * verification counts.
 */
export function verifyAnalysis(
  rawText: string,
  analysis: AnalysisResponse
): AnalysisResponse {
  let totalClaims = 0;
  let verifiedQuotes = 0;
  let blockedClaims = 0;

  const seenClaimNormQuotes = new Set<string>();
  const verifiedConfirmedNormQuotes: string[] = [];
  const verifiedAuditItems: AuditItem[] = [];
  const missingLabelsSeen = new Set<string>();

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

      const matchedQuote = findVerbatimQuote(rawText, candidateQuote);
      if (matchedQuote) {
        verifiedQuotes += 1;
        seenClaimNormQuotes.add(normalizeForQuoteMatch(matchedQuote));

        if (status === "confirmed") {
          verifiedConfirmedNormQuotes.push(normalizeForQuoteMatch(matchedQuote));
        }

        const summary =
          typeof rawItem.summary === "string" && rawItem.summary.trim().length > 0
            ? rawItem.summary.trim()
            : matchedQuote;

        verifiedAuditItems.push({
          id,
          category,
          label,
          status,
          summary,
          quote: matchedQuote,
          ...(typeof rawItem.rationale === "string" && rawItem.rationale.trim()
            ? { rationale: rawItem.rationale.trim() }
            : {}),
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
            rationale:
              "Unverified claim downgraded: no matching verbatim quote found in source text.",
          });
        }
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
        ...(typeof rawItem.rationale === "string" && rawItem.rationale.trim()
          ? { rationale: rawItem.rationale.trim() }
          : {}),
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
    const matchedQuote = findVerbatimQuote(rawText, candidateQuote);
    const normCandidate = candidateQuote
      ? normalizeForQuoteMatch(candidateQuote)
      : "";

    const backedByConfirmed =
      matchedQuote !== null &&
      isQuoteBackedByConfirmed(matchedQuote, verifiedConfirmedNormQuotes);

    if (!matchedQuote || !backedByConfirmed) {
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

  return {
    mode: analysis.mode === "llm" ? "llm" : "offline_fallback",
    verification: {
      totalClaims,
      verifiedQuotes,
      blockedClaims,
    },
    maskedText:
      typeof analysis.maskedText === "string" ? analysis.maskedText : rawText,
    auditItems: verifiedAuditItems,
    brief: verifiedBrief,
    deliverables: verifiedDeliverables,
    questions: verifiedQuestions,
  };
}
