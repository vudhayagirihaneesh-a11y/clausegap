"use client";

import { useEffect } from "react";
import { computeScopeReadiness } from "@/components/AuditResultsPane";
import type { ProjectType } from "@/lib/rubrics";
import type { AnalysisResponse } from "@/types/clausegap";

export interface SavedBriefEntry {
  id: string;
  savedAt: string;
  title: string;
  rawText: string;
  projectType: ProjectType;
  maskPii: boolean;
  analysis: AnalysisResponse;
}

export interface HistoryDrawerProps {
  open: boolean;
  entries: SavedBriefEntry[];
  activeEntryId?: string | null;
  onClose: () => void;
  onOpenEntry: (entry: SavedBriefEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearHistory: () => void;
}

export function HistoryDrawer({
  open,
  entries,
  activeEntryId,
  onClose,
  onOpenEntry,
  onDeleteEntry,
  onClearHistory,
}: HistoryDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Saved Briefs History"
    >
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="flex h-full w-full max-w-md flex-col border-l border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--cg-border)] px-5 py-4">
          <div>
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
              Saved Briefs History
            </h2>
            <p className="mt-0.5 text-xs text-[var(--cg-muted)]">
              Stored locally in your browser ({entries.length})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history drawer"
            className="rounded-sm border border-[var(--cg-border)] px-2.5 py-1 font-mono text-xs text-[var(--cg-muted)] transition-colors hover:border-[#162A45] hover:text-[var(--cg-ink-strong)]"
          >
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {entries.length === 0 ? (
            <div className="rounded-sm border border-dashed border-[var(--cg-border)] bg-[var(--cg-subtle)] p-6 text-center">
              <p className="text-sm font-medium text-[var(--cg-ink-strong)]">
                No saved audits yet
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--cg-muted)]">
                Run an audit and click &ldquo;Save Audit to History&rdquo; to
                reopen it here later with zero login required.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {entries.map((entry) => {
                const readiness = computeScopeReadiness(
                  entry.analysis.auditItems
                );
                const isActive = activeEntryId === entry.id;
                const savedDate = new Date(entry.savedAt);
                const formattedDate = Number.isNaN(savedDate.getTime())
                  ? entry.savedAt
                  : savedDate.toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    });

                return (
                  <li
                    key={entry.id}
                    className={`rounded-sm border p-3.5 transition-colors ${
                      isActive
                        ? "border-[#162A45] bg-[var(--cg-subtle)] dark:border-slate-300"
                        : "border-[var(--cg-border)] bg-[var(--cg-surface)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--cg-ink-strong)]">
                          {entry.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[var(--cg-muted)]">
                          <span>{entry.projectType}</span>
                          <span>·</span>
                          <span>{formattedDate}</span>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${readiness.badgeClass}`}
                      >
                        {readiness.score}/100
                      </span>
                    </div>

                    <p className="mt-2 line-clamp-2 font-mono text-xs text-[var(--cg-muted)]">
                      {entry.rawText}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--cg-border)] pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenEntry(entry);
                          onClose();
                        }}
                        className="rounded-sm border border-[#162A45] bg-[#162A45] px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-[#1E3A5F] dark:border-slate-200 dark:bg-slate-200 dark:text-[#0E1117]"
                      >
                        Reopen Audit
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        className="rounded-sm border border-[var(--cg-border)] px-2.5 py-1 font-mono text-[11px] text-[var(--cg-muted)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] dark:hover:border-red-400 dark:hover:text-red-400"
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {entries.length > 0 && (
          <div className="border-t border-[var(--cg-border)] px-5 py-3">
            <button
              type="button"
              onClick={onClearHistory}
              className="w-full rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] py-2 font-mono text-xs font-medium text-[var(--cg-muted)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] dark:hover:border-red-400 dark:hover:text-red-400"
            >
              Clear All Saved Briefs
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
