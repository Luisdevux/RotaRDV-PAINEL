"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { ApiClientError } from "@/core/api/api-client";
import { cn } from "@/core/utils/cn";
import { Button } from "./button";

interface QueryErrorCardProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  className?: string;
}

export function QueryErrorCard({
  error,
  title = "Falha ao carregar dados",
  onRetry,
  isRetrying = false,
  className,
}: QueryErrorCardProps) {
  const message =
    error instanceof ApiClientError
      ? error.message
      : error instanceof Error
        ? error.message
        : "Ocorreu um erro inesperado ao consultar o servidor.";

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-xs sm:flex-row sm:items-center",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <div className="space-y-0.5">
          <p className="font-semibold text-foreground">{title}</p>
          <p className="text-muted-foreground">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} disabled={isRetrying} className="shrink-0">
          <RefreshCw className={cn("h-3.5 w-3.5", isRetrying && "animate-spin")} />
          Tentar novamente
        </Button>
      )}
    </div>
  );
}
