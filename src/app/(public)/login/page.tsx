"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getProviders, signIn } from "next-auth/react";
import { Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const ERROR_MESSAGES: Record<string, string> = {
  SessionExpired: "Sua sessão expirou por segurança. Faça login novamente.",
  ContaNaoEncontrada:
    "Conta Google não cadastrada no sistema. Cadastre sua transportadora ou peça acesso ao administrador.",
  GoogleAuthFalhou: "Não foi possível validar sua autenticação com o Google.",
  GoogleTokenAusente: "Token do Google não recebido. Tente novamente.",
  ApiIndisponivel: "Servidor da API RotaRDV temporariamente indisponível.",
  CredentialsSignin: "Falha na autenticação. Verifique suas credenciais e permissões de acesso.",
};

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const [email, setEmail] = React.useState("");
  const [senha, setSenha] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [googleEnabled, setGoogleEnabled] = React.useState(true);
  const [dismissedError, setDismissedError] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    void getProviders().then((p) => {
      if (p && !p.google) setGoogleEnabled(false);
    });
  }, []);

  const urlError = dismissedError ? null : searchParams.get("error");
  const authError = formError || urlError;

  const clearError = () => {
    setFormError(null);
    setDismissedError(true);
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setIsSubmitting(true);
    try {
      const res = await signIn("credentials", {
        redirect: false,
        email: email.trim().toLowerCase(),
        senha,
        callbackUrl,
      });

      if (res?.error) {
        setFormError(res.error);
        toast.error(ERROR_MESSAGES[res.error] || res.error);
        return;
      }

      toast.success("Autenticado com sucesso!");
      router.push(callbackUrl.startsWith("/") ? callbackUrl : "/dashboard");
      router.refresh();
    } catch {
      setFormError("Erro inesperado ao autenticar.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    clearError();
    setGoogleLoading(true);
    try {
      await signIn("google", { callbackUrl: "/dashboard" });
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-md p-8 space-y-8 bg-card rounded-xl shadow-lg border border-border">
        {/* Header com Logo integrado ao Card (padrão original RotaRDV) */}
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
            Bem-vindo ao RotaRDV
          </h1>
          <p className="text-muted-foreground text-sm">
            Painel de gestão de frotas e auditoria de despesas
          </p>
        </div>

        {authError === "MotoristaRestrito" && (
          <div
            role="alert"
            className="p-3.5 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-xs space-y-1"
          >
            <p className="font-bold">Acesso restrito ao aplicativo mobile!</p>
            <p className="leading-relaxed">
              Contas de <strong>Motorista</strong> devem utilizar exclusivamente o{" "}
              <strong>aplicativo móvel RotaRDV</strong> para registrar viagens e despesas. O painel
              web é restrito a Gestores e Administradores.
            </p>
          </div>
        )}

        {authError && authError !== "MotoristaRestrito" && (
          <div
            role="alert"
            className="p-3 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-xs font-medium"
          >
            {ERROR_MESSAGES[authError] || authError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-sm font-medium leading-none text-foreground cursor-pointer"
            >
              E-mail corporativo
            </label>
            <div className="relative group">
              <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@suatransportadora.com.br"
                className="pl-11 h-11"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-senha"
                className="text-sm font-medium leading-none text-foreground cursor-pointer"
              >
                Senha
              </label>
              <Link
                href="/esqueci-senha"
                className="text-xs font-bold text-primary hover:underline cursor-pointer"
              >
                Esqueceu a senha?
              </Link>
            </div>
            <div className="relative group">
              <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <Input
                id="login-senha"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="••••••••"
                className="pl-11 pr-12 h-11"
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
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-11 text-base font-bold mt-2 cursor-pointer active:scale-95 transition-all"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Entrando...
              </span>
            ) : (
              "Entrar na Conta"
            )}
          </Button>
        </form>

        {googleEnabled && (
          <>
            <div className="relative flex items-center justify-center py-2">
              <div className="border-t border-border w-full" />
              <span className="absolute bg-card px-3 text-xs font-semibold text-muted-foreground">
                OU CONTINUE COM
              </span>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={() => void handleGoogleLogin()}
              disabled={googleLoading || isSubmitting}
              className="w-full h-11 text-base flex items-center justify-center gap-3 font-medium border-border hover:bg-muted/50 transition-all cursor-pointer active:scale-95"
            >
              {googleLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-1 .67-2.28 1.07-3.71 1.07-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.11c-.22-.66-.35-1.36-.35-2.11s.13-1.45.35-2.11V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.83z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.83c.87-2.6 3.3-4.51 6.16-4.51z"
                    fill="#EA4335"
                  />
                </svg>
              )}
              Continuar com Google
            </Button>
          </>
        )}

        <p className="text-center text-sm text-muted-foreground mt-8">
          É uma nova transportadora?{" "}
          <Link href="/cadastro" className="text-primary font-bold hover:underline cursor-pointer">
            Cadastre sua empresa
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
          <div className="p-8 text-center text-muted-foreground">Carregando...</div>
        </main>
      }
    >
      <LoginContent />
    </React.Suspense>
  );
}
