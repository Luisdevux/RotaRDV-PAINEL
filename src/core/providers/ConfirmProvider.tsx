"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export interface ConfirmOptions {
  title?: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  requireTypedText?: string;
}

type ConfirmFn = (options: string | ConfirmOptions) => Promise<boolean>;

const ConfirmContext = React.createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<{
    open: boolean;
    options: ConfirmOptions;
    resolve: ((value: boolean) => void) | null;
  }>({
    open: false,
    options: { description: "" },
    resolve: null,
  });

  const [typed, setTyped] = React.useState("");

  const resolveRef = React.useRef<((value: boolean) => void) | null>(null);
  resolveRef.current = state.resolve;

  React.useEffect(() => {
    return () => {
      resolveRef.current?.(false);
    };
  }, []);

  const confirm = React.useCallback<ConfirmFn>((raw) => {
    const options: ConfirmOptions = typeof raw === "string" ? { description: raw } : raw;
    setTyped("");
    return new Promise<boolean>((resolve) => {
      setState({ open: true, options, resolve });
    });
  }, []);

  const handleClose = (accepted: boolean) => {
    const resolver = state.resolve;
    setState((prev) => ({ ...prev, open: false, resolve: null }));
    setTyped("");
    resolver?.(accepted);
  };

  const { options } = state;
  const requiresTyping = Boolean(options.requireTypedText);
  const canConfirm = !requiresTyping || typed.trim() === options.requireTypedText;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={state.open}
        onOpenChange={(open) => {
          if (!open) handleClose(false);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {options.variant === "destructive" && (
                <AlertTriangle className="h-4 w-4 text-rose-500" />
              )}
              {options.title || "Confirmar ação"}
            </DialogTitle>
            <DialogDescription className="pt-1 leading-relaxed text-muted-foreground">
              {options.description}
            </DialogDescription>
          </DialogHeader>

          {requiresTyping && (
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">
                Digite <code className="rounded bg-muted px-1.5 py-0.5 font-mono font-semibold text-foreground">{options.requireTypedText}</code> para confirmar:
              </p>
              <Input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={options.requireTypedText}
                className="font-mono text-xs"
                autoFocus
              />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => handleClose(false)}>
              {options.cancelLabel || "Cancelar"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={options.variant === "destructive" ? "destructive" : "default"}
              disabled={!canConfirm}
              onClick={() => handleClose(true)}
            >
              {options.confirmLabel || "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = React.useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm deve ser usado dentro de ConfirmProvider.");
  return ctx;
}
