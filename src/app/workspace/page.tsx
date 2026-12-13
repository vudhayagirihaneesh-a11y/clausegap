"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  AuditResultsPane,
  type WorkspaceTab,
} from "@/components/AuditResultsPane";
import { ClientQuestionsTab } from "@/components/ClientQuestionsTab";
import { EditableBriefTab } from "@/components/EditableBriefTab";
import { HeaderBar } from "@/components/HeaderBar";
import {
  HistoryDrawer,
  type SavedBriefEntry,
} from "@/components/HistoryDrawer";
import { RequestInputPane } from "@/components/RequestInputPane";
import { SAMPLE_REQUESTS, type SampleRequest } from "@/data/samples";
import { isFieldUnsettled } from "@/lib/exportBrief";
import { PROJECT_TYPES, type ProjectType } from "@/lib/rubrics";
import type {
  AnalysisResponse,
  BriefDiffItem,
  BriefData,
  ContradictionFlag,
  Deliverable,
  QuoteSpan,
  Question,
} from "@/types/clausegap";

const STORAGE_KEY = "clausegap.session.v1";
const HISTORY_STORAGE_KEY = "clausegap.history.v1";

interface StoredSession {
  rawText: string;
  projectType: ProjectType;
  maskPii: boolean;
  analysis: AnalysisResponse | null;
  auditedText: string | null;
  auditedProjectType: ProjectType | null;
  activeHistoryId: string | null;
  followUpReply: string;
  replyDiffs: BriefDiffItem[];
  replyContradictions: ContradictionFlag[];
}

const DEFAULT_SESSION: StoredSession = {
  rawText: "",
  projectType: "Auto-detect",
  maskPii: false,
  analysis: null,
  auditedText: null,
  auditedProjectType: null,
  activeHistoryId: null,
  followUpReply: "",
  replyDiffs: [],
  replyContradictions: [],
};

let cachedRaw: string | null = null;
let cachedSession: StoredSession = DEFAULT_SESSION;
const sessionListeners = new Set<() => void>();

let cachedHistoryRaw: string | null = null;
let cachedHistory: SavedBriefEntry[] = [];
const EMPTY_HISTORY: SavedBriefEntry[] = [];
const historyListeners = new Set<() => void>();

function isValidProjectType(value: unknown): value is ProjectType {
  return (
    typeof value === "string" &&
    PROJECT_TYPES.includes(value as ProjectType)
  );
}

function parseSession(raw: string | null): StoredSession {
  if (!raw) {
    return DEFAULT_SESSION;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    return {
      rawText: typeof parsed.rawText === "string" ? parsed.rawText : "",
      projectType: isValidProjectType(parsed.projectType)
        ? parsed.projectType
        : "Auto-detect",
      maskPii: typeof parsed.maskPii === "boolean" ? parsed.maskPii : false,
      analysis:
        parsed.analysis && typeof parsed.analysis === "object"
          ? parsed.analysis
          : null,
      auditedText:
        typeof parsed.auditedText === "string" ? parsed.auditedText : null,
      auditedProjectType: isValidProjectType(parsed.auditedProjectType)
        ? parsed.auditedProjectType
        : null,
      activeHistoryId:
        typeof parsed.activeHistoryId === "string"
          ? parsed.activeHistoryId
          : null,
      followUpReply:
        typeof parsed.followUpReply === "string" ? parsed.followUpReply : "",
      replyDiffs: Array.isArray(parsed.replyDiffs)
        ? (parsed.replyDiffs as BriefDiffItem[])
        : [],
      replyContradictions: Array.isArray(parsed.replyContradictions)
        ? (parsed.replyContradictions as ContradictionFlag[])
        : [],
    };
  } catch {
    return DEFAULT_SESSION;
  }
}

function getSessionSnapshot(): StoredSession {
  if (typeof window === "undefined") {
    return DEFAULT_SESSION;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSession;
    }
    cachedRaw = raw;
    cachedSession = parseSession(raw);
    return cachedSession;
  } catch {
    return cachedSession;
  }
}

function getServerSnapshot(): StoredSession {
  return DEFAULT_SESSION;
}

function subscribeSession(listener: () => void): () => void {
  sessionListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      sessionListeners.delete(listener);
    };
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    sessionListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function writeSession(next: StoredSession) {
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedSession = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
  sessionListeners.forEach((listener) => listener());
}

