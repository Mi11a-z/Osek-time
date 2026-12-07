"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { refreshSession, getSessionUser } from "../../data/local-store";
import { sharedApiRequest } from "../../lib/shared-api";

type Theme = "light" | "dark";
type ThemeContextValue = { theme: Theme; toggleTheme: () => void };

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    let cancelled = false;
    void refreshSession().then(async () => {
      const user = getSessionUser();
      if (!user) return;
      const preferences = await sharedApiRequest<{ theme: Theme }>("/api/preferences");
      if (!cancelled) {
        document.documentElement.dataset.theme = preferences.theme;
        setTheme(preferences.theme);
      }
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  function toggleTheme() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    if (getSessionUser()) void sharedApiRequest("/api/preferences", { method: "PATCH", body: JSON.stringify({ theme: next }) }).catch(() => undefined);
  }

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider");
  return value;
}
