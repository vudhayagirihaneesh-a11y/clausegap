"use client";

import { useEffect, useState, type ReactNode } from "react";
import type {
  AnalysisResponse,
  AuditItem,
  AuditStatus,
  QuoteSpan,
} from "@/types/clausegap";

export type WorkspaceTab = "audit" | "brief" | "questions";

export interface AuditResultsPaneProps {
  analysis: AnalysisResponse | null;
  isAnalyzing: boolean;
  isStale?: boolean;
  errorMessage: string | null;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onRefreshAudit?: () => void;
  onSaveToHistory?: () => void;
  isSavedInHistory?: boolean;
  highlightedSpan?: QuoteSpan | null;
  onSelectQuoteSpan?: (span: QuoteSpan) => void;
  briefTabContent?: ReactNode;
  questionsTabContent?: ReactNode;
}

interface ReadinessInfo {
  score: number;
  label: "Ready to Quote" | "Clarify First" | "Hold Quote";
  confirmed: number;
  unclear: number;
  missing: number;
  strokeClass: string;
  badgeClass: string;
}

export function computeScopeReadiness(auditItems: AuditItem[]): ReadinessInfo {
  let confirmed = 0;
  let unclear = 0;
  let missing = 0;

  for (const item of auditItems) {
    if (item.status === "confirmed") confirmed += 1;
    else if (item.status === "unclear") unclear += 1;
    else missing += 1;
  }

  const total = confirmed + unclear + missing;
  const score = total === 0 ? 0 : Math.round((confirmed / total) * 100);

  if (score >= 75) {
    return {
      score,
      label: "Ready to Quote",
      confirmed,
      unclear,
      missing,
      strokeClass: "stroke-emerald-600 dark:stroke-emerald-400",
      badgeClass:
        "border-emerald-600/40 bg-emerald-50 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-950/50 dark:text-emerald-300",
    };
  }

  if (score >= 45) {
    return {
      score,
      label: "Clarify First",
      confirmed,
      unclear,
      missing,
      strokeClass: "stroke-amber-600 dark:stroke-amber-400",
      badgeClass:
        "border-amber-600/40 bg-amber-50 text-amber-800 dark:border-amber-400/40 dark:bg-amber-950/50 dark:text-amber-300",
    };
  }

  return {
    score,
    label: "Hold Quote",
    confirmed,
    unclear,
    missing,
    strokeClass: "stroke-[#DC2626] dark:stroke-[#F87171]",
    badgeClass:
      "border-[#DC2626] bg-red-50 text-[#DC2626] dark:border-[#F87171] dark:bg-red-950/40 dark:text-[#FCA5A5]",
  };
}

function StatusBadge({ status }: { status: AuditStatus }) {
  if (status === "confirmed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-sm border border-emerald-700/30 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-950/50 dark:text-emerald-300">
        <svg
          className="h-3 w-3"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
        Confirmed
      </span>
    );
  }

  if (status === "unclear") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-sm border border-amber-700/40 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/50 dark:text-amber-300">
        <svg
          className="h-3 w-3"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
        </svg>
        Unclear
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#DC2626]/50 bg-red-50 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#DC2626] dark:border-[#F87171]/50 dark:bg-red-950/40 dark:text-[#FCA5A5]">
      <svg
        className="h-3 w-3"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M9 12h6" />
      </svg>
      Missing
    </span>
  );
}

