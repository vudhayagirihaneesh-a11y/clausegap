import { expect, it } from "vitest";
import cases from "./cases.json";
import { findVagueTermRisks } from "@/lib/lexicon";
import { analyzeOffline } from "@/lib/offlineFallback";
import { reingestFollowUpReply } from "@/lib/reingest";
import {
  type QuoteSpan,
  type BriefData,
  type BriefDiffItem,
  type ConflictRiskNote,
} from "@/types/clausegap";

interface EvalCase {
  id: string;
  title: string;
  projectType: string;
  maskPii: boolean;
  rawText: string;
  expectedConfirmedFields: string[];
  expectedMissingSlots: string[];
  expectedVagueTerms: string[];
  expectedContradictions: string[];
  followUpReply?: string;
}

interface CaseMetrics {
  id: string;
  title: string;
  passed: boolean;
  fieldPrecision: number;
  fieldRecall: number;
  missingSlotRecall: number;
  vagueTermRecall: number;
  contradictionRecall: number;
  quoteFailures: number;
}

function ratio(hitCount: number, expectedCount: number): number {
  return expectedCount === 0 ? 1 : hitCount / expectedCount;
}

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function quoteMatchesSpan(
  text: string,
  quote: string | null | undefined,
  span: QuoteSpan | null | undefined
): boolean {
  if (!quote || !span) {
    return false;
  }
  return text.slice(span.start, span.end) === quote;
}

function confirmedBriefFields(brief: BriefData): Set<string> {
  return new Set(
    (Object.keys(brief) as Array<keyof BriefData>)
      .filter(
        (key) =>
          key !== "projectType" &&
          brief[key].status === "confirmed"
      )
  );
}

function missingAuditSlots(
  auditItems: ReturnType<typeof analyzeOffline>["auditItems"]
): Set<string> {
  return new Set(
    auditItems
      .filter((item) => item.status === "missing")
      .map((item) => item.id)
  );
}

function detectedVagueTerms(
  rawText: string,
  risks: ConflictRiskNote[],
  auditItems: ReturnType<typeof analyzeOffline>["auditItems"]
): Set<string> {
  const detected = new Set(
    findVagueTermRisks(rawText).map((risk) => normalize(risk.term))
  );

  for (const risk of risks) {
    detected.add(normalize(risk.term));
  }

  for (const item of auditItems) {
    if (item.status !== "unclear") {
      continue;
    }
    if (item.quote) {
      detected.add(normalize(item.quote));
    }
    for (const risk of item.conflictRisks ?? []) {
      detected.add(normalize(risk.term));
    }
  }

  return detected;
}

