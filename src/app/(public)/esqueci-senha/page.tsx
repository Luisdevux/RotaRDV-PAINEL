"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthSplitLayout } from "@/components/layout/AuthSplitLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/core/api/api-client";

export default function EsqueciSenhaPage() {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiClient.publicPost("recover", { email: email.trim().toLowerCase(), origem: "web" });
      setSent(true);
      toast.success("Instruções enviadas! Confira seu e-mail.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Erro ao solicitar recuperação.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      footer={
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-medium text-muted-foreground hover:text-foreground hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Voltar para o login
        </Link>
      }
    >
      <div className="space-y-5">
        <div className="space-y-1">
          <h1 className="font-display text-xl font-bold tracking-tight text-foreground">
            Recuperar senha
          </h1>
          <p className="text-sm text-muted-foreground">
            Informe o e-mail da sua conta para receber o link de redefinição.
          </p>
        </div>

        {sent ? (
          <div className="space-y-3 rounded-lg border border-emerald-500/25 bg-emerald-500/8 p-4 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600 dark:text-emerald-400" />
            <p className="font-display text-sm font-semibold text-foreground">
              Verifique sua caixa de entrada
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Se o e-mail <strong className="text-foreground">{email}</strong> estiver cadastrado,
              enviamos um link de redefinição válido por 1 hora.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">
                E-mail cadastrado
              </label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@transportadora.com.br"
                className="h-10"
              />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Enviar link de recuperação
            </Button>
          </form>
        )}
      </div>
    </AuthSplitLayout>
  );
}