function ScopeReadinessRing({ readiness }: { readiness: ReadinessInfo }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const targetScore = Math.max(0, Math.min(100, readiness.score));

  const [ringScore, setRingScore] = useState(0);
  const [displayScore, setDisplayScore] = useState(0);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let frameId = 0;
    let started = false;
    const startTime = performance.now();
    const durationMs = prefersReducedMotion || targetScore === 0 ? 0 : 700;

    const tick = (now: number) => {
      if (!started) {
        started = true;
        setRingScore(targetScore);
      }

      if (durationMs === 0) {
        setDisplayScore(targetScore);
        return;
      }

      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(eased * targetScore));

      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [targetScore]);

  const dashOffset = circumference - (ringScore / 100) * circumference;

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3">
      <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
        <svg className="h-20 w-20 -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            strokeWidth="7"
            className="stroke-[var(--cg-border)]"
          />
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            strokeWidth="7"
            strokeLinecap="butt"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className={`${readiness.strokeClass} transition-[stroke-dashoffset] duration-700 ease-out`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-base font-bold leading-none tabular-nums text-[var(--cg-ink-strong)]">
            {displayScore}
          </span>
          <span className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--cg-muted)]">
            / 100
          </span>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
            Scope Readiness
          </span>
          <span
            className={`rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider ${readiness.badgeClass}`}
          >
            {displayScore} / 100 — {readiness.label}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--cg-muted)]">
          <span>
            <strong className="text-[var(--cg-ink-strong)]">{readiness.confirmed}</strong>{" "}
            Confirmed
          </span>
          <span>·</span>
          <span>
            <strong className="text-[var(--cg-ink-strong)]">{readiness.unclear}</strong>{" "}
            Unclear
          </span>
          <span>·</span>
          <span>
            <strong className="text-[var(--cg-ink-strong)]">{readiness.missing}</strong>{" "}
            Missing
          </span>
        </div>
      </div>
    </div>
  );
}

