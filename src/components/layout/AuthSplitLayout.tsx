"use client";

import * as React from "react";
import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/core/providers/ThemeProvider";
import { cn } from "@/core/utils/cn";

interface AuthSplitLayoutProps {
  children: React.ReactNode;
  maxWidth?: "sm" | "md";
  footer?: React.ReactNode;
}

/**
 * Layout sóbrio e corporativo para telas de autenticação e onboarding.
 * Sem elementos decorativos artificiais: foco total em clareza, marca e credibilidade.
 */
export function AuthSplitLayout({
  children,
  maxWidth = "sm",
  footer,
}: AuthSplitLayoutProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Barra superior limpa */}
      <header className="flex h-16 items-center justify-between border-b bg-card px-5 sm:px-8">
        <Link href="/login" className="inline-flex items-center">
          <BrandLogo size="sm" />
        </Link>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          onClick={toggleTheme}
        >
          {theme === "dark" ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" /> Modo claro
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5" /> Modo escuro
            </>
          )}
        </Button>
      </header>

      {/* Conteúdo centralizado */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6">
        <div className={cn("w-full", maxWidth === "md" ? "max-w-[540px]" : "max-w-[400px]")}>
          <div className="overflow-hidden rounded-xl border bg-card shadow-[0_2px_10px_rgba(15,23,42,0.05)] dark:shadow-none">
            <div className="h-[3px] w-full bg-[#FF851A]" />
            <div className="p-6 sm:p-8">{children}</div>
          </div>
          {footer && <div className="mt-5 text-center text-xs text-muted-foreground">{footer}</div>}
        </div>
      </main>

      {/* Rodapé discreto */}
      <footer className="border-t bg-card/60 px-5 py-4 text-center text-xs text-muted-foreground">
        <span>RotaRDV • Painel Administrativo de Frota e Despesas</span>
      </footer>
    </div>
  );
}
