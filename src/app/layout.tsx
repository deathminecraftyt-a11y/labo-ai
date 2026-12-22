import type { Metadata } from "next";
import ResponsibilityGate from "@/components/lab/ResponsibilityGate";
import "./globals.css";

export const metadata: Metadata = {
  title: "Monde virtuel — laboratoire d'agents IA",
  description: "Laboratoire d'observation d'agents IA open source : tâches, outils MCP, navigateur d'agent.",
  manifest: "/manifest.json",
  themeColor: "#1D4ED8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('theme');var m=window.matchMedia('(prefers-color-scheme: dark)').matches;var d=t?t==='dark':m;document.documentElement.classList.toggle('dark',d);}catch(e){}})();",
          }}
        />
      </head>
      <body className="antialiased">
        <main className="h-screen w-screen overflow-hidden bg-background">
          <ResponsibilityGate>{children}</ResponsibilityGate>
        </main>
      </body>
    </html>
  );
}
