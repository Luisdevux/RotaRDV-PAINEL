"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Lock,
  Mail,
  Phone,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/core/api/api-client";
import { cn } from "@/core/utils/cn";
import {
  cleanCnpj,
  isValidCnpj,
  isValidCpf,
  maskCnpj,
  maskCpf,
  maskPhone,
  onlyDigits,
  STRONG_PASSWORD_HINT,
  STRONG_PASSWORD_REGEX,
} from "@/core/utils/masks";

function CadastroContent() {
  const router = useRouter();
  const [step, setStep] = React.useState<1 | 2>(1);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);

  // Etapa 1: Transportadora
  const [nomeEmpresa, setNomeEmpresa] = React.useState("");
  const [cnpj, setCnpj] = React.useState("");
  const [telefoneEmpresa, setTelefoneEmpresa] = React.useState("");
  const [emailEmpresa, setEmailEmpresa] = React.useState("");

  // Etapa 2: Administrador Master
  const [nome, setNome] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [cpf, setCpf] = React.useState("");
  const [telefone, setTelefone] = React.useState("");
  const [senha, setSenha] = React.useState("");
  const [confirmarSenha, setConfirmarSenha] = React.useState("");

  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const clearFieldError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateStep1 = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (nomeEmpresa.trim().length < 2) {
      nextErrors.nome_empresa = "Nome da empresa é obrigatório";
    }
    if (!cnpj.trim() || !isValidCnpj(cnpj)) {
      nextErrors.cnpj = "CNPJ inválido (numérico ou alfanumérico)";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEmpresa.trim())) {
      nextErrors.email_empresa = "E-mail corporativo inválido";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const nextStep = () => {
    if (validateStep1()) setStep(2);
  };

  const prevStep = () => setStep(1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      nextStep();
      return;
    }

    const nextErrors: Record<string, string> = {};
    if (nome.trim().length < 2) {
      nextErrors.nome = "Nome do administrador é obrigatório";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "E-mail do administrador inválido";
    }
    if (cpf.trim() && !isValidCpf(cpf)) {
      nextErrors.cpf = "CPF inválido";
    }
    if (!STRONG_PASSWORD_REGEX.test(senha)) {
      nextErrors.senha = STRONG_PASSWORD_HINT;
    }
    if (senha !== confirmarSenha) {
      nextErrors.confirmarSenha = "As senhas não coincidem";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      await apiClient.publicPost("signup", {
        nome_empresa: nomeEmpresa.trim(),
        cnpj: cleanCnpj(cnpj),
        email_empresa: emailEmpresa.trim().toLowerCase(),
        telefone_empresa: onlyDigits(telefoneEmpresa) || undefined,
        admin: {
          nome: nome.trim(),
          email: email.trim().toLowerCase(),
          senha,
          ...(onlyDigits(cpf) ? { cpf: onlyDigits(cpf) } : {}),
          ...(onlyDigits(telefone) ? { telefone: onlyDigits(telefone) } : {}),
        },
      });
      toast.success("Transportadora e Administrador Master cadastrados! Faça login para acessar.");
      router.push("/login");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Erro ao concluir o cadastro.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-lg p-8 space-y-6 bg-card rounded-xl shadow-lg border border-border">
      {/* Header com Logo no topo (padrão original RotaRDV) */}
      <div className="flex flex-col items-center text-center space-y-3">
        <div className="relative h-16 w-16 overflow-hidden rounded-2xl border border-border shadow-sm bg-muted/20 mb-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/rotardv-icone.png"
            alt="RotaRDV Logo"
            className="h-full w-full object-cover"
          />
        </div>
        <h1 className="font-display text-3xl font-bold text-foreground tracking-tight">
          Crie sua Conta
        </h1>
        <p className="text-muted-foreground text-sm">
          Cadastre sua transportadora e acesse a plataforma RotaRDV
        </p>
      </div>

      {/* Stepper simples em pílulas */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setStep(1)}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer",
            step === 1
              ? "bg-primary text-primary-foreground border-primary shadow-sm"
              : "bg-muted/40 text-muted-foreground border-border hover:bg-muted",
          )}
        >
          <span>1. Transportadora</span>
        </button>
        <button
          type="button"
          onClick={nextStep}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer",
            step === 2
              ? "bg-primary text-primary-foreground border-primary shadow-sm"
              : "bg-muted/40 text-muted-foreground border-border hover:bg-muted",
          )}
        >
          <span>2. Administrador</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* ETAPA 1: DADOS DA EMPRESA */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="nome_empresa"
                className="block text-sm font-medium leading-none text-foreground cursor-pointer"
              >
                Razão Social / Nome da Transportadora
              </label>
              <div className="relative group">
                <Building2 className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                  id="nome_empresa"
                  placeholder="Ex: TransLogística Rodoviária LTDA"
                  className="pl-11 h-11"
                  maxLength={100}
                  value={nomeEmpresa}
                  onChange={(e) => {
                    setNomeEmpresa(e.target.value);
                    clearFieldError("nome_empresa");
                  }}
                />
              </div>
              {errors.nome_empresa && (
                <p className="text-xs text-destructive">{errors.nome_empresa}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="cnpj"
                  className="block text-sm font-medium leading-none text-foreground cursor-pointer"
                >
                  CNPJ
                </label>
                <div className="relative group">
                  <FileText className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="cnpj"
                    placeholder="00.000.000/0000-00"
                    className="pl-11 h-11"
                    maxLength={18}
                    value={cnpj}
                    onChange={(e) => {
                      setCnpj(maskCnpj(e.target.value));
                      clearFieldError("cnpj");
                    }}
                  />
                </div>
                {errors.cnpj && <p className="text-xs text-destructive">{errors.cnpj}</p>}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="telefone_empresa"
                  className="block text-sm font-medium leading-none text-foreground cursor-pointer"
                >
                  Telefone Comercial (opcional)
                </label>
                <div className="relative group">
                  <Phone className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="telefone_empresa"
                    placeholder="(00) 00000-0000"
                    className="pl-11 h-11"
                    maxLength={15}
                    value={telefoneEmpresa}
                    onChange={(e) => setTelefoneEmpresa(maskPhone(e.target.value))}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="email_empresa"
                className="block text-sm font-medium leading-none text-foreground cursor-pointer"
              >
                E-mail Corporativo
              </label>
              <div className="relative group">
                <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                  id="email_empresa"
                  type="email"
                  placeholder="contato@transportadora.com.br"
                  className="pl-11 h-11"
                  value={emailEmpresa}
                  onChange={(e) => {
                    setEmailEmpresa(e.target.value);
                    clearFieldError("email_empresa");
                  }}
                />
              </div>
              {errors.email_empresa && (
                <p className="text-xs text-destructive">{errors.email_empresa}</p>
              )}
            </div>

            <Button
              type="button"
              onClick={nextStep}
              className="w-full h-11 text-base font-bold mt-2 cursor-pointer active:scale-95 transition-all"
            >
              Continuar
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        )}

        {/* ETAPA 2: DADOS DO ADMINISTRADOR MASTER */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="nome"
                className="block text-sm font-medium leading-none text-foreground cursor-pointer"
              >
                Nome Completo do Administrador
              </label>
              <div className="relative group">
                <User className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                  id="nome"
                  placeholder="Ex: Carlos Silva"
                  className="pl-11 h-11"
                  value={nome}
                  onChange={(e) => {
                    setNome(e.target.value);
                    clearFieldError("nome");
                  }}
                />
              </div>
              {errors.nome && <p className="text-xs text-destructive">{errors.nome}</p>}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-sm font-medium leading-none text-foreground cursor-pointer"
              >
                E-mail de Acesso
              </label>
              <div className="relative group">
                <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                  id="email"
                  type="email"
                  placeholder="carlos@transportadora.com.br"
                  className="pl-11 h-11"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError("email");
                  }}
                />
              </div>
              {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="cpf"
                  className="block text-sm font-medium leading-none text-foreground cursor-pointer"
                >
                  CPF (opcional)
                </label>
                <div className="relative group">
                  <FileText className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="cpf"
                    placeholder="000.000.000-00"
                    className="pl-11 h-11"
                    maxLength={14}
                    value={cpf}
                    onChange={(e) => {
                      setCpf(maskCpf(e.target.value));
                      clearFieldError("cpf");
                    }}
                  />
                </div>
                {errors.cpf && <p className="text-xs text-destructive">{errors.cpf}</p>}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="telefone"
                  className="block text-sm font-medium leading-none text-foreground cursor-pointer"
                >
                  WhatsApp / Celular (opcional)
                </label>
                <div className="relative group">
                  <Phone className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="telefone"
                    placeholder="(00) 00000-0000"
                    className="pl-11 h-11"
                    maxLength={15}
                    value={telefone}
                    onChange={(e) => setTelefone(maskPhone(e.target.value))}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="senha"
                  className="block text-sm font-medium leading-none text-foreground cursor-pointer"
                >
                  Senha
                </label>
                <div className="relative group">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="senha"
                    type={showPassword ? "text" : "password"}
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
                  Confirmar Senha
                </label>
                <div className="relative group">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="confirmarSenha"
                    type={showConfirmPassword ? "text" : "password"}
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
                    {showConfirmPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
                {errors.confirmarSenha && (
                  <p className="text-xs text-destructive">{errors.confirmarSenha}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={prevStep}
                className="w-1/3 h-11 text-sm font-bold border-border hover:bg-muted/50 cursor-pointer active:scale-95 transition-all"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Voltar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-2/3 h-11 text-base font-bold cursor-pointer active:scale-95 transition-all"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Criando conta...
                  </span>
                ) : (
                  "Finalizar Cadastro"
                )}
              </Button>
            </div>
          </div>
        )}
      </form>

      <p className="text-center text-sm text-muted-foreground pt-2">
        Já tem uma conta?{" "}
        <Link href="/login" className="text-primary font-bold hover:underline cursor-pointer">
          Faça login
        </Link>
      </p>
    </div>
  );
}

export default function CadastroPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <React.Suspense
        fallback={<div className="p-8 text-center text-muted-foreground">Carregando...</div>}
      >
        <CadastroContent />
      </React.Suspense>
    </main>
  );
}
