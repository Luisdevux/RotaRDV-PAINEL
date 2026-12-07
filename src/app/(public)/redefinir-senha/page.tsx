"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthSplitLayout } from "@/components/layout/AuthSplitLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/core/api/api-client";
import { STRONG_PASSWORD_HINT, STRONG_PASSWORD_REGEX } from "@/core/utils/masks";

function RedefinirSenhaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = React.useState(searchParams.get("token") ?? "");
  const [senha, setSenha] = React.useState("");
  const [confirmar, setConfirmar] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      toast.error("Informe o token de recuperação recebido por e-mail.");
      return;
    }
    if (!STRONG_PASSWORD_REGEX.test(senha)) {
      toast.error(STRONG_PASSWORD_HINT);
      return;
    }
    if (senha !== confirmar) {
      toast.error("As senhas não conferem.");
      return;
    }

    setLoading(true);
    try {
      await apiClient.publicPatch("password/reset", { senha }, { token: token.trim() });
      toast.success("Senha atualizada! Faça login com a nova senha.");
      router.push("/login");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Erro ao redefinir senha.");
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
            Redefinir senha
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">{STRONG_PASSWORD_HINT}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-foreground">
              Token de recuperação
            </label>
            <Input
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Cole o token recebido por e-mail"
              className="h-10 font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-foreground">Nova senha</label>
            <Input
              type="password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Digite a nova senha"
              className="h-10"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-foreground">
              Confirmar nova senha
            </label>
            <Input
              type="password"
              required
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
              placeholder="Repita a nova senha"
              className="h-10"
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar nova senha
          </Button>
        </form>
      </div>
    </AuthSplitLayout>
  );
}

export default function RedefinirSenhaPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RedefinirSenhaContent />
    </React.Suspense>
  );
}
