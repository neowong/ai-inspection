import { useState, useEffect, useCallback } from "react";

export type Theme = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "theme";
const VALID_THEMES: readonly Theme[] = ["light", "dark", "system"];

function readStoredTheme(): Theme {
  const raw = localStorage.getItem(STORAGE_KEY) as Theme | null;
  return raw && VALID_THEMES.includes(raw) ? raw : "system";
}

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveTheme(theme: Theme): ResolvedTheme {
  return theme === "system" ? getSystemTheme() : theme;
}

function applyTheme(theme: Theme): ResolvedTheme {
  const resolved = resolveTheme(theme);
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  root.style.backgroundColor = "";
  return resolved;
}

let currentTheme: Theme = readStoredTheme();
let currentResolved: ResolvedTheme = resolveTheme(currentTheme);
const listeners = new Set<() => void>();
let mediaListening = false;

function notifyListeners() {
  listeners.forEach(fn => fn());
}

function ensureSystemListener() {
  if (mediaListening || typeof window === "undefined") return;
  mediaListening = true;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", () => {
    if (currentTheme === "system") {
      currentResolved = applyTheme("system");
      notifyListeners();
    }
  });
}

/** Initialize theme before render to prevent flash of wrong theme */
export function initTheme() {
  currentTheme = readStoredTheme();
  currentResolved = applyTheme(currentTheme);
  ensureSystemListener();
}

export function useTheme() {
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    ensureSystemListener();
    currentResolved = applyTheme(currentTheme);
    const onUpdate = () => forceUpdate(v => v + 1);
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const setTheme = useCallback((t: Theme) => {
    currentTheme = t;
    localStorage.setItem(STORAGE_KEY, t);
    currentResolved = applyTheme(t);
    notifyListeners();
  }, []);

  const cycleTheme = useCallback(() => {
    const next: Theme = currentTheme === "light" ? "dark" : currentTheme === "dark" ? "system" : "light";
    setTheme(next);
  }, [setTheme]);

  return {
    theme: currentTheme,
    resolvedTheme: currentResolved,
    setTheme,
    cycleTheme,
  };
}
