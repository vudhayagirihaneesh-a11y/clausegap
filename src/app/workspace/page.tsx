"use client";

import { Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import {
  AuditResultsPane,
  type WorkspaceTab,
} from "@/components/AuditResultsPane";
import { HeaderBar } from "@/components/HeaderBar";
import { RequestInputPane } from "@/components/RequestInputPane";
import { SAMPLE_REQUESTS, type SampleRequest } from "@/data/samples";
import { PROJECT_TYPES, type ProjectType } from "@/lib/rubrics";
import type { AnalysisResponse } from "@/types/clausegap";

const STORAGE_KEY = "clausegap.session.v1";

interface StoredSession {
  rawText: string;
  projectType: ProjectType;
  maskPii: boolean;
  analysis: AnalysisResponse | null;
}

const DEFAULT_SESSION: StoredSession = {
  rawText: "",
  projectType: "Auto-detect",
  maskPii: false,
  analysis: null,
};

let cachedRaw: string | null = null;
let cachedSession: StoredSession = DEFAULT_SESSION;
const sessionListeners = new Set<() => void>();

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

function WorkspaceContent() {
  const searchParams = useSearchParams();
  const sampleParam = searchParams.get("sample");

  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSnapshot
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("audit");
  const autoSampleTriggered = useRef(false);

  const runAnalysis = useCallback(
    async (text: string, projType: ProjectType, maskPii: boolean) => {
      if (!text.trim()) {
        return;
      }

      setIsAnalyzing(true);
      setErrorMessage(null);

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
      });
      void runAnalysis(
        oneLineSample.rawText,
        oneLineSample.projectType,
        current.maskPii
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, [sampleParam, runAnalysis]);

  const hasSessionData =
    session.rawText.trim().length > 0 ||
    session.projectType !== "Auto-detect" ||
    session.maskPii ||
    session.analysis !== null;

  const handleSelectSample = (sample: SampleRequest) => {
    setErrorMessage(null);
    writeSession({
      ...session,
      rawText: sample.rawText,
      projectType: sample.projectType,
    });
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
          setActiveTab("audit");
          clearStoredSession();
        }}
        hasSessionData={hasSessionData}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <RequestInputPane
              rawText={session.rawText}
              onRawTextChange={(rawText) =>
                writeSession({ ...session, rawText })
              }
              projectType={session.projectType}
              onSelectSample={handleSelectSample}
              maskPii={session.maskPii}
              isAnalyzing={isAnalyzing}
              onAuditRequest={() =>
                void runAnalysis(
                  session.rawText,
                  session.projectType,
                  session.maskPii
                )
              }
            />
          </div>

          <div className="lg:col-span-7">
            <AuditResultsPane
              analysis={session.analysis}
              isAnalyzing={isAnalyzing}
              errorMessage={errorMessage}
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-[var(--cg-border)] bg-[var(--cg-surface)]">
        <div className="mx-auto max-w-[1440px] px-4 py-3 text-xs text-[var(--cg-muted)] sm:px-6 lg:px-8">
          Your text stays in your browser (localStorage). Built for the BriefReady Project Brief Review track.
        </div>
      </footer>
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
