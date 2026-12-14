"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PROJECT_TYPES, type ProjectType } from "@/lib/rubrics";
import { useThemeMode } from "@/lib/theme";

const HELP_ITEMS = [
  {
    question: "How does 3-Layer Verification prevent invented scope?",
    answer:
      'Claims must survive each verification layer. Anything unsupported stays "To be confirmed"; confirmed claims keep exact verbatim quotes from the original request.',
  },
  {
    question: "How do Click-to-Cite and the Live Verification Trace work?",
    answer:
      "Select a cited quote to jump to its exact source text. The trace shows each claim's match or rejection and the source span used to check it.",
  },
  {
    question: "How do follow-ups and Accept / Reject diffs catch contradictions?",
    answer:
      "Re-ingest a client reply against the current brief. ClauseGap shows proposed before/after changes, flags contradictions with their reply quotes, and only applies a change when you accept it.",
  },
  {
    question: "Where is my data stored, and what is the SHA-256 fingerprint?",
    answer:
      "Drafts and Saved Briefs stay in this browser's localStorage; ClauseGap does not store them on its servers. The source fingerprint is computed in your browser and helps identify changes to the original text.",
  },
];

export interface HeaderBarProps {
  projectType: ProjectType;
  onProjectTypeChange: (projectType: ProjectType) => void;
  maskPii: boolean;
  onMaskPiiChange: (maskPii: boolean) => void;
  onClearSession: () => void;
  hasSessionData?: boolean;
  onOpenHistory?: () => void;
  historyCount?: number;
}

export function HeaderBar({
  projectType,
  onProjectTypeChange,
  maskPii,
  onMaskPiiChange,
  onClearSession,
  hasSessionData = false,
  onOpenHistory,
  historyCount = 0,
}: HeaderBarProps) {
  const [theme, setTheme] = useThemeMode();
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const isDark = theme === "dark";

  useEffect(() => {
    if (!isHelpOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsHelpOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isHelpOpen]);

  return (
    <header className="sticky top-0 z-30 w-full border-b border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3.5 sm:px-6 xl:flex-row xl:items-center xl:justify-between xl:px-8">
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="text-xl font-semibold tracking-tight text-[var(--cg-ink-strong)] transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300"
            >
              ClauseGap
            </Link>
            <span className="hidden h-3.5 w-px bg-[var(--cg-border)] sm:inline-block" />
            <Link
              href="/"
              className="font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--cg-muted)] transition-colors hover:text-[var(--cg-ink-strong)]"
            >
              ← Overview
            </Link>
          </div>
          <p className="text-xs text-[var(--cg-muted)] sm:text-sm">
            Paste the request. Keep the facts. Ask the rest.
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label
              htmlFor="project-type-select"
              className="font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--cg-muted)]"
            >
              Track
            </label>
            <select
              id="project-type-select"
              value={projectType}
              onChange={(event) =>
                onProjectTypeChange(event.target.value as ProjectType)
              }
              className="h-9 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2.5 text-sm font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300"
            >
              {PROJECT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={maskPii}
            onClick={() => onMaskPiiChange(!maskPii)}
            className={`inline-flex h-9 items-center gap-2 rounded-sm border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300 sm:text-sm ${
              maskPii
                ? "border-[#162A45] bg-[#162A45] text-[#FFFFFF] dark:border-amber-400/70 dark:bg-amber-400/15 dark:text-amber-200"
                : "border-[var(--cg-border)] bg-[var(--cg-subtle)] text-[var(--cg-ink-strong)] hover:border-[#64748B]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-flex h-4 w-7 shrink-0 items-center rounded-full border px-0.5 transition-colors ${
                maskPii
                  ? "justify-end border-white/40 bg-white/20"
                  : "justify-start border-[var(--cg-border)] bg-[var(--cg-surface)]"
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full transition-colors ${
                  maskPii ? "bg-white dark:bg-amber-300" : "bg-[var(--cg-muted)]"
                }`}
              />
            </span>
            <span>Mask PII (emails/phones)</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
            className="inline-flex h-9 max-w-full items-center gap-1.5 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2.5 text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300"
          >
            {isDark ? (
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
            <span>{isDark ? "Light" : "Dark"}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsHelpOpen(true)}
            aria-label="Help / How It Works"
            className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2.5 text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--cg-border)] font-mono text-[10px]"
            >
              ?
            </span>
            <span>Help</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            disabled={!onOpenHistory}
            className="inline-flex h-9 max-w-full items-center gap-1.5 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#64748B] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300 sm:text-sm"
          >
            <svg
              className="h-3.5 w-3.5 text-[var(--cg-muted)]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 3v5h5" />
              <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
              <path d="M12 7v5l4 2" />
            </svg>
            <span>Saved Briefs</span>
            {historyCount > 0 && (
              <span className="min-w-0 max-w-full break-all rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--cg-ink-strong)]">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onClearSession}
            disabled={!hasSessionData}
            className="h-9 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 text-xs font-medium text-[var(--cg-muted)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:hover:border-red-400 dark:hover:text-red-400 sm:text-sm"
          >
            Clear Session
          </button>
        </div>
      </div>

      {isHelpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsHelpOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-modal-title"
            className="max-h-[min(90vh,42rem)] w-full max-w-xl overflow-y-auto rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] p-5 text-[var(--cg-ink-strong)] shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="help-modal-title"
                  className="text-lg font-semibold tracking-tight"
                >
                  Help / How It Works
                </h2>
                <p className="mt-1 text-xs text-[var(--cg-muted)]">
                  A quick guide to verified scope and local privacy.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsHelpOpen(false)}
                aria-label="Close help"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] text-lg leading-none text-[var(--cg-ink-strong)] transition-colors hover:border-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] dark:focus-visible:ring-slate-300"
              >
                ×
              </button>
            </div>
            <ol className="mt-5 space-y-4">
              {HELP_ITEMS.map((item, index) => (
                <li key={item.question} className="flex gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--cg-border)] bg-[var(--cg-subtle)] font-mono text-[10px] font-semibold text-[var(--cg-muted)]">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">{item.question}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--cg-muted)]">
                      {item.answer}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </header>
  );
}
