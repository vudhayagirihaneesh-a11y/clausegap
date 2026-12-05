"use client";

import { PROJECT_TYPES, type ProjectType } from "@/lib/rubrics";

export interface HeaderBarProps {
  projectType: ProjectType;
  onProjectTypeChange: (projectType: ProjectType) => void;
  maskPii: boolean;
  onMaskPiiChange: (maskPii: boolean) => void;
  onClearSession: () => void;
  hasSessionData?: boolean;
}

export function HeaderBar({
  projectType,
  onProjectTypeChange,
  maskPii,
  onMaskPiiChange,
  onClearSession,
  hasSessionData = false,
}: HeaderBarProps) {
  return (
    <header className="w-full border-b border-[#CBD5E1] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-3">
            <span className="text-xl font-semibold tracking-tight text-[#162A45]">
              ClauseGap
            </span>
            <span className="hidden h-3.5 w-px bg-[#CBD5E1] sm:inline-block" />
            <span className="text-xs font-medium uppercase tracking-wider text-[#475569]">
              BriefReady Auditor
            </span>
          </div>
          <p className="text-sm text-[#475569]">
            Paste the request. Keep the facts. Ask the rest.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="project-type-select"
              className="text-xs font-medium uppercase tracking-wide text-[#475569]"
            >
              Project Type
            </label>
            <select
              id="project-type-select"
              value={projectType}
              onChange={(event) =>
                onProjectTypeChange(event.target.value as ProjectType)
              }
              className="h-9 rounded-sm border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 text-sm font-medium text-[#162A45] transition-colors hover:border-[#94A3B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45]"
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
            className={`inline-flex h-9 items-center gap-2.5 rounded-sm border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45] ${
              maskPii
                ? "border-[#162A45] bg-[#162A45] text-[#FFFFFF]"
                : "border-[#CBD5E1] bg-[#F8FAFC] text-[#162A45] hover:border-[#94A3B8]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors ${
                maskPii
                  ? "border-[#FFFFFF]/40 bg-[#FFFFFF]/20 justify-end"
                  : "border-[#CBD5E1] bg-[#FFFFFF] justify-start"
              } px-0.5`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full transition-colors ${
                  maskPii ? "bg-[#FFFFFF]" : "bg-[#475569]"
                }`}
              />
            </span>
            <span>Mask PII (emails/phones)</span>
          </button>

          <button
            type="button"
            onClick={onClearSession}
            disabled={!hasSessionData}
            className="h-9 rounded-sm border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm font-medium text-[#475569] transition-colors hover:border-[#162A45] hover:text-[#162A45] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A45]"
          >
            Clear Session
          </button>
        </div>
      </div>
    </header>
  );
}