export function AuditResultsPane({
  analysis,
  isAnalyzing,
  isStale = false,
  errorMessage,
  activeTab,
  onTabChange,
  onRefreshAudit,
  onSaveToHistory,
  isSavedInHistory = false,
  highlightedSpan = null,
  onSelectQuoteSpan,
  briefTabContent,
  questionsTabContent,
}: AuditResultsPaneProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | AuditStatus>("all");
  const [showTrace, setShowTrace] = useState(false);

  if (isAnalyzing) {
    return (
      <section
        aria-label="Audit analysis loading"
        className="min-w-0 overflow-hidden rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cg-border)] bg-[var(--cg-subtle)]/60 px-4 py-3 sm:px-5">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
            02 // Audit Results
          </span>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--cg-muted)] animate-pulse-scan">
            Verifying verbatim quotes...
          </span>
        </div>
        <div className="space-y-3 p-4 sm:p-5">
          <div className="h-24 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] animate-pulse-scan" />
          <div className="h-10 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] animate-pulse-scan" />
          <div className="grid grid-cols-1 gap-3">
            <div className="h-28 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] animate-pulse-scan" />
            <div className="h-28 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] animate-pulse-scan" />
            <div className="h-24 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] animate-pulse-scan" />
          </div>
        </div>
      </section>
    );
  }

  if (errorMessage) {
    return (
      <section
        aria-label="Audit error"
        className="min-w-0 overflow-hidden rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)]"
      >
        <div className="border-b border-[var(--cg-border)] bg-[var(--cg-subtle)]/60 px-4 py-3 sm:px-5">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
            02 // Audit Results
          </h2>
        </div>
        <div className="p-4 sm:p-5">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#DC2626] dark:text-[#F87171]">
            Audit Request Failed
          </p>
          <p className="mt-2 break-words text-sm text-[var(--cg-ink-strong)]">{errorMessage}</p>
        </div>
      </section>
    );
  }

  if (!analysis) {
    return (
      <section
        aria-label="Audit output workspace"
        className="min-w-0 overflow-hidden rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)]"
      >
        <div className="border-b border-[var(--cg-border)] bg-[var(--cg-subtle)]/60 px-4 py-3 sm:px-5">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
            02 // Audit Results
          </h2>
        </div>
        <div className="flex min-h-[390px] flex-col items-start justify-center p-5 sm:p-6">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
            Drafting Sheet
          </p>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--cg-muted)]">
            Paste a client request and click Audit Request to inspect Confirmed,
            Unclear, and Missing details.
          </p>
        </div>
      </section>
    );
  }

  const readiness = computeScopeReadiness(analysis.auditItems);
  const verificationTrace = analysis.verificationTrace ?? [];
  const auditKey = `${analysis.mode}-${analysis.verification.totalClaims}-${analysis.verification.verifiedQuotes}-${analysis.maskedText.length}-${analysis.auditItems.map((item) => item.id).join(",")}`;
  const filteredItems =
    statusFilter === "all"
      ? analysis.auditItems
      : analysis.auditItems.filter((item) => item.status === statusFilter);

  const tabs: Array<{ id: WorkspaceTab; label: string; count?: number }> = [
    { id: "audit", label: "Audit & Gaps", count: analysis.auditItems.length },
    {
      id: "brief",
      label: "Editable Brief & Checklist",
      count: analysis.deliverables.length,
    },
    { id: "questions", label: "Client Questions", count: analysis.questions.length },
  ];

  return (
    <section
      aria-label="Audit results"
      className="flex min-w-0 flex-col overflow-hidden rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)]"
    >
      {isStale && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-600/40 bg-amber-50 px-5 py-2.5 text-xs text-amber-950 dark:border-amber-400/40 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <span className="font-medium">
            Input updated — click Audit Request to run a fresh audit.
          </span>
          {onRefreshAudit && (
            <button
              type="button"
              onClick={onRefreshAudit}
              className="rounded-sm border border-amber-800/40 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-950 transition-colors hover:border-amber-950 dark:border-amber-300/40 dark:bg-[#161B22] dark:text-amber-200"
            >
              Audit Now
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cg-border)] bg-[var(--cg-subtle)]/60 px-4 py-3 sm:px-5">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
          02 // Audit Results
        </h2>
        <span className="max-w-full break-words font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--cg-muted)]">
          Drafting Sheet
        </span>
      </div>

      {/* Top Scope Readiness Header */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--cg-border)] p-4 sm:px-5 sm:py-3.5">
        <ScopeReadinessRing key={auditKey} readiness={readiness} />

        {onSaveToHistory && (
          <button
            type="button"
            onClick={onSaveToHistory}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-sm border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300 ${
              isSavedInHistory
                ? "border-emerald-700/40 bg-emerald-50 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-950/50 dark:text-emerald-300"
                : "border-[var(--cg-border)] bg-[var(--cg-subtle)] text-[var(--cg-ink-strong)] hover:border-[#162A45] dark:hover:border-slate-400"
            }`}
          >
            {isSavedInHistory ? "Saved to History" : "Save Audit to History"}
          </button>
        )}
      </div>

      {/* Layer 3 Verification Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cg-border)] bg-[var(--cg-subtle)] px-4 py-2 sm:px-5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--cg-ink-strong)]">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          <span>
            <strong>
              {analysis.verification.verifiedQuotes}/
              {analysis.verification.totalClaims}
            </strong>{" "}
            quotes verified verbatim
          </span>
          <span className="text-[var(--cg-muted)]">·</span>
          <span>
            <strong>{analysis.verification.blockedClaims}</strong> ungrounded
            claims blocked
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTrace((current) => !current)}
            aria-expanded={showTrace}
            className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:hover:border-slate-400 dark:focus-visible:ring-slate-300"
          >
            Trace ({verificationTrace.length})
          </button>
          {analysis.mode === "offline_fallback" ? (
            <span className="rounded-sm border border-amber-600/40 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/50 dark:text-amber-300">
              offline_fallback · Deterministic Engine
            </span>
          ) : (
            <span className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--cg-muted)]">
              LLM + Layer 3 Verified
            </span>
          )}
        </div>
      </div>

      {showTrace && (
        <div className="min-w-0 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 py-3 sm:px-5">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
            Live Verification Trace
          </h3>
          {verificationTrace.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--cg-muted)]">
              No verification trace is available for this audit.
            </p>
          ) : (
            <ul className="mt-2 space-y-1">
              {verificationTrace.map((trace, index) => {
                const span = trace.span;
                const matchTypeClass =
                  trace.matchType === "exact"
                    ? "border-emerald-700/30 bg-emerald-50 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : trace.matchType === "normalized"
                      ? "border-blue-700/30 bg-blue-50 text-blue-800 dark:border-blue-400/40 dark:bg-blue-950/50 dark:text-blue-300"
                      : trace.matchType === "rejected"
                        ? "border-amber-700/35 bg-amber-50 text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/50 dark:text-amber-300"
                        : "border-[var(--cg-border)] bg-[var(--cg-subtle)] text-[var(--cg-muted)]";

                return (
                  <li
                    key={`${trace.claimId}-${index}`}
                    className="flex min-w-0 flex-wrap items-center gap-2 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-2.5 py-1.5 font-mono text-xs"
                  >
                    <span className="min-w-0 flex-1 break-words text-[var(--cg-ink-strong)]">
                      {trace.label}
                    </span>
                    <span
                      className={`rounded-sm border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${matchTypeClass}`}
                    >
                      {trace.matchType}
                    </span>
                    {span && onSelectQuoteSpan ? (
                      <button
                        type="button"
                        onClick={() => onSelectQuoteSpan(span)}
                        aria-label={`Locate source span ${span.start} to ${span.end}`}
                        className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:hover:border-slate-400 dark:focus-visible:ring-slate-300"
                      >
                        [{span.start}..{span.end}]
                      </button>
                    ) : span ? (
                      <span className="text-[10px] text-[var(--cg-muted)]">
                        [{span.start}..{span.end}]
                      </span>
                    ) : (
                      <span className="text-[10px] text-[var(--cg-muted)]">
                        [none]
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Sticky Tabs + Audit Filter Strip */}
      <div className="bg-[var(--cg-surface)] lg:sticky lg:top-20 lg:z-20">
        <div
          role="tablist"
          aria-label="Audit workspace tabs"
          className="flex flex-wrap border-b border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 sm:px-5"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onTabChange(tab.id)}
                className={`-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300 sm:text-sm ${
                  selected
                    ? "border-[#162A45] text-[var(--cg-ink-strong)] dark:border-slate-100"
                    : "border-transparent text-[var(--cg-muted)] hover:text-[var(--cg-ink-strong)]"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--cg-muted)]">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === "audit" && (
          <div           className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 py-2 sm:px-5">
            <div className="flex flex-wrap gap-1.5">
              {(["all", "confirmed", "unclear", "missing"] as const).map(
                (filter) => {
                  const active = statusFilter === filter;
                  const count =
                    filter === "all"
                      ? analysis.auditItems.length
                      : analysis.auditItems.filter(
                          (item) => item.status === filter
                        ).length;
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setStatusFilter(filter)}
                      className={`rounded-sm border px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300 ${
                        active
                          ? "border-[#162A45] bg-[#162A45] text-white dark:border-slate-200 dark:bg-slate-200 dark:text-[#0E1117]"
                          : "border-[var(--cg-border)] bg-[var(--cg-subtle)] text-[var(--cg-muted)] hover:text-[var(--cg-ink-strong)]"
                      }`}
                    >
                      {filter} ({count})
                    </button>
                  );
                }
              )}
            </div>
          </div>
        )}
      </div>

      {/* Tab Body */}
      <div className="min-w-0 p-3 sm:p-4">
        {activeTab === "audit" && (
          <div key="tab-audit" className="animate-tab-fade">
            {filteredItems.length === 0 ? (
              <div className="rounded-sm border border-dashed border-[var(--cg-border)] bg-[var(--cg-subtle)] p-6 text-center text-sm text-[var(--cg-muted)]">
                No audit items match the selected filter.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredItems.map((item, idx) => {
                  const quoteSpan = item.quoteSpan;
                  const matchesHighlightedSpan =
                    highlightedSpan !== null &&
                    quoteSpan?.start === highlightedSpan.start &&
                    quoteSpan.end === highlightedSpan.end;

                  return (
                    <article
                      key={`${auditKey}-${statusFilter}-${item.id}`}
                      style={{ animationDelay: `${Math.min(idx, 12) * 60}ms` }}
                      className={`animate-fade-up min-w-0 rounded-sm border border-t border-[var(--cg-border)]/70 border-l-[3px] bg-[var(--cg-surface)] px-3 py-2.5 ${
                        item.status === "confirmed"
                          ? "border-l-emerald-600 dark:border-l-emerald-400"
                          : item.status === "unclear"
                            ? "border-l-amber-500 dark:border-l-amber-400"
                            : "border-l-[#DC2626] dark:border-l-[#F87171]"
                      } ${matchesHighlightedSpan ? "ring-2 ring-amber-400" : ""}`}
                    >
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--cg-muted)]">
                          {item.category}
                        </span>
                        <h3 className="break-words text-sm font-semibold leading-snug text-[var(--cg-ink-strong)]">
                          {item.label}
                        </h3>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>

                    <p className="mt-2 min-w-0 break-words border-t border-[var(--cg-border)]/70 pt-2 text-[13px] leading-snug text-[var(--cg-ink)]">
                      {item.summary}
                    </p>

                    {item.quote && quoteSpan && onSelectQuoteSpan ? (
                      <button
                        type="button"
                        onClick={() => onSelectQuoteSpan(quoteSpan)}
                        aria-label={`Locate source quote: ${item.quote}`}
                        className="mt-2 block w-full rounded-sm bg-[var(--cg-subtle)]/60 px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--cg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300"
                      >
                        <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
                          <span>verbatim_quote</span>
                          <span className="whitespace-nowrap text-[#162A45] dark:text-slate-200">
                            Click to locate ↗
                          </span>
                        </span>
                        <span className="mt-0.5 block break-words font-mono text-xs leading-snug text-[var(--cg-ink-strong)]">
                          <span className="highlight-marker">
                            &ldquo;{item.quote}&rdquo;
                          </span>
                        </span>
                      </button>
                    ) : item.quote ? (
                      <div className="mt-2 rounded-sm bg-[var(--cg-subtle)]/60 px-2.5 py-1.5">
                        <span className="block font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
                          verbatim_quote
                        </span>
                        <blockquote className="mt-0.5 break-words font-mono text-xs leading-snug text-[var(--cg-ink-strong)]">
                          <span className="highlight-marker">
                            &ldquo;{item.quote}&rdquo;
                          </span>
                        </blockquote>
                      </div>
                    ) : null}

                    {item.rationale && (
                      <p className="mt-2 min-w-0 break-words border-t border-[var(--cg-border)]/70 pt-2 text-[11px] leading-snug text-[var(--cg-muted)]">
                        {item.rationale}
                      </p>
                    )}
                    {item.conflictRisks && item.conflictRisks.length > 0 && (
                      <div className="mt-2 space-y-1 border-t border-[var(--cg-border)]/70 pt-2">
                        {item.conflictRisks.map((risk, riskIndex) => (
                          <div
                            key={`${risk.term}-${riskIndex}`}
                            className={`flex flex-wrap items-center gap-x-2 gap-y-1 border-l-[2px] px-2 py-1 ${
                              risk.riskLevel === "high"
                                ? "border-l-[#DC2626] bg-red-50/70 dark:border-l-[#F87171] dark:bg-red-950/20"
                                : "border-l-amber-500 bg-amber-50/70 dark:border-l-amber-400 dark:bg-amber-950/20"
                            }`}
                          >
                            <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
                              Vague-Term Conflict Risk
                            </span>
                            <span className="min-w-0 break-words text-xs font-semibold text-[var(--cg-ink-strong)]">
                              {risk.term}
                            </span>
                            <span
                              className={`rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${
                                risk.riskLevel === "high"
                                  ? "border-red-700/35 bg-red-50 text-red-800 dark:border-red-400/40 dark:bg-red-950/50 dark:text-red-300"
                                  : "border-amber-700/35 bg-amber-100 text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/50 dark:text-amber-300"
                              }`}
                            >
                              {risk.riskLevel}
                            </span>
                            <p className="min-w-0 flex-1 text-[11px] leading-snug text-[var(--cg-ink)]">
                              {risk.note}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "brief" && (
          <div key="tab-brief" className="animate-tab-fade">
            {briefTabContent ?? (
              <div className="rounded-sm border border-dashed border-[var(--cg-border)] bg-[var(--cg-subtle)] p-6 text-sm text-[var(--cg-muted)]">
                Editable Brief &amp; Confirmed Deliverables Checklist will render here.
              </div>
            )}
          </div>
        )}

        {activeTab === "questions" && (
          <div key="tab-questions" className="animate-tab-fade">
            {questionsTabContent ?? (
              <div className="rounded-sm border border-dashed border-[var(--cg-border)] bg-[var(--cg-subtle)] p-6 text-sm text-[var(--cg-muted)]">
                Prioritized Client Questions &amp; Reply Copiers will render here.
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
