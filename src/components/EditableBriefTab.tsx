"use client";

import { useState } from "react";
import {
  CONTRADICTORY_FOLLOWUP_REPLY,
} from "@/data/samples";
import {
  BRIEF_FIELD_META,
  buildPrintableBriefHtml,
  computeSha256Fingerprint,
  formatChecklistMarkdown,
  formatMarkdownBrief,
  formatMarkdownBriefWithProof,
  isFieldUnsettled,
} from "@/lib/exportBrief";
import { PROJECT_TYPES, type ProjectType } from "@/lib/rubrics";
import {
  TO_BE_CONFIRMED,
  type BriefData,
  type BriefDiffItem,
  type CategoryReadiness,
  type ContradictionFlag,
  type Deliverable,
  type ScopeExclusionItem,
} from "@/types/clausegap";

export interface EditableBriefTabProps {
  brief: BriefData;
  sourceText: string;
  selectedProjectType?: ProjectType;
  deliverables: Deliverable[];
  categoryReadiness?: CategoryReadiness[];
  exclusions?: ScopeExclusionItem[];
  followUpReply: string;
  replyDiffs: BriefDiffItem[];
  replyContradictions: ContradictionFlag[];
  isReingesting: boolean;
  reingestError: string | null;
  onBriefChange: (nextBrief: BriefData) => void;
  onDeliverablesChange: (nextDeliverables: Deliverable[]) => void;
  onFollowUpReplyChange: (reply: string) => void;
  onReingestReply: (reply: string) => void;
  onDiffDecision: (diffId: string, decision: "accepted" | "rejected") => void;
  onCopySuccess: (label: string) => void;
}

function resolveProjectTypeValue(
  briefProjectType: string | undefined,
  fallbackTrack: ProjectType
): string {
  const candidate = (briefProjectType ?? "").trim();
  if (!candidate || candidate.toLowerCase() === "undefined" || candidate.toLowerCase() === "null") {
    return fallbackTrack;
  }
  const canonical = PROJECT_TYPES.find(
    (type) => type.toLowerCase() === candidate.toLowerCase()
  );
  return canonical ?? candidate;
}

function briefFileSlug(brief: BriefData): string {
  const title = isFieldUnsettled(brief.projectTitle)
    ? "project"
    : brief.projectTitle.value;
  return title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
}

