"use client";

import * as React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  override state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const msg = this.state.error?.message ?? "";
    const isChunkError = /ChunkLoadError|Failed to fetch dynamically imported module|Loading chunk/i.test(msg);

    return (
      <div className="mx-auto my-12 max-w-lg rounded-xl border border-destructive/40 bg-card p-6 text-center shadow-xs">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold">
          {isChunkError ? "Nova versão disponível" : "Algo deu errado nesta tela"}
        </h2>
        <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
          {isChunkError
            ? "O painel foi atualizado enquanto você navegava. Recarregue a página para aplicar a nova versão."
            : msg || "Ocorreu um erro inesperado ao renderizar este módulo."}
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => this.setState({ hasError: false, error: null })}
          >
            Tentar novamente
          </Button>
          <Button size="sm" onClick={() => window.location.reload()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Recarregar página
          </Button>
        </div>
      </div>
    );
  }
}
