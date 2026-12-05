"use client";

import { useState, useSyncExternalStore } from "react";
import { HeaderBar } from "@/components/HeaderBar";
import { RequestInputPane } from "@/components/RequestInputPane";
import type { SampleRequest } from "@/data/samples";
import { PROJECT_TYPES, type ProjectType } from "@/lib/rubrics";

const STORAGE_KEY = "clausegap.session.v1";

interface StoredSession {
  rawText: string;
  projectType: ProjectType;
  maskPii: boolean;
}

const DEFAULT_SESSION: StoredSession = {
  rawText: "",
  projectType: "Auto-detect",
  maskPii: false,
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

export default function Home() {
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSnapshot
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const hasSessionData =
    session.rawText.trim().length > 0 ||
    session.projectType !== "Auto-detect" ||
    session.maskPii;

  const handleSelectSample = (sample: SampleRequest) => {
    writeSession({
      ...session,
      rawText: sample.rawText,
      projectType: sample.projectType,
    });
  };

  const handleAuditRequest = () => {
    if (!session.rawText.trim() || isAnalyzing) {
      return;
    }
    // Analysis endpoint (/api/analyze) will be connected in Commit #10.
    setIsAnalyzing(true);
    window.setTimeout(() => {
      setIsAnalyzing(false);
    }, 350);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#162A45]">
      <HeaderBar
        projectType={session.projectType}
        onProjectTypeChange={(projectType) =>
          writeSession({ ...session, projectType })
        }
        maskPii={session.maskPii}
        onMaskPiiChange={(maskPii) => writeSession({ ...session, maskPii })}
        onClearSession={() => {
          setIsAnalyzing(false);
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
              onAuditRequest={handleAuditRequest}
            />
          </div>

          <section
            aria-label="Audit output workspace"
            className="rounded-sm border border-[#CBD5E1] bg-[#FFFFFF] p-5 lg:col-span-7"
          >
            <div className="flex min-h-[380px] flex-col items-start justify-center border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#162A45]">
                2. Audit Results
              </p>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-[#475569]">
                Paste a client request and click Audit Request to inspect Confirmed,
                Unclear, and Missing details.
              </p>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#CBD5E1] bg-[#FFFFFF]">
        <div className="mx-auto max-w-[1440px] px-4 py-3 text-xs text-[#475569] sm:px-6 lg:px-8">
          Your text stays in your browser (localStorage). Built for the BriefReady Project Brief Review track.
        </div>
      </footer>
    </div>
  );
}
