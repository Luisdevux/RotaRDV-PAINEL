"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/core/api/api-client";
import { STRONG_PASSWORD_HINT, STRONG_PASSWORD_REGEX } from "@/core/utils/masks";

function RedefinirSenhaContent() {
  const searchParams = useSearchParams();
  const [token, setToken] = React.useState(searchParams.get("token") ?? "");
  const [senha, setSenha] = React.useState("");
  const [confirmarSenha, setConfirmarSenha] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [sucesso, setSucesso] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const clearFieldError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!token.trim()) {
      nextErrors.token = "Informe o token de recuperação enviado por e-mail";
    }
    if (!STRONG_PASSWORD_REGEX.test(senha)) {
      nextErrors.senha = STRONG_PASSWORD_HINT;
    }
    if (senha !== confirmarSenha) {
      nextErrors.confirmarSenha = "As senhas não coincidem";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      await apiClient.publicPatch("password/reset", { senha }, { token: token.trim() });
      setSucesso(true);
      toast.success("Senha redefinida com sucesso!");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Código inválido ou expirado.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md p-8 space-y-8 bg-card rounded-xl shadow-lg border border-border">
      {/* Header integrado ao Card (padrão original RotaRDV) */}
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="relative h-20 w-20 overflow-hidden rounded-2xl border border-border shadow-sm bg-muted/20 mb-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/rotardv-icone.png"
            alt="RotaRDV Logo"
            className="h-full w-full object-cover"
          />
        </div>
        <h1 className="font-display text-3xl font-bold text-foreground tracking-tight">
          Nova Senha
        </h1>
        <p className="text-muted-foreground text-sm">
          Informe o token de recuperação recebido por e-mail e crie uma nova senha
        </p>
      </div>

      {sucesso ? (
        <div className="flex flex-col items-center text-center space-y-4 py-4">
          <div className="h-16 w-16 rounded-full bg-primary/10 border border-primary/30 text-primary flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="font-display text-xl font-bold text-foreground">
            Senha atualizada com sucesso!
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Sua nova senha foi salva. Você já pode fazer login normalmente na plataforma.
          </p>
          <Button
            asChild
            className="w-full h-11 text-base font-bold mt-4 cursor-pointer active:scale-95 transition-all"
          >
            <Link href="/login">Ir para o Login</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label
              htmlFor="token"
              className="block text-sm font-medium leading-none text-foreground cursor-pointer"
            >
              Token de recuperação
            </label>
            <div className="relative group">
              <KeyRound className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <Input
                id="token"
                type="text"
                placeholder="Cole ou digite o token de recuperação"
                className="pl-11 h-11 text-xs"
                value={token}
                onChange={(e) => {
                  setToken(e.target.value);
                  clearFieldError("token");
                }}
              />
            </div>
            {errors.token && <p className="text-xs text-destructive">{errors.token}</p>}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="senha"
              className="block text-sm font-medium leading-none text-foreground cursor-pointer"
            >
              Nova Senha
            </label>
            <div className="relative group">
              <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <Input
                id="senha"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="••••••••"
                className="pl-11 pr-12 h-11"
                value={senha}
                onChange={(e) => {
                  setSenha(e.target.value);
                  clearFieldError("senha");
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                tabIndex={-1}
                aria-label={showPassword ? "Ocultar senha" : "Ver senha"}
                title={showPassword ? "Ocultar senha" : "Ver senha"}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {errors.senha && <p className="text-xs text-destructive">{errors.senha}</p>}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="confirmarSenha"
              className="block text-sm font-medium leading-none text-foreground cursor-pointer"
            >
              Confirmar Nova Senha
            </label>
            <div className="relative group">
              <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <Input
                id="confirmarSenha"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="••••••••"
                className="pl-11 pr-12 h-11"
                value={confirmarSenha}
                onChange={(e) => {
                  setConfirmarSenha(e.target.value);
                  clearFieldError("confirmarSenha");
                }}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                tabIndex={-1}
                aria-label={showConfirmPassword ? "Ocultar senha" : "Ver senha"}
                title={showConfirmPassword ? "Ocultar senha" : "Ver senha"}
              >
                {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {errors.confirmarSenha && (
              <p className="text-xs text-destructive">{errors.confirmarSenha}</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 text-base font-bold mt-2 cursor-pointer active:scale-95 transition-all"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Atualizando senha...
              </span>
            ) : (
              "Redefinir Senha"
            )}
          </Button>
        </form>
      )}

      <div className="pt-2 text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-2 text-sm font-bold text-muted-foreground hover:text-primary transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para o login
        </Link>
      </div>
    </div>
  );
}

export default function RedefinirSenhaPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <React.Suspense
        fallback={<div className="p-8 text-center text-muted-foreground">Carregando...</div>}
      >
        <RedefinirSenhaContent />
      </React.Suspense>
    </main>
  );
}
