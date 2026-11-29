import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bolke Handover — Voice-First Shift Handover Platform",
  description:
    "AI-powered multilingual voice-first shift handover platform for Indian factories, hospitals, warehouses, and hospitality operations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#090D16] font-sans text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
