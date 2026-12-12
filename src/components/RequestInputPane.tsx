"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { SAMPLE_REQUESTS, type SampleRequest } from "@/data/samples";
import { maskClientPii } from "@/lib/pii";
import type { ProjectType } from "@/lib/rubrics";
import type { QuoteSpan } from "@/types/clausegap";

export interface RequestInputPaneProps {
  rawText: string;
  onRawTextChange: (rawText: string) => void;
  projectType: ProjectType;
  onSelectSample: (sample: SampleRequest) => void;
  maskPii: boolean;
  isAnalyzing: boolean;
  isStale?: boolean;
  highlightedSpan?: QuoteSpan | null;
  onClearHighlight?: () => void;
  onAuditRequest: () => void;
}

export function RequestInputPane({
  rawText,
  onRawTextChange,
  projectType,
  onSelectSample,
  maskPii,
  isAnalyzing,
  isStale = false,
  highlightedSpan = null,
  onClearHighlight,
  onAuditRequest,
}: RequestInputPaneProps) {
  const [showSourceView, setShowSourceView] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const markRef = useRef<HTMLElement>(null);
  const focusAfterEditRef = useRef(false);
  const trimmedLength = rawText.trim().length;
  const canSubmit = trimmedLength > 0 && !isAnalyzing;
  const maskedPreview = maskPii ? maskClientPii(rawText) : "";
  const hasMaskChanges = maskPii && rawText.length > 0 && maskedPreview !== rawText;
  const sourceViewIsActive = highlightedSpan !== null || showSourceView;
  const hasValidHighlightedSpan =
    highlightedSpan !== null &&
    Number.isInteger(highlightedSpan.start) &&
    Number.isInteger(highlightedSpan.end) &&
    highlightedSpan.start >= 0 &&
    highlightedSpan.end > highlightedSpan.start &&
    highlightedSpan.end <= rawText.length;

  useEffect(() => {
    if (hasValidHighlightedSpan) {
      markRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [hasValidHighlightedSpan, highlightedSpan, rawText]);

  useEffect(() => {
    if (!sourceViewIsActive && focusAfterEditRef.current) {
      textareaRef.current?.focus();
      focusAfterEditRef.current = false;
    }
  }, [sourceViewIsActive]);

  const handleEditRequest = () => {
    focusAfterEditRef.current = true;
    onClearHighlight?.();
    setShowSourceView(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (canSubmit) {
        onAuditRequest();
      }
    }
  };

  return (
    <section
      aria-label="Client request input"
      className="flex min-w-0 flex-col overflow-hidden rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)]"
    >
      <div className="border-b border-[var(--cg-border)] bg-[var(--cg-subtle)]/60 px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
            01 // Raw Client Request
          </h1>
          <span className="font-mono text-[11px] text-[var(--cg-muted)]">
            {rawText.length.toLocaleString()} / 8,000 chars
          </span>
        </div>
        <p className="mt-1 text-xs text-[var(--cg-muted)]">
          Paste a DM, email, WhatsApp thread, or load a preset inquiry below.
        </p>
      </div>

      <div className="border-b border-[var(--cg-border)] bg-[var(--cg-subtle)] px-4 py-3 sm:px-5">
        <div className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
          Sample Presets
        </div>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_REQUESTS.map((sample) => {
            const isActive =
              rawText === sample.rawText && projectType === sample.projectType;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample(sample)}
                disabled={isAnalyzing}
                className={`rounded-sm border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-slate-300 ${
                  isActive
                    ? "border-[#162A45] bg-[#162A45] text-[#FFFFFF] dark:border-slate-200 dark:bg-slate-200 dark:text-[#0E1117]"
                    : "border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-strong)] hover:border-[#162A45] dark:hover:border-slate-400"
                }`}
              >
                {sample.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="raw-client-request" className="sr-only">
            Raw client request text
          </label>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
              {hasValidHighlightedSpan ? "Highlighted Source View" : "Source View"}
            </span>
            {sourceViewIsActive ? (
              <button
                type="button"
                onClick={handleEditRequest}
                className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:hover:border-slate-400 dark:focus-visible:ring-slate-300"
              >
                Edit Request
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowSourceView(true)}
                className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:hover:border-slate-400 dark:focus-visible:ring-slate-300"
              >
                Source View
              </button>
            )}
          </div>
          {sourceViewIsActive ? (
            <pre
              aria-label={
                hasValidHighlightedSpan
                  ? "Highlighted source view"
                  : "Request source view"
              }
              className="min-h-[260px] w-full overflow-auto whitespace-pre-wrap break-words rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3.5 font-mono text-[13px] leading-relaxed text-[var(--cg-ink-strong)]"
            >
              {hasValidHighlightedSpan ? (
                <>
                  {rawText.slice(0, highlightedSpan.start)}
                  <mark
                    ref={markRef}
                    className="bg-[#FEF08A] px-0.5 text-[#0F172A] rounded-sm ring-2 ring-amber-500"
                  >
                    {rawText.slice(highlightedSpan.start, highlightedSpan.end)}
                  </mark>
                  {rawText.slice(highlightedSpan.end)}
                </>
              ) : (
                rawText
              )}
            </pre>
          ) : (
            <textarea
              ref={textareaRef}
              id="raw-client-request"
              value={rawText}
              onChange={(event) => onRawTextChange(event.target.value)}
              onKeyDown={handleKeyDown}
              rows={12}
              placeholder="Paste the raw client message here (emails, chat threads, bullet notes, or one-line DMs)..."
              className="min-h-[260px] w-full resize-y rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3.5 font-mono text-[13px] leading-relaxed text-[var(--cg-ink-strong)] placeholder:text-[#94A3B8] focus:border-[#162A45] focus:outline-none focus:ring-1 focus:ring-[#162A45] dark:focus:border-slate-300 dark:focus:ring-slate-300"
            />
          )}
        </div>

        {maskPii && (
          <div
            aria-live="polite"
            className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
                Client PII Masking Preview
              </span>
              <span className="font-mono text-[11px] font-medium text-[var(--cg-muted)]">
                {hasMaskChanges
                  ? "Tokens redacted"
                  : rawText.length > 0
                    ? "No PII tokens detected"
                    : "Active"}
              </span>
            </div>
            {rawText.length > 0 ? (
              <pre className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap break-words border-t border-[var(--cg-border)] pt-2 font-mono text-xs leading-relaxed text-[var(--cg-muted)]">
                {maskedPreview}
              </pre>
            ) : (
              <p className="mt-1.5 text-xs text-[var(--cg-muted)]">
                Emails, phone numbers, and URLs will be masked as{" "}
                <code className="font-mono text-[var(--cg-ink-strong)]">[EMAIL]</code>,{" "}
                <code className="font-mono text-[var(--cg-ink-strong)]">[PHONE]</code>, and{" "}
                <code className="font-mono text-[var(--cg-ink-strong)]">[URL]</code> before
                analysis.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[var(--cg-muted)]">
            Shortcut:{" "}
            <kbd className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--cg-ink-strong)]">
              Ctrl+Enter
            </kbd>{" "}
            /{" "}
            <kbd className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--cg-ink-strong)]">
              Cmd+Enter
            </kbd>
          </span>

          <button
            type="button"
            onClick={onAuditRequest}
            disabled={!canSubmit}
            className={`inline-flex h-10 items-center justify-center gap-2 rounded-sm border border-[#162A45] bg-[#162A45] px-5 text-sm font-medium text-[#FFFFFF] transition-colors hover:bg-[#1E3A5F] disabled:cursor-not-allowed disabled:border-[var(--cg-border)] disabled:bg-[var(--cg-subtle)] disabled:text-[var(--cg-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] focus-visible:ring-offset-2 dark:border-slate-200 dark:bg-slate-100 dark:text-[#0E1117] dark:hover:bg-white dark:focus-visible:ring-slate-300 ${
              isStale && canSubmit
                ? "animate-pulse-scan ring-2 ring-[#FEF08A] ring-offset-1 dark:ring-amber-300"
                : ""
            }`}
          >
            {isAnalyzing ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current"
                />
                <span>Auditing Request...</span>
              </>
            ) : (
              <span>Audit Request</span>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
