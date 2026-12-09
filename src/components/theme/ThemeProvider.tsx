"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { sharedApiRequest } from "../../lib/shared-api";

type Theme = "light" | "dark" | "new-year";
type ThemeContextValue = { theme: Theme; toggleTheme: () => void };

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    let cancelled = false;
    void sharedApiRequest<{ theme: Theme }>("/api/preferences").then((preferences) => {
      if (!cancelled) {
        document.documentElement.dataset.theme = preferences.theme;
        setTheme(preferences.theme);
      }
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  function toggleTheme() {
    const next: Theme = theme === "light" ? "dark" : theme === "dark" ? "new-year" : "light";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    void sharedApiRequest("/api/preferences", { method: "PATCH", body: JSON.stringify({ theme: next }) }).catch(() => undefined);
  }

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>
    {children}
    {theme === "new-year" && <div className="new-year-decoration" aria-hidden="true">
      <svg className="new-year-lights" viewBox="0 0 1440 48" preserveAspectRatio="none">
        <path d="M0 7 Q36 34 72 7 T144 7 T216 7 T288 7 T360 7 T432 7 T504 7 T576 7 T648 7 T720 7 T792 7 T864 7 T936 7 T1008 7 T1080 7 T1152 7 T1224 7 T1296 7 T1368 7 T1440 7" />
        {Array.from({ length: 21 }, (_, index) => {
          const x = index * 72;
          const y = index % 2 === 0 ? 10 : 25;
          const colors = ["#ff526f", "#ffd166", "#69d88c", "#70b7ff"];
          return <circle key={x} cx={x} cy={y} r="5.5" fill={colors[index % colors.length]} className="new-year-bulb" style={{ animationDelay: `${(index % 5) * -0.35}s` }} />;
        })}
      </svg>
      <div className="new-year-snow" />
    </div>}
  </ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider");
  return value;
}
