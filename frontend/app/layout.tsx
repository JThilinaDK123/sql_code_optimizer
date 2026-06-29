import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI SQL Optimizer Workspace",
  description:
    "AI-powered PostgreSQL query optimization. Never connects to your database.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ink text-text antialiased">
        {children}
      </body>
    </html>
  );
}
