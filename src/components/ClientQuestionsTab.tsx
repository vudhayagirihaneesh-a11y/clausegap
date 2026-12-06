"use client";

import {
  formatChecklistMarkdown,
  formatClientReply,
  formatMarkdownBrief,
  groupQuestionsByTheme,
  QUESTION_THEMES,
} from "@/lib/exportBrief";
import type {
  BriefData,
  Deliverable,
  Question,
  QuestionPriority,
} from "@/types/clausegap";

export interface ClientQuestionsTabProps {
  questions: Question[];
  brief: BriefData;
  deliverables: Deliverable[];
  onQuestionsChange: (nextQuestions: Question[]) => void;
  onCopySuccess: (label: string) => void;
}

function PriorityBadge({ priority }: { priority: QuestionPriority }) {
  const styleMap: Record<QuestionPriority, string> = {
    high: "border-[#DC2626]/50 bg-red-50 text-[#DC2626] dark:border-[#F87171]/50 dark:bg-red-950/40 dark:text-[#FCA5A5]",
    medium:
      "border-amber-700/40 bg-amber-50 text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/50 dark:text-amber-300",
    low: "border-[var(--cg-border)] bg-[var(--cg-subtle)] text-[var(--cg-muted)]",
  };

  return (
    <span
      className={`rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${styleMap[priority]}`}
    >
      {priority}
    </span>
  );
}

export function ClientQuestionsTab({
  questions,
  brief,
  deliverables,
  onQuestionsChange,
  onCopySuccess,
}: ClientQuestionsTabProps) {
  const grouped = groupQuestionsByTheme(questions);

  const handleQuestionEdit = (id: string, nextQuestion: string) => {
    onQuestionsChange(
      questions.map((item) =>
        item.id === id ? { ...item, question: nextQuestion } : item
      )
    );
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onCopySuccess(label);
    } catch {
      // Clipboard API unavailable.
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cg-border)] pb-3.5">
        <div>
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-strong)]">
            Prioritized Clarification Questions ({questions.length})
          </h2>
          <p className="mt-0.5 text-xs text-[var(--cg-muted)]">
            Edit any question inline, then copy a ready-to-send client reply.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              void handleCopy(formatClientReply(questions), "Client Reply")
            }
            className="h-8 rounded-sm border border-[#162A45] bg-[#162A45] px-3 text-xs font-medium text-white transition-colors hover:bg-[#1E3A5F] dark:border-slate-200 dark:bg-slate-200 dark:text-[#0E1117]"
          >
            Copy Client Reply
          </button>
          <button
            type="button"
            onClick={() =>
              void handleCopy(
                formatMarkdownBrief(brief, deliverables),
                "Markdown Brief"
              )
            }
            className="h-8 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-3 text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] dark:hover:border-slate-400"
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
            className="h-8 rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-3 text-xs font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45] dark:hover:border-slate-400"
          >
            Copy Checklist
          </button>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="rounded-sm border border-dashed border-[var(--cg-border)] bg-[var(--cg-subtle)] p-6 text-sm text-[var(--cg-muted)]">
          No clarification questions generated for this audit.
        </div>
      ) : (
        <div className="space-y-5">
          {QUESTION_THEMES.map((theme) => {
            const themeQuestions = grouped[theme];
            if (themeQuestions.length === 0) return null;

            return (
              <div key={theme} className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-[var(--cg-border)] pb-1.5">
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--cg-ink-strong)]">
                    {theme}
                  </h3>
                  <span className="font-mono text-[11px] text-[var(--cg-muted)]">
                    {themeQuestions.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {themeQuestions.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
                          {item.category}
                        </span>
                        <PriorityBadge priority={item.priority} />
                      </div>

                      <label htmlFor={`q-${item.id}`} className="sr-only">
                        Edit question
                      </label>
                      <textarea
                        id={`q-${item.id}`}
                        rows={2}
                        value={item.question}
                        onChange={(event) =>
                          handleQuestionEdit(item.id, event.target.value)
                        }
                        className="mt-2 w-full resize-y rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-2.5 py-2 text-sm font-medium text-[var(--cg-ink-strong)] focus:border-[#162A45] focus:bg-[var(--cg-surface)] focus:outline-none dark:focus:border-slate-300"
                      />

                      <p className="mt-2 text-xs text-[var(--cg-muted)]">
                        <strong className="font-medium text-[var(--cg-ink)]">
                          Why it matters:
                        </strong>{" "}
                        {item.whyItMatters}
                      </p>

                      {item.relatedQuote && (
                        <p className="mt-1.5 font-mono text-[11px] text-[var(--cg-muted)]">
                          Triggered by:{" "}
                          <span className="highlight-marker">
                            &ldquo;{item.relatedQuote}&rdquo;
                          </span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
