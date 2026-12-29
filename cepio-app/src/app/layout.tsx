import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CEPIO – Onaylı İkinci El Cep Vitrini",
  description: "Türkiye genelinde onaylı ikinci el telefon, aksesuar ve teknik servis ilan platformu.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="bg-slate-50 text-slate-900 min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}