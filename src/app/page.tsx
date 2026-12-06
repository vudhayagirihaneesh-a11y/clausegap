import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <main className="w-full max-w-xl rounded-sm border border-[var(--cg-border)] bg-[var(--cg-surface)] p-8">
        <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--cg-muted)]">
          ClauseGap // Project Brief Auditor
        </span>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--cg-ink-strong)]">
          Paste the request. Keep the facts. Ask the rest.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--cg-muted)]">
          Open the drafting-grid workspace to audit raw client messages into
          verified facts, unclear claims, and prioritized clarification questions.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/workspace"
            className="inline-flex h-10 items-center rounded-sm border border-[#162A45] bg-[#162A45] px-5 text-sm font-medium text-white transition-colors hover:bg-[#1E3A5F] dark:border-slate-100 dark:bg-slate-100 dark:text-[#0E1117]"
          >
            Open Workspace →
          </Link>
          <Link
            href="/workspace?sample=1line"
            className="inline-flex h-10 items-center rounded-sm border border-[var(--cg-border)] bg-[var(--cg-subtle)] px-4 text-sm font-medium text-[var(--cg-ink-strong)] transition-colors hover:border-[#162A45]"
          >
            Try 1-Line DM Sample
          </Link>
        </div>
      </main>
    </div>
  );
}
