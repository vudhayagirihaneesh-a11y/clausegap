"use client";

import type { KeyboardEvent } from "react";
import { SAMPLE_REQUESTS, type SampleRequest } from "@/data/samples";
import { maskClientPii } from "@/lib/pii";
import type { ProjectType } from "@/lib/rubrics";

export interface RequestInputPaneProps {
  rawText: string;
  onRawTextChange: (rawText: string) => void;
  projectType: ProjectType;
  onSelectSample: (sample: SampleRequest) => void;
  maskPii: boolean;
  isAnalyzing: boolean;
  onAuditRequest: () => void;
}

export function RequestInputPane({
  rawText,
  onRawTextChange,
  projectType,
  onSelectSample,
  maskPii,
  isAnalyzing,
  onAuditRequest,
}: RequestInputPaneProps) {
  const trimmedLength = rawText.trim().length;
  const canSubmit = trimmedLength > 0 && !isAnalyzing;
  const maskedPreview = maskPii ? maskClientPii(rawText) : "";
  const hasMaskChanges = maskPii && rawText.length > 0 && maskedPreview !== rawText;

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
      className="flex flex-col rounded-sm border border-[#CBD5E1] bg-[#FFFFFF]"
    >
      <div className="border-b border-[#CBD5E1] px-5 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xs font-semibold uppercase tracking-wider text-[#162A45]">
            1. Raw Client Request
          </h1>
          <span className="text-xs text-[#475569]">
            {rawText.length.toLocaleString()} chars
          </span>
        </div>
        <p className="mt-1 text-xs text-[#475569]">
          Paste a DM, email, WhatsApp thread, or load a sample inquiry below.
        </p>
      </div>

      <div className="border-b border-[#CBD5E1] bg-[#F8FAFC] px-5 py-3">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
          Sample Client Requests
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
                className={`rounded-sm border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] disabled:cursor-not-allowed disabled:opacity-50 ${
                  isActive
                    ? "border-[#162A45] bg-[#162A45] text-[#FFFFFF]"
                    : "border-[#CBD5E1] bg-[#FFFFFF] text-[#162A45] hover:border-[#162A45]"
                }`}
              >
                {sample.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="raw-client-request" className="sr-only">
            Raw client request text
          </label>
          <textarea
            id="raw-client-request"
            value={rawText}
            onChange={(event) => onRawTextChange(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={12}
            placeholder="Paste the raw client message here (emails, chat threads, bullet notes, or one-line DMs)..."
            className="min-h-[260px] w-full resize-y rounded-sm border border-[#CBD5E1] bg-[#FFFFFF] p-3.5 font-mono text-[13px] leading-relaxed text-[#162A45] placeholder:text-[#94A3B8] focus:border-[#162A45] focus:outline-none focus:ring-1 focus:ring-[#162A45]"
          />
        </div>

        {maskPii && (
          <div
            aria-live="polite"
            className="rounded-sm border border-[#CBD5E1] bg-[#F8FAFC] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#162A45]">
                PII Masking Preview
              </span>
              <span className="text-[11px] font-medium text-[#475569]">
                {hasMaskChanges
                  ? "Sensitive tokens redacted"
                  : rawText.length > 0
                    ? "No emails, phones, or URLs detected"
                    : "Active on input"}
              </span>
            </div>
            {rawText.length > 0 ? (
              <pre className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap break-words border-t border-[#CBD5E1] pt-2 font-mono text-xs leading-relaxed text-[#475569]">
                {maskedPreview}
              </pre>
            ) : (
              <p className="mt-1.5 text-xs text-[#475569]">
                Emails, phone numbers, and URLs will be replaced with{" "}
                <code className="font-mono text-[#162A45]">[EMAIL]</code>,{" "}
                <code className="font-mono text-[#162A45]">[PHONE]</code>, and{" "}
                <code className="font-mono text-[#162A45]">[URL]</code> before
                analysis.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#475569]">
            Shortcut:{" "}
            <kbd className="rounded-sm border border-[#CBD5E1] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[11px] text-[#162A45]">
              Ctrl+Enter
            </kbd>{" "}
            /{" "}
            <kbd className="rounded-sm border border-[#CBD5E1] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[11px] text-[#162A45]">
              Cmd+Enter
            </kbd>
          </span>

          <button
            type="button"
            onClick={onAuditRequest}
            disabled={!canSubmit}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-sm border border-[#162A45] bg-[#162A45] px-5 text-sm font-medium text-[#FFFFFF] transition-colors hover:bg-[#1E3A5F] disabled:cursor-not-allowed disabled:border-[#CBD5E1] disabled:bg-[#E2E8F0] disabled:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] focus-visible:ring-offset-2"
          >
            {isAnalyzing ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#FFFFFF]/40 border-t-[#FFFFFF]"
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
