import type { Metadata } from "next";
import type { ReactNode } from "react";
import { designVariables } from "../config/design";
import { ThemeProvider } from "../components/theme/ThemeProvider";
import { LegacyBrowserDataCleanup } from "../components/data/LegacyBrowserDataCleanup";
import "./globals.css";

export const metadata: Metadata = {
  title: "Osek Time — обсуждают в Казахстане",
  description: "Городские истории, любимые места и разговоры о жизни в Казахстане.",
  icons: { icon: "/osek-icon.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" style={designVariables}>
      <body><LegacyBrowserDataCleanup /><ThemeProvider>{children}</ThemeProvider></body>
    </html>
  );
}
