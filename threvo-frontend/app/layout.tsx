import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import StoreProvider from "./StoreProvider";
import AuthProvider from "./(auth)/AuthProvider";
import { THEME_SCRIPT } from "@/lib/theme";
import { API_ROUTES } from "@/lib/api";
import { fetchFromBackend } from "@/lib/serverFetch";
import type { ApiResponse } from "@/lib/types";
import type { User } from "@/lib/features/userSlice";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  // Absolute base for the opengraph/twitter images; set NEXT_PUBLIC_APP_URL in production.
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: { default: "Threvo", template: "%s · Threvo" },
  description: "Ask your company's policies. Cited answers, private to your workspace.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const session = await fetchFromBackend<ApiResponse<{ user: User }>>(API_ROUTES.auth.me);
  const user = session?.data?.user ?? null;
  return (
    // suppressHydrationWarning: THEME_SCRIPT stamps data-theme / data-palette before React hydrates.
    <html lang="en" suppressHydrationWarning className={`${geist.variable} ${geistMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <StoreProvider user={user}>
          <AuthProvider hasSession={!!user}>{children}</AuthProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