function clearStoredSession() {
  cachedRaw = null;
  cachedSession = DEFAULT_SESSION;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  sessionListeners.forEach((listener) => listener());
}

function getHistorySnapshot(): SavedBriefEntry[] {
  if (typeof window === "undefined") {
    return EMPTY_HISTORY;
  }
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw === cachedHistoryRaw) {
      return cachedHistory;
    }
    cachedHistoryRaw = raw;
    if (!raw) {
      cachedHistory = EMPTY_HISTORY;
      return cachedHistory;
    }
    const parsed = JSON.parse(raw);
    cachedHistory = Array.isArray(parsed) ? (parsed as SavedBriefEntry[]) : EMPTY_HISTORY;
    return cachedHistory;
  } catch {
    return cachedHistory;
  }
}

function getServerHistorySnapshot(): SavedBriefEntry[] {
  return EMPTY_HISTORY;
}

function subscribeHistory(listener: () => void): () => void {
  historyListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      historyListeners.delete(listener);
    };
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === HISTORY_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    historyListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function writeHistory(next: SavedBriefEntry[]) {
  const serialized = JSON.stringify(next);
  cachedHistoryRaw = serialized;
  cachedHistory = next;
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors.
  }
  historyListeners.forEach((listener) => listener());
}

function deriveEntryTitle(rawText: string, brief: BriefData): string {
  if (!isFieldUnsettled(brief.projectTitle)) {
    return brief.projectTitle.value.trim();
  }
  const firstLine = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  if (!firstLine) {
    return "Untitled Client Brief";
  }
  return firstLine.length > 52 ? `${firstLine.slice(0, 52)}...` : firstLine;
}

interface ReingestResponse {
  maskedReply: string;
  diffs: BriefDiffItem[];
  contradictions: ContradictionFlag[];
  mode: AnalysisResponse["mode"];
}

function isReingestResponse(value: unknown): value is ReingestResponse {
  if (!value || typeof value !== "object") {
    return false;
  }
  return (
    "maskedReply" in value &&
    typeof value.maskedReply === "string" &&
    "diffs" in value &&
    Array.isArray(value.diffs) &&
    "contradictions" in value &&
    Array.isArray(value.contradictions) &&
    "mode" in value &&
    (value.mode === "llm" || value.mode === "offline_fallback")
  );
}