function countQuoteFailures(
  text: string,
  auditItems: ReturnType<typeof analyzeOffline>["auditItems"],
  deliverables: ReturnType<typeof analyzeOffline>["deliverables"],
  diffs: BriefDiffItem[]
): number {
  let failures = 0;

  for (const item of auditItems) {
    if (item.status !== "confirmed" && item.status !== "unclear") {
      continue;
    }
    if (!quoteMatchesSpan(text, item.quote, item.quoteSpan)) {
      failures += 1;
    }
  }

  for (const deliverable of deliverables) {
    if (!quoteMatchesSpan(text, deliverable.quote, deliverable.quoteSpan)) {
      failures += 1;
    }
  }

  for (const diff of diffs) {
    if (!quoteMatchesSpan(text, diff.quote, diff.span)) {
      failures += 1;
    }
  }

  return failures;
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

it("evaluates all 20 ClauseGap benchmark cases", async () => {
  const evalCases = cases as EvalCase[];
  const caseMetrics: CaseMetrics[] = [];
  let quoteClaims = 0;
  let quoteFailures = 0;
  let fieldPrecisionHits = 0;
  let fieldPrecisionTotal = 0;
  let fieldRecallHits = 0;
  let fieldRecallTotal = 0;
  let missingRecallHits = 0;
  let missingRecallTotal = 0;
  let vagueRecallHits = 0;
  let vagueRecallTotal = 0;
  let contradictionRecallHits = 0;
  let contradictionRecallTotal = 0;

  for (const evalCase of evalCases) {
    const analysis = analyzeOffline(
      evalCase.rawText,
      evalCase.projectType,
      evalCase.maskPii
    );
    const directRisks = findVagueTermRisks(evalCase.rawText);
    const detectedTerms = detectedVagueTerms(
      evalCase.rawText,
      directRisks,
      analysis.auditItems
    );

    let followUpDiffs: BriefDiffItem[] = [];
    let followUpText = "";
    let contradictionFields = new Set<string>();
    if (evalCase.followUpReply) {
      const reingest = await reingestFollowUpReply({
        previousRawText: evalCase.rawText,
        previousBrief: analysis.brief,
        followUpReply: evalCase.followUpReply,
        projectType: evalCase.projectType,
        maskPii: evalCase.maskPii,
      });
      followUpDiffs = reingest.diffs;
      followUpText = reingest.maskedReply;
      contradictionFields = new Set(
        reingest.contradictions.map((item) => item.field)
      );
    }

    const analysisQuoteClaims =
      analysis.auditItems.filter(
        (item) => item.status === "confirmed" || item.status === "unclear"
      ).length + analysis.deliverables.length;
    const followUpQuoteClaims = followUpDiffs.length;
    quoteClaims += analysisQuoteClaims + followUpQuoteClaims;

    const analysisFailures = countQuoteFailures(
      analysis.maskedText,
      analysis.auditItems,
      analysis.deliverables,
      []
    );
    const followUpFailures = countQuoteFailures(
      followUpText,
      [],
      [],
      followUpDiffs
    );
    const caseQuoteFailures = analysisFailures + followUpFailures;
    quoteFailures += caseQuoteFailures;

    const expectedFields = new Set(evalCase.expectedConfirmedFields);
    const actualFields = confirmedBriefFields(analysis.brief);
    const fieldHits = [...expectedFields].filter((field) =>
      actualFields.has(field)
    ).length;
    const fieldPrecision =
      actualFields.size === 0 ? 1 : fieldHits / actualFields.size;
    const fieldRecall = ratio(fieldHits, expectedFields.size);

    const actualMissingSlots = missingAuditSlots(analysis.auditItems);
    const missingHits = evalCase.expectedMissingSlots.filter((slot) =>
      [...actualMissingSlots].some((id) => id.includes(slot))
    ).length;
    const missingSlotRecall = ratio(
      missingHits,
      evalCase.expectedMissingSlots.length
    );

    const vagueHits = evalCase.expectedVagueTerms.filter((term) =>
      detectedTerms.has(normalize(term))
    ).length;
    const vagueTermRecall = ratio(
      vagueHits,
      evalCase.expectedVagueTerms.length
    );

    const contradictionHits = evalCase.expectedContradictions.filter((field) =>
      contradictionFields.has(field)
    ).length;
    const contradictionRecall = ratio(
      contradictionHits,
      evalCase.expectedContradictions.length
    );

    fieldPrecisionHits += fieldHits;
    fieldPrecisionTotal += actualFields.size;
    fieldRecallHits += fieldHits;
    fieldRecallTotal += expectedFields.size;
    missingRecallHits += missingHits;
    missingRecallTotal += evalCase.expectedMissingSlots.length;
    vagueRecallHits += vagueHits;
    vagueRecallTotal += evalCase.expectedVagueTerms.length;
    contradictionRecallHits += contradictionHits;
    contradictionRecallTotal += evalCase.expectedContradictions.length;

    const passed =
      caseQuoteFailures === 0 &&
      fieldPrecision >= 0.8 &&
      fieldRecall >= 0.8 &&
      missingSlotRecall >= 0.8 &&
      vagueTermRecall >= 0.8 &&
      contradictionRecall >= 0.8;

    caseMetrics.push({
      id: evalCase.id,
      title: evalCase.title,
      passed,
      fieldPrecision,
      fieldRecall,
      missingSlotRecall,
      vagueTermRecall,
      contradictionRecall,
      quoteFailures: caseQuoteFailures,
    });
  }

  const passedCases = caseMetrics.filter((item) => item.passed).length;
  const quoteVerbatimRate = ratio(quoteClaims - quoteFailures, quoteClaims);
  const hallucinationRate =
    quoteClaims === 0 ? 0 : quoteFailures / quoteClaims;
  const fieldPrecision = ratio(fieldPrecisionHits, fieldPrecisionTotal);
  const fieldRecall = ratio(fieldRecallHits, fieldRecallTotal);
  const missingSlotRecall = ratio(missingRecallHits, missingRecallTotal);
  const vagueTermRecall = ratio(vagueRecallHits, vagueRecallTotal);
  const contradictionRecall = ratio(
    contradictionRecallHits,
    contradictionRecallTotal
  );

  console.log("\nClauseGap Evaluation Summary");
  console.log("| Metric | Result |");
  console.log("|---|---|");
  console.log(`| Total Cases | ${evalCases.length}/${evalCases.length} |`);
  console.log(`| Passed Cases | ${passedCases}/${evalCases.length} |`);
  console.log(`| Field Precision | ${formatPercent(fieldPrecision)} |`);
  console.log(`| Field Recall | ${formatPercent(fieldRecall)} |`);
  console.log(
    `| Quote Verbatim Rate | ${formatPercent(quoteVerbatimRate)} |`
  );
  console.log(`| Hallucination Rate | ${formatPercent(hallucinationRate)} |`);
  console.log(
    `| Missing-Slot Recall | ${formatPercent(missingSlotRecall)} |`
  );
  console.log(
    `| Vague-Term Detection Rate | ${formatPercent(vagueTermRecall)} |`
  );
  console.log(
    `| Contradiction Detection Rate | ${formatPercent(contradictionRecall)} |`
  );

  const failedCases = caseMetrics.filter((item) => !item.passed);
  if (failedCases.length > 0) {
    console.log("\nFailed case details:");
    for (const item of failedCases) {
      console.log(
        `${item.id} ${item.title}: field P/R=${formatPercent(item.fieldPrecision)}/${formatPercent(item.fieldRecall)}, missing=${formatPercent(item.missingSlotRecall)}, vague=${formatPercent(item.vagueTermRecall)}, contradiction=${formatPercent(item.contradictionRecall)}, quote failures=${item.quoteFailures}`
      );
    }
  }

  expect(evalCases).toHaveLength(20);
  expect(quoteFailures).toBe(0);
  expect(passedCases).toBeGreaterThanOrEqual(18);
});
