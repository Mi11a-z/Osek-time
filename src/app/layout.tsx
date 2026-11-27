import type { Metadata } from "next";
import type { ReactNode } from "react";
import { designVariables } from "../config/design";
import { AppSidebar } from "../components/feed/AppSidebar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Osek Time — обсуждают в Казахстане",
  description: "Городские истории, любимые места и разговоры о жизни в Казахстане.",
  icons: { icon: "/osek-icon.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" style={designVariables}>
      <body>
        <div className="flex min-h-screen max-[800px]:pb-[68px]">
          <AppSidebar />
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </body>
    </html>
  );
}