function WorkspaceContent() {
  const searchParams = useSearchParams();
  const sampleParam = searchParams.get("sample");

  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSnapshot
  );
  const historyEntries = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getServerHistorySnapshot
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("audit");
  const [highlightedSpan, setHighlightedSpan] = useState<QuoteSpan | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isReingesting, setIsReingesting] = useState(false);
  const [reingestError, setReingestError] = useState<string | null>(null);

  const autoSampleTriggered = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const reingestInFlightRef = useRef(false);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  const runAnalysis = useCallback(
    async (text: string, projType: ProjectType, maskPii: boolean) => {
      setHighlightedSpan(null);
      if (!text.trim()) {
        return;
      }

      setIsAnalyzing(true);
      setErrorMessage(null);
      setReingestError(null);

      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rawText: text,
            projectType: projType,
            maskPii,
          }),
        });

        const payload = (await response.json()) as
          | AnalysisResponse
          | { error?: string };

        if (!response.ok || !("auditItems" in payload)) {
          const message =
            "error" in payload && typeof payload.error === "string"
              ? payload.error
              : "Unable to analyze the request. Please try again.";
          setErrorMessage(message);
          return;
        }

        writeSession({
          rawText: text,
          projectType: projType,
          maskPii,
          analysis: payload,
          auditedText: text,
          auditedProjectType: projType,
          activeHistoryId: null,
          followUpReply: "",
          replyDiffs: [],
          replyContradictions: [],
        });
        setActiveTab("audit");
      } catch {
        setErrorMessage(
          "Network error while contacting /api/analyze. Please try again."
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    []
  );

  useEffect(() => {
    if (sampleParam !== "1line" || autoSampleTriggered.current) {
      return;
    }
    const oneLineSample = SAMPLE_REQUESTS[0];
    if (!oneLineSample) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (autoSampleTriggered.current) {
        return;
      }
      autoSampleTriggered.current = true;
      const current = getSessionSnapshot();
      writeSession({
        ...current,
        rawText: oneLineSample.rawText,
        projectType: oneLineSample.projectType,
        analysis: null,
        auditedText: null,
        auditedProjectType: null,
        activeHistoryId: null,
        followUpReply: "",
        replyDiffs: [],
        replyContradictions: [],
      });
      void runAnalysis(
        oneLineSample.rawText,
        oneLineSample.projectType,
        current.maskPii
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, [sampleParam, runAnalysis]);

  const syncActiveHistoryEntry = (
    currentSession: StoredSession,
    nextAnalysis: AnalysisResponse
  ) => {
    if (!currentSession.activeHistoryId) return;
    const existing = getHistorySnapshot();
    const idx = existing.findIndex(
      (item) => item.id === currentSession.activeHistoryId
    );
    if (idx === -1) return;
    const updated = [...existing];
    updated[idx] = {
      ...updated[idx],
      title: deriveEntryTitle(currentSession.rawText, nextAnalysis.brief),
      analysis: nextAnalysis,
      savedAt: new Date().toISOString(),
    };
    writeHistory(updated);
  };

  const handleBriefChange = (nextBrief: BriefData) => {
    if (!session.analysis) return;
    const nextAnalysis: AnalysisResponse = {
      ...session.analysis,
      brief: nextBrief,
    };
    writeSession({ ...session, analysis: nextAnalysis });
    syncActiveHistoryEntry(session, nextAnalysis);
  };

  const handleDeliverablesChange = (nextDeliverables: Deliverable[]) => {
    if (!session.analysis) return;
    const nextAnalysis: AnalysisResponse = {
      ...session.analysis,
      deliverables: nextDeliverables,
    };
    writeSession({ ...session, analysis: nextAnalysis });
    syncActiveHistoryEntry(session, nextAnalysis);
  };

  const handleQuestionsChange = (nextQuestions: Question[]) => {
    if (!session.analysis) return;
    const nextAnalysis: AnalysisResponse = {
      ...session.analysis,
      questions: nextQuestions,
    };
    writeSession({ ...session, analysis: nextAnalysis });
    syncActiveHistoryEntry(session, nextAnalysis);
  };

  const handleFollowUpReplyChange = (followUpReply: string) => {
    setReingestError(null);
    writeSession({
      ...session,
      followUpReply,
      replyDiffs: [],
      replyContradictions: [],
    });
  };

  const handleReingestReply = async (replyText: string) => {
    if (
      reingestInFlightRef.current ||
      isReingesting ||
      !replyText.trim() ||
      !session.analysis
    ) {
      return;
    }

    reingestInFlightRef.current = true;
    setIsReingesting(true);
    setReingestError(null);
    const previousRawText = session.rawText;
    const previousAnalysis = session.analysis;

    try {
      const response = await fetch("/api/reingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          previousRawText,
          previousBrief: previousAnalysis.brief,
          followUpReply: replyText,
          projectType: session.projectType,
          maskPii: session.maskPii,
        }),
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        setReingestError("The re-ingestion service returned an invalid response.");
        return;
      }

      if (!response.ok) {
        const detail =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "Unable to re-ingest the follow-up reply.";
        setReingestError(detail);
        return;
      }

      if (!isReingestResponse(payload)) {
        setReingestError("The re-ingestion service returned an unexpected response.");
        return;
      }

      const latestSession = getSessionSnapshot();
      if (
        latestSession.rawText !== previousRawText ||
        latestSession.analysis !== previousAnalysis ||
        latestSession.followUpReply !== replyText
      ) {
        setReingestError(
          "The audited brief changed while this reply was processing. Re-ingest it again."
        );
        return;
      }

      writeSession({
        ...latestSession,
        followUpReply: replyText,
        replyDiffs: payload.diffs,
        replyContradictions: payload.contradictions,
      });
    } catch {
      setReingestError(
        "Network error while contacting /api/reingest. Please try again."
      );
    } finally {
      reingestInFlightRef.current = false;
      setIsReingesting(false);
    }
  };

  const handleDiffDecision = (
    diffId: string,
    decision: "accepted" | "rejected"
  ) => {
    const diff = session.replyDiffs.find((item) => item.id === diffId);
    if (!diff || diff.decision !== "pending") {
      return;
    }

    const replyDiffs = session.replyDiffs.map((item) =>
      item.id === diffId ? { ...item, decision } : item
    );
    let nextAnalysis = session.analysis;
    if (decision === "accepted" && nextAnalysis) {
      nextAnalysis = {
        ...nextAnalysis,
        brief: {
          ...nextAnalysis.brief,
          [diff.field]: {
            value: diff.afterValue,
            status: "confirmed",
            quote: diff.quote,
          },
        },
      };
    }

    const nextSession = {
      ...session,
      analysis: nextAnalysis,
      replyDiffs,
    };
    writeSession(nextSession);
    if (decision === "accepted" && nextAnalysis) {
      syncActiveHistoryEntry(nextSession, nextAnalysis);
    }
  };

  const handleSaveToHistory = () => {
    if (!session.analysis) return;
    const existing = getHistorySnapshot();
    const id = session.activeHistoryId ?? `brief-${Date.now()}`;
    const entry: SavedBriefEntry = {
      id,
      savedAt: new Date().toISOString(),
      title: deriveEntryTitle(session.rawText, session.analysis.brief),
      rawText: session.rawText,
      projectType: session.projectType,
      maskPii: session.maskPii,
      analysis: session.analysis,
    };

    const nextHistory = [entry, ...existing.filter((item) => item.id !== id)].slice(
      0,
      30
    );
    writeHistory(nextHistory);
    writeSession({ ...session, activeHistoryId: id });
    showToast("Saved to Briefs History");
  };

  const handleOpenHistoryEntry = (entry: SavedBriefEntry) => {
    setErrorMessage(null);
    setReingestError(null);
    setHighlightedSpan(null);
    writeSession({
      rawText: entry.rawText,
      projectType: entry.projectType,
      maskPii: entry.maskPii,
      analysis: entry.analysis,
      auditedText: entry.rawText,
      auditedProjectType: entry.projectType,
      activeHistoryId: entry.id,
      followUpReply: "",
      replyDiffs: [],
      replyContradictions: [],
    });
    setActiveTab("audit");
  };

  const handleDeleteHistoryEntry = (id: string) => {
    const nextHistory = historyEntries.filter((entry) => entry.id !== id);
    writeHistory(nextHistory);
    if (session.activeHistoryId === id) {
      writeSession({ ...session, activeHistoryId: null });
    }
  };

  const handleClearHistory = () => {
    writeHistory([]);
    if (session.activeHistoryId) {
      writeSession({ ...session, activeHistoryId: null });
    }
  };

  const hasSessionData =
    session.rawText.trim().length > 0 ||
    session.projectType !== "Auto-detect" ||
    session.maskPii ||
    session.analysis !== null;

  const isStale = Boolean(
    session.analysis &&
      session.auditedText !== null &&
      (session.rawText !== session.auditedText ||
        session.projectType !== session.auditedProjectType)
  );

  const handleSelectSample = (sample: SampleRequest) => {
    setErrorMessage(null);
    setReingestError(null);
    setHighlightedSpan(null);
    const changed =
      sample.rawText !== session.rawText ||
      sample.projectType !== session.projectType;
    writeSession({
      ...session,
      rawText: sample.rawText,
      projectType: sample.projectType,
      analysis: changed ? null : session.analysis,
      auditedText: changed ? null : session.auditedText,
      auditedProjectType: changed ? null : session.auditedProjectType,
      activeHistoryId: changed ? null : session.activeHistoryId,
      followUpReply: changed ? "" : session.followUpReply,
      replyDiffs: changed ? [] : session.replyDiffs,
      replyContradictions: changed ? [] : session.replyContradictions,
    });
    if (changed) {
      setActiveTab("audit");
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <HeaderBar
        projectType={session.projectType}
        onProjectTypeChange={(projectType) =>
          writeSession({ ...session, projectType })
        }
        maskPii={session.maskPii}
        onMaskPiiChange={(maskPii) => writeSession({ ...session, maskPii })}
        onClearSession={() => {
          setIsAnalyzing(false);
          setErrorMessage(null);
          setReingestError(null);
          setActiveTab("audit");
          clearStoredSession();
        }}
        hasSessionData={hasSessionData}
        onOpenHistory={() => setHistoryOpen(true)}
        historyCount={historyEntries.length}
      />

      <main className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 px-3 py-5 sm:px-6 lg:px-8">
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
          <div className="min-w-0 lg:col-span-5 lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto">
            <RequestInputPane
              rawText={session.rawText}
              onRawTextChange={(rawText) => {
                setHighlightedSpan(null);
                if (rawText !== session.rawText) {
                  setReingestError(null);
                }
                writeSession({
                  ...session,
                  rawText,
                  activeHistoryId: null,
                  followUpReply:
                    rawText === session.rawText ? session.followUpReply : "",
                  replyDiffs:
                    rawText === session.rawText ? session.replyDiffs : [],
                  replyContradictions:
                    rawText === session.rawText
                      ? session.replyContradictions
                      : [],
                });
              }}
              projectType={session.projectType}
              onSelectSample={handleSelectSample}
              maskPii={session.maskPii}
              isAnalyzing={isAnalyzing}
              isStale={isStale}
              highlightedSpan={highlightedSpan}
              onClearHighlight={() => setHighlightedSpan(null)}
              onAuditRequest={() =>
                void runAnalysis(
                  session.rawText,
                  session.projectType,
                  session.maskPii
                )
              }
            />
          </div>

          <div className="min-w-0 lg:col-span-7">
            <AuditResultsPane
              analysis={session.analysis}
              isAnalyzing={isAnalyzing}
              isStale={isStale}
              errorMessage={errorMessage}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              highlightedSpan={highlightedSpan}
              onSelectQuoteSpan={(span) => setHighlightedSpan(span)}
              onRefreshAudit={() =>
                void runAnalysis(
                  session.rawText,
                  session.projectType,
                  session.maskPii
                )
              }
              onSaveToHistory={handleSaveToHistory}
              isSavedInHistory={Boolean(session.activeHistoryId)}
              briefTabContent={
                session.analysis ? (
                  <EditableBriefTab
                    brief={session.analysis.brief}
                    sourceText={session.auditedText ?? session.rawText}
                    selectedProjectType={session.projectType}
                    deliverables={session.analysis.deliverables}
                    categoryReadiness={session.analysis.categoryReadiness}
                    exclusions={session.analysis.exclusions}
                    followUpReply={session.followUpReply}
                    replyDiffs={session.replyDiffs}
                    replyContradictions={session.replyContradictions}
                    isReingesting={isReingesting}
                    reingestError={reingestError}
                    onBriefChange={handleBriefChange}
                    onDeliverablesChange={handleDeliverablesChange}
                    onFollowUpReplyChange={handleFollowUpReplyChange}
                    onReingestReply={(reply) => void handleReingestReply(reply)}
                    onDiffDecision={handleDiffDecision}
                    onCopySuccess={(label) => showToast(`Copied! ${label}`)}
                  />
                ) : null
              }
              questionsTabContent={
                session.analysis ? (
                  <ClientQuestionsTab
                    questions={session.analysis.questions}
                    brief={session.analysis.brief}
                    deliverables={session.analysis.deliverables}
                    onQuestionsChange={handleQuestionsChange}
                    onCopySuccess={(label) => showToast(`Copied! ${label}`)}
                  />
                ) : null
              }
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-[var(--cg-border)] bg-[var(--cg-surface)]">
        <div className="mx-auto max-w-[1440px] px-4 py-3 text-xs text-[var(--cg-muted)] sm:px-6 lg:px-8">
          Your text stays in your browser (localStorage). Built for the BriefReady Project Brief Review track.
        </div>
      </footer>

      <HistoryDrawer
        open={historyOpen}
        entries={historyEntries}
        activeEntryId={session.activeHistoryId}
        onClose={() => setHistoryOpen(false)}
        onOpenEntry={handleOpenHistoryEntry}
        onDeleteEntry={handleDeleteHistoryEntry}
        onClearHistory={handleClearHistory}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-sm border border-[#162A45] bg-[#162A45] px-4 py-2 font-mono text-xs font-medium text-white shadow-lg dark:border-slate-200 dark:bg-slate-100 dark:text-[#0E1117]"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center font-mono text-xs uppercase tracking-wider text-[var(--cg-muted)]">
          Loading ClauseGap Workspace...
        </div>
      }
    >
      <WorkspaceContent />
    </Suspense>
  );
}
