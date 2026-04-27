import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "react-hot-toast";
import { SupabaseProviders } from "@/providers/SupabaseProviders";
import { AuthProvider } from "@/providers/AuthProvider";
import { QueryProvider } from "@/providers/QueryProvider";

export const metadata: Metadata = {
  title: "MecanicaPro — Gestão de Oficina",
  description: "Sistema completo para oficinas mecânicas com 4 Agentes de IA",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MecanicaPro",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f59e0b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <SupabaseProviders>
          <AuthProvider>
            <QueryProvider>
              {children}
              <Toaster
                position="top-right"
                toastOptions={{
                  style: { background: "#1e2740", color: "#e2e8f0", border: "1px solid #2d3a5a" },
                }}
              />
            </QueryProvider>
          </AuthProvider>
        </SupabaseProviders>
      </body>
    </html>
  );
}
