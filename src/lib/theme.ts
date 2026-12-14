"use client";

import { useEffect, useSyncExternalStore } from "react";

export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "clausegap.theme.v1";
const themeListeners = new Set<() => void>();

let cachedThemeRaw: string | null | undefined;
let cachedTheme: ThemeMode = "light";

function parseTheme(raw: string | null): ThemeMode {
  return raw === "dark" ? "dark" : "light";
}

function getThemeSnapshot(): ThemeMode {
  if (typeof window === "undefined") {
    return "light";
  }
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === cachedThemeRaw) {
      return cachedTheme;
    }
    cachedThemeRaw = raw;
    cachedTheme = parseTheme(raw);
    return cachedTheme;
  } catch {
    return cachedTheme;
  }
}

function getServerThemeSnapshot(): ThemeMode {
  return "light";
}

function syncDocumentTheme(mode: ThemeMode) {
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", mode === "dark");
  }
}

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      themeListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      syncDocumentTheme(getThemeSnapshot());
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setThemeMode(mode: ThemeMode) {
  cachedThemeRaw = mode;
  cachedTheme = mode;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors in restricted environments.
    }
    syncDocumentTheme(mode);
  }
  themeListeners.forEach((listener) => listener());
}

export function useThemeMode(): [ThemeMode, (mode: ThemeMode) => void] {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  useEffect(() => {
    syncDocumentTheme(theme);
  }, [theme]);

  return [theme, setThemeMode];
}
