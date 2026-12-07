"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/core/api/api-client";

export default function EsqueciSenhaPage() {
  const [email, setEmail] = React.useState("");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [enviado, setEnviado] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMsg("Informe um e-mail válido");
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      await apiClient.publicPost("recover", { email: cleaned, origem: "web" });
      setEnviado(true);
      toast.success("Instruções enviadas para seu e-mail!");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Erro ao solicitar recuperação de senha.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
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
            Recuperar Senha
          </h1>
          <p className="text-muted-foreground text-sm">
            Informe o e-mail corporativo da sua conta para receber as instruções de recuperação.
          </p>
        </div>

        {enviado ? (
          <div className="flex flex-col items-center text-center space-y-4 py-4">
            <div className="h-16 w-16 rounded-full bg-primary/10 border border-primary/30 text-primary flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-foreground">
              Verifique sua caixa de entrada
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Enviamos um e-mail com as instruções para redefinir sua senha. O link expira em 1 hora.
            </p>
            <Button
              asChild
              className="w-full h-11 text-base font-bold mt-4 cursor-pointer active:scale-95 transition-all"
            >
              <Link href="/login">Voltar para o Login</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-sm font-medium leading-none text-foreground cursor-pointer"
              >
                E-mail corporativo
              </label>
              <div className="relative group">
                <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="email@suatransportadora.com.br"
                  className="pl-11 h-11"
                />
              </div>
              {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 text-base font-bold mt-2 cursor-pointer active:scale-95 transition-all"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Enviando instruções...
                </span>
              ) : (
                "Enviar Instruções"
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
    </main>
  );
}
