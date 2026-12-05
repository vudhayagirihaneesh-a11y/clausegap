"use client";

import { useSyncExternalStore } from "react";
import { HeaderBar } from "@/components/HeaderBar";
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

  const hasSessionData =
    session.rawText.trim().length > 0 ||
    session.projectType !== "Auto-detect" ||
    session.maskPii;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#162A45]">
      <HeaderBar
        projectType={session.projectType}
        onProjectTypeChange={(projectType) =>
          writeSession({ ...session, projectType })
        }
        maskPii={session.maskPii}
        onMaskPiiChange={(maskPii) => writeSession({ ...session, maskPii })}
        onClearSession={clearStoredSession}
        hasSessionData={hasSessionData}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <section
            aria-label="Client request workspace"
            className="rounded-sm border border-[#CBD5E1] bg-[#FFFFFF] p-5 lg:col-span-5"
          >
            <div className="flex flex-col gap-2">
              <h1 className="text-sm font-semibold uppercase tracking-wider text-[#162A45]">
                Client Request Input
              </h1>
              <p className="text-sm text-[#475569]">
                Input pane initializing — raw client message editor will mount here.
              </p>
            </div>
          </section>

          <section
            aria-label="Audit output workspace"
            className="rounded-sm border border-[#CBD5E1] bg-[#FFFFFF] p-5 lg:col-span-7"
          >
            <div className="flex min-h-[320px] flex-col items-start justify-center border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#162A45]">
                Audit Workspace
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