export function EditableBriefTab({
  brief,
  sourceText,
  selectedProjectType = "Auto-detect",
  deliverables,
  categoryReadiness,
  exclusions,
  followUpReply,
  replyDiffs,
  replyContradictions,
  isReingesting,
  reingestError,
  onBriefChange,
  onDeliverablesChange,
  onFollowUpReplyChange,
  onReingestReply,
  onDiffDecision,
  onCopySuccess,
}: EditableBriefTabProps) {
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [fingerprint, setFingerprint] = useState<{
    sourceText: string;
    value: string;
  } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const resolvedProjectType = resolveProjectTypeValue(
    brief.projectType,
    selectedProjectType
  );
  const projectTypeOptions = PROJECT_TYPES.includes(
    resolvedProjectType as ProjectType
  )
    ? PROJECT_TYPES
    : [resolvedProjectType, ...PROJECT_TYPES];

  const handleFieldValueChange = (
    key: Exclude<keyof BriefData, "projectType">,
    nextValue: string
  ) => {
    const existing = brief[key];
    const trimmed = nextValue.trim();
    const isUnsettled =
      trimmed.length === 0 ||
      trimmed.toLowerCase() === TO_BE_CONFIRMED.toLowerCase();

    onBriefChange({
      ...brief,
      [key]: {
        ...existing,
        value: nextValue,
        status: isUnsettled ? "to_be_confirmed" : "confirmed",
      },
    });
  };

  const handleToggleDeliverable = (id: string) => {
    onDeliverablesChange(
      deliverables.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  const handleEditDeliverable = (
    id: string,
    patch: Partial<Pick<Deliverable, "title" | "description">>
  ) => {
    onDeliverablesChange(
      deliverables.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      )
    );
  };

  const handleRemoveDeliverable = (id: string) => {
    onDeliverablesChange(deliverables.filter((item) => item.id !== id));
  };

  const handleAddDeliverable = () => {
    const title = newTitle.trim();
    if (!title) return;

    const newItem: Deliverable = {
      id: `deliv-manual-${Date.now()}`,
      title,
      description: newDescription.trim(),
      quote: "Added manually in workspace",
      checked: false,
    };

    onDeliverablesChange([...deliverables, newItem]);
    setNewTitle("");
    setNewDescription("");
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onCopySuccess(label);
    } catch {
      // Clipboard API unavailable.
    }
  };

  const handleDownloadMarkdown = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const sourceFingerprint = await computeSha256Fingerprint(sourceText);
      setFingerprint({ sourceText, value: sourceFingerprint });
      const markdown = formatMarkdownBriefWithProof(
        brief,
        deliverables,
        exclusions,
        sourceFingerprint
      );
      const objectUrl = URL.createObjectURL(
        new Blob([markdown], { type: "text/markdown;charset=utf-8" })
      );
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${briefFileSlug(brief)}-brief.md`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setExportError("Unable to create the Markdown download. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = async () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setExportError("Allow pop-ups to open the print-ready brief.");
      return;
    }

    printWindow.opener = null;
    setIsExporting(true);
    setExportError(null);
    try {
      const sourceFingerprint = await computeSha256Fingerprint(sourceText);
      setFingerprint({ sourceText, value: sourceFingerprint });
      printWindow.document.open();
      printWindow.document.write(
        buildPrintableBriefHtml(
          brief,
          deliverables,
          exclusions,
          sourceFingerprint
        )
      );
      printWindow.document.close();
      printWindow.requestAnimationFrame(() => {
        printWindow.requestAnimationFrame(() => {
          if (!printWindow.closed) {
            printWindow.focus();
            printWindow.print();
          }
        });
      });
    } catch {
      if (!printWindow.closed) {
        printWindow.close();
      }
      setExportError("Unable to prepare the printable brief. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const completedCount = deliverables.filter((item) => item.checked).length;
  const visibleFingerprint =
    fingerprint?.sourceText === sourceText ? fingerprint.value : null;

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)]/60 p-3">
        <div>
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
            Structured Scope Brief
          </h2>
          <p className="mt-0.5 text-xs text-[var(--cg-muted)]">
            Populated strictly from verified facts. Unsettled fields stay marked &ldquo;{TO_BE_CONFIRMED}&rdquo;.
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void handleCopy(
                formatMarkdownBrief(brief, deliverables),
                "Markdown Brief"
              )
            }
            className="min-h-8 h-auto rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-3 py-1 text-center text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:hover:border-slate-400 dark:focus-visible:ring-slate-300"
          >
            Copy Markdown Brief
          </button>
          <button
            type="button"
            onClick={() =>
              void handleCopy(
                formatChecklistMarkdown(deliverables),
                "Checklist"
              )
            }
            className="min-h-8 h-auto rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-3 py-1 text-center text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:hover:border-slate-400 dark:focus-visible:ring-slate-300"
          >
            Copy Checklist
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadMarkdown()}
            disabled={isExporting || isReingesting}
            className="min-h-8 h-auto rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-3 py-1 text-center text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] disabled:cursor-not-allowed disabled:opacity-60 dark:hover:border-slate-400 dark:focus-visible:ring-slate-300"
          >
            Download .md
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={isExporting || isReingesting}
            className="min-h-8 h-auto rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-3 py-1 text-center text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] disabled:cursor-not-allowed disabled:opacity-60 dark:hover:border-slate-400 dark:focus-visible:ring-slate-300"
          >
            Export PDF
          </button>
          {visibleFingerprint && (
            <span
              title={visibleFingerprint}
              className="min-w-0 max-w-full break-all rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2 py-1 font-mono text-[10px] text-[var(--cg-muted)]"
            >
              SHA-256: {visibleFingerprint.slice(0, 12)}...
            </span>
          )}
        </div>
      </div>

      {exportError && (
        <p
          role="alert"
          className="border-l-[3px] border-l-[#DC2626] bg-red-50/70 px-3 py-2 text-xs text-red-900 dark:bg-red-950/30 dark:text-red-200"
        >
          {exportError}
        </p>
      )}

      <section
        aria-label="Follow-Up Client Reply"
        aria-busy={isReingesting}
        className="min-w-0 space-y-3 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3"
      >
        <div>
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
            Follow-Up Client Reply (Multi-Turn Re-Ingestion)
          </h3>
          <p className="mt-0.5 text-xs text-[var(--cg-muted)]">
            Compare a new client reply against this brief and review each proposed change before accepting it.
          </p>
        </div>
        <label htmlFor="follow-up-client-reply" className="sr-only">
          Follow-up client reply
        </label>
        <textarea
          id="follow-up-client-reply"
          rows={3}
          maxLength={8000}
          value={followUpReply}
          onChange={(event) => onFollowUpReplyChange(event.target.value)}
          disabled={isReingesting}
          placeholder="Paste the client's follow-up email or message..."
          className="w-full resize-y rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-2.5 py-2 text-sm text-[var(--cg-ink-strong)] placeholder:text-[var(--cg-muted)] focus:border-[#162A45] focus:outline-none disabled:cursor-wait disabled:opacity-70 dark:focus:border-slate-300"
        />
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onFollowUpReplyChange(CONTRADICTORY_FOLLOWUP_REPLY)
            }
            disabled={isReingesting}
            className="min-h-8 h-auto max-w-full rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-3 py-1 text-left text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] disabled:cursor-not-allowed disabled:opacity-60 dark:hover:border-slate-400 dark:focus-visible:ring-slate-300"
          >
            Load Contradictory Reply
          </button>
          <button
            type="button"
            onClick={() => onReingestReply(followUpReply)}
            disabled={!followUpReply.trim() || isReingesting}
            className="min-h-8 h-auto max-w-full rounded-sm border border-[#162A45] bg-[#162A45] px-3 py-1 text-center text-xs font-medium text-white transition-colors hover:bg-[#1E3A5F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] disabled:cursor-not-allowed disabled:border-[var(--cg-border)] disabled:bg-[var(--cg-subtle)] disabled:text-[var(--cg-muted)] dark:border-slate-200 dark:bg-slate-200 dark:text-[#0E1117] dark:focus-visible:ring-slate-300"
          >
            {isReingesting ? "Re-ingesting..." : "Re-Ingest Reply"}
          </button>
        </div>

        {reingestError && (
          <p
            role="alert"
            className="border-l-[3px] border-l-[#DC2626] bg-red-50/70 px-3 py-2 text-xs text-red-900 dark:bg-red-950/30 dark:text-red-200"
          >
            {reingestError}
          </p>
        )}

        {replyContradictions.length > 0 && (
          <section
            aria-label="Contradiction Warnings"
            className="min-w-0 space-y-2 border-l-[3px] border-l-[#DC2626] bg-red-50/60 p-3 dark:bg-red-950/25"
          >
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-red-900 dark:text-red-200">
              Contradiction Warnings
            </h4>
            <ul className="space-y-2">
              {replyContradictions.map((contradiction) => (
                <li
                  key={contradiction.id}
                  className="min-w-0 space-y-1.5 border-t border-red-800/15 pt-2 first:border-0 first:pt-0 dark:border-red-200/15"
                >
                  <p className="min-w-0 break-words text-xs leading-relaxed text-[var(--cg-ink-strong)]">
                    {contradiction.explanation}
                  </p>
                  <div className="grid min-w-0 gap-1 text-[11px] text-[var(--cg-muted)] sm:grid-cols-2 sm:gap-3">
                    <p className="min-w-0 break-words">
                      Previous: <q>{contradiction.previousQuote}</q>
                    </p>
                    <p className="min-w-0 break-words">
                      Follow-up: <q>{contradiction.newQuote}</q>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {replyDiffs.length > 0 && (
          <section
            aria-label="Before and After Brief Diffs"
            className="min-w-0 space-y-2"
          >
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
              Before / After
            </h4>
            <ul className="space-y-2">
              {replyDiffs.map((diff) => (
                <li
                  key={diff.id}
                  className={`min-w-0 space-y-2 rounded-sm border border-[var(--cg-border)] border-l-[3px] bg-[var(--cg-subtle)]/50 p-2.5 ${
                    diff.contradiction
                      ? "border-l-amber-500 dark:border-l-amber-400"
                      : "border-l-[var(--cg-border)]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="min-w-0 break-words text-xs font-semibold text-[var(--cg-ink-strong)]">
                      {diff.label}
                    </h5>
                    {diff.decision === "accepted" ? (
                      <span className="rounded-sm border border-emerald-700/30 bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-950/50 dark:text-emerald-300">
                        Accepted
                      </span>
                    ) : diff.decision === "rejected" ? (
                      <span className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
                        Rejected
                      </span>
                    ) : null}
                  </div>
                  <div className="grid min-w-0 gap-2 text-xs sm:grid-cols-2">
                    <p className="min-w-0 break-words text-[var(--cg-muted)]">
                      <span className="mr-1 font-mono text-[9px] font-semibold uppercase tracking-wider">
                        Before
                      </span>
                      <del>{diff.beforeValue}</del>
                    </p>
                    <p className="min-w-0 break-words text-[var(--cg-ink-strong)]">
                      <span className="mr-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
                        After
                      </span>
                      <span className="highlight-marker">{diff.afterValue}</span>
                    </p>
                  </div>
                  {diff.contradiction && (
                    <p className="min-w-0 break-words text-[11px] leading-snug text-amber-900 dark:text-amber-200">
                      {diff.contradiction}
                    </p>
                  )}
                  <p className="min-w-0 break-words border-t border-[var(--cg-border)]/70 pt-1.5 font-mono text-[11px] text-[var(--cg-muted)]">
                    Verbatim quote: <q>{diff.quote}</q>
                  </p>
                  {diff.decision === "pending" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onDiffDecision(diff.id, "accepted")}
                        disabled={isReingesting}
                        className="h-7 rounded-sm border border-emerald-700/35 bg-emerald-50 px-2.5 text-[11px] font-medium text-emerald-900 transition-colors hover:border-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-400/40 dark:bg-emerald-950/40 dark:text-emerald-200 dark:focus-visible:ring-slate-300"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => onDiffDecision(diff.id, "rejected")}
                        disabled={isReingesting}
                        className="h-7 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2.5 text-[11px] font-medium text-[var(--cg-muted)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] disabled:cursor-not-allowed disabled:opacity-60 dark:hover:border-red-400 dark:hover:text-red-300 dark:focus-visible:ring-slate-300"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </section>

      {categoryReadiness && categoryReadiness.length > 0 && (
        <section
          aria-label="Category Readiness Breakdown"
          className="min-w-0 space-y-2"
        >
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
            Category Readiness Breakdown
          </h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {categoryReadiness.map((item) => {
              const progressPct = Math.max(
                0,
                Math.min(100, item.readinessPct)
              );
              return (
                <div
                  key={item.category}
                  className="min-w-0 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-2.5 py-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 break-words text-[11px] font-medium leading-tight text-[var(--cg-ink-strong)]">
                      {item.category}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] font-semibold tabular-nums text-[var(--cg-muted)]">
                      {item.readinessPct}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${item.category} readiness`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progressPct}
                    className="mt-1.5 h-1 overflow-hidden rounded-sm bg-[var(--cg-border)]"
                  >
                    <div
                      className="h-full bg-[#162A45] transition-[width] dark:bg-slate-200"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Project Type + Brief Fields */}
      <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="min-w-0 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] p-2.5 sm:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="brief-project-type"
              className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]"
            >
              Project Type
            </label>
            <span className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
              Track: {resolvedProjectType}
            </span>
          </div>
          <select
            id="brief-project-type"
            value={resolvedProjectType}
            onChange={(event) =>
              onBriefChange({ ...brief, projectType: event.target.value })
            }
            className="mt-1.5 h-8 w-full rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-2.5 text-sm font-medium text-[var(--cg-ink-strong)] focus:border-[#162A45] focus:outline-none dark:focus:border-slate-300"
          >
            {projectTypeOptions.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        {BRIEF_FIELD_META.map(({ key, label, multiline }) => {
          const field = brief[key];
          const unsettled = isFieldUnsettled(field);
          const inputId = `brief-field-${key}`;

          return (
            <div
              key={key}
              className={`min-w-0 rounded-sm border p-2.5 ${
                multiline ? "sm:col-span-2" : ""
              } ${
                unsettled
                  ? "border-amber-600/35 bg-[var(--cg-subtle)] dark:border-amber-400/35"
                  : "border-[var(--cg-border)] bg-[var(--cg-surface)]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={inputId}
                  className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]"
                >
                  {label}
                </label>
                {unsettled ? (
                  <span className="rounded-sm border border-amber-700/30 bg-amber-50/70 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-amber-900 dark:border-amber-400/35 dark:bg-amber-950/40 dark:text-amber-300">
                    TO BE CONFIRMED
                  </span>
                ) : (
                  <span className="rounded-sm border border-emerald-700/30 bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-950/50 dark:text-emerald-300">
                    Confirmed
                  </span>
                )}
              </div>

              {multiline ? (
                <textarea
                  id={inputId}
                  rows={2}
                  value={field.value}
                  onChange={(event) =>
                    handleFieldValueChange(key, event.target.value)
                  }
                  placeholder={TO_BE_CONFIRMED}
                  className="mt-1.5 w-full resize-y rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2.5 py-1.5 text-sm text-[var(--cg-ink-strong)] focus:border-[#162A45] focus:outline-none dark:focus:border-slate-300"
                />
              ) : (
                <input
                  id={inputId}
                  type="text"
                  value={field.value}
                  onChange={(event) =>
                    handleFieldValueChange(key, event.target.value)
                  }
                  placeholder={TO_BE_CONFIRMED}
                  className="mt-1.5 h-8 w-full rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2.5 text-sm text-[var(--cg-ink-strong)] focus:border-[#162A45] focus:outline-none dark:focus:border-slate-300"
                />
              )}

              {field.quote && (
                <p className="mt-1.5 font-mono text-[11px] text-[var(--cg-muted)]">
                  Source:{" "}
                  <span className="highlight-marker">&ldquo;{field.quote}&rdquo;</span>
                </p>
              )}
            </div>
          );
        })}
      </div>

      {exclusions && exclusions.length > 0 && (
        <section className="min-w-0 space-y-2 rounded-sm border border-[var(--cg-border)] border-l-[3px] border-l-[#DC2626] bg-[var(--cg-subtle)]/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
                Not Included Until Confirmed
              </h3>
              <p className="mt-0.5 text-xs text-[var(--cg-muted)]">
                These items remain outside the scope until explicitly confirmed.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleCopy(
                  exclusions
                    .map(
                      (item) =>
                        `- **${item.label.replace(/\s+/g, " ").trim()}** (${item.category.replace(/\s+/g, " ").trim()}): ${item.reason.replace(/\s+/g, " ").trim()}`
                    )
                    .join("\n"),
                  "Scope Exclusions"
                )
              }
              disabled={isReingesting}
              className="min-h-8 h-auto max-w-full shrink-0 rounded-sm border border-amber-800/40 bg-[var(--cg-surface)] px-3 py-1 text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-amber-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-amber-300/40 dark:hover:border-amber-200 dark:focus-visible:ring-amber-300"
            >
              Copy Exclusions
            </button>
          </div>
          <ul className="space-y-1.5">
            {exclusions.map((item) => (
              <li
                key={item.id}
                className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2.5 py-1.5"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="min-w-0 break-words text-xs font-semibold text-[var(--cg-ink-strong)]">
                    {item.label}
                  </span>
                  <span className="max-w-full break-words rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
                    {item.category}
                  </span>
                </div>
                <p className="mt-0.5 min-w-0 break-words text-[11px] leading-relaxed text-[var(--cg-muted)]">
                  {item.reason}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Confirmed-Only Deliverables Checklist */}
      <div className="space-y-2.5 border-t border-[var(--cg-border)] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
              Confirmed Deliverables Checklist
            </h3>
            <p className="mt-0.5 text-xs text-[var(--cg-muted)]">
              Only deliverables backed by verified quotes appear automatically. Edit, check off, or add items below.
            </p>
          </div>
          <span className="font-mono text-xs text-[var(--cg-muted)]">
            {completedCount}/{deliverables.length} checked
          </span>
        </div>

        {deliverables.length === 0 ? (
          <div className="rounded-sm border border-dashed border-[var(--cg-border)] bg-[var(--cg-subtle)] p-4 text-xs text-[var(--cg-muted)]">
            No confirmed deliverables were extracted from the client message yet. Add one manually below or ask clarification questions first.
          </div>
        ) : (
          <ul className="space-y-1.5">
            {deliverables.map((item) => (
              <li
                key={item.id}
                className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] p-2.5"
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={Boolean(item.checked)}
                    onChange={() => handleToggleDeliverable(item.id)}
                    aria-label={`Mark ${item.title} complete`}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#162A45]"
                  />

                  <div className="min-w-0 flex-1 space-y-1">
                    <input
                      type="text"
                      value={item.title}
                      onChange={(event) =>
                        handleEditDeliverable(item.id, {
                          title: event.target.value,
                        })
                      }
                      aria-label="Deliverable title"
                      className={`w-full rounded-sm border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold text-[var(--cg-ink-strong)] hover:border-[var(--cg-border)] focus:border-[#162A45] focus:bg-[var(--cg-subtle)] focus:outline-none ${
                        item.checked ? "line-through opacity-60" : ""
                      }`}
                    />
                    <input
                      type="text"
                      value={item.description}
                      onChange={(event) =>
                        handleEditDeliverable(item.id, {
                          description: event.target.value,
                        })
                      }
                      placeholder="Optional deliverable note..."
                      aria-label="Deliverable description"
                      className="w-full rounded-sm border border-transparent bg-transparent px-1.5 py-0.5 text-xs text-[var(--cg-muted)] hover:border-[var(--cg-border)] focus:border-[#162A45] focus:bg-[var(--cg-subtle)] focus:outline-none"
                    />
                    <p className="min-w-0 break-words px-1.5 font-mono text-[11px] text-[var(--cg-muted)]">
                      Quote: &ldquo;{item.quote}&rdquo;
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveDeliverable(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="rounded-sm border border-[var(--cg-border)] px-2 py-1 font-mono text-[11px] text-[var(--cg-muted)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] dark:hover:border-red-400 dark:hover:text-red-400"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex min-w-0 flex-col gap-2 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] p-2.5 sm:flex-row sm:items-center">
          <input
            type="text"
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
            placeholder="New confirmed deliverable..."
            aria-label="New deliverable title"
            className="h-9 flex-1 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2.5 text-sm text-[var(--cg-ink-strong)] focus:border-[#162A45] focus:outline-none"
          />
          <input
            type="text"
            value={newDescription}
            onChange={(event) => setNewDescription(event.target.value)}
            placeholder="Details (optional)"
            aria-label="New deliverable details"
            className="h-9 flex-1 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2.5 text-sm text-[var(--cg-ink-strong)] focus:border-[#162A45] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddDeliverable}
            disabled={!newTitle.trim()}
            className="h-9 shrink-0 rounded-sm border border-[#162A45] bg-[#162A45] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#1E3A5F] disabled:cursor-not-allowed disabled:border-[var(--cg-border)] disabled:bg-[var(--cg-surface)] disabled:text-[var(--cg-muted)] dark:border-slate-200 dark:bg-slate-200 dark:text-[#0E1117]"
          >
            + Add Item
          </button>
        </div>
      </div>
    </div>
  );
}
