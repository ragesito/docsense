import type { Metadata } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "DocSense — Document intelligence",
  description:
    "Upload an invoice, AI extracts the data, reconciles it against a catalog and flags anomalies.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-base-950 text-gray-200 antialiased">
        <I18nProvider>
          {/* Glow superior */}
          <div className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-grid-fade" />

          <Header />

          <main className="relative z-10 mx-auto max-w-7xl px-6 py-8">
            {children}
          </main>

          <footer className="mx-auto max-w-7xl px-6 py-10 text-center text-xs text-gray-600">
            DocSense · FastAPI + Next.js · PostgreSQL + MongoDB
          </footer>
        </I18nProvider>
      </body>
    </html>
  );
}
