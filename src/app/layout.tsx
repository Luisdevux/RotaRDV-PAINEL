import type { Metadata } from "next";
import { JetBrains_Mono, Lexend } from "next/font/google";
import { Providers } from "@/core/providers/Providers";
import "./globals.css";

const lexend = Lexend({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-lexend",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RotaRDV — Gestão Inteligente de Frota e Despesas de Viagens",
  description:
    "Plataforma corporativa de gestão de despesas rodoviárias, eficiência de frota, abastecimentos e auditoria fiscal.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${lexend.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
