"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Loader2,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { AuthSplitLayout } from "@/components/layout/AuthSplitLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/core/api/api-client";
import { cn } from "@/core/utils/cn";
import {
  cleanCnpj,
  isValidCnpj,
  isValidCpf,
  maskCep,
  maskCnpj,
  maskCpf,
  maskPhone,
  onlyDigits,
  STRONG_PASSWORD_HINT,
  STRONG_PASSWORD_REGEX,
} from "@/core/utils/masks";
import { lookupViaCep } from "@/core/utils/viacep";

export default function CadastroPage() {
  const router = useRouter();
  const [step, setStep] = React.useState<1 | 2>(1);
  const [loading, setLoading] = React.useState(false);
  const [cepLoading, setCepLoading] = React.useState(false);

  const [nomeEmpresa, setNomeEmpresa] = React.useState("");
  const [cnpj, setCnpj] = React.useState("");
  const [emailEmpresa, setEmailEmpresa] = React.useState("");
  const [telefoneEmpresa, setTelefoneEmpresa] = React.useState("");
  const [cep, setCep] = React.useState("");
  const [logradouro, setLogradouro] = React.useState("");
  const [numero, setNumero] = React.useState("");
  const [bairro, setBairro] = React.useState("");
  const [cidade, setCidade] = React.useState("");
  const [estado, setEstado] = React.useState("");

  const [adminNome, setAdminNome] = React.useState("");
  const [adminEmail, setAdminEmail] = React.useState("");
  const [adminCpf, setAdminCpf] = React.useState("");
  const [adminTelefone, setAdminTelefone] = React.useState("");
  const [adminSenha, setAdminSenha] = React.useState("");
  const [adminConfirmar, setAdminConfirmar] = React.useState("");

  const handleCepLookup = async () => {
    const digits = onlyDigits(cep);
    if (digits.length !== 8) {
      toast.error("Informe um CEP com 8 dígitos.");
      return;
    }
    setCepLoading(true);
    const addr = await lookupViaCep(digits);
    setCepLoading(false);
    if (!addr) {
      toast.error("CEP não encontrado.");
      return;
    }
    setLogradouro(addr.logradouro);
    setBairro(addr.bairro);
    setCidade(addr.cidade);
    setEstado(addr.estado);
    toast.success("Endereço preenchido automaticamente.");
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeEmpresa.trim()) {
      toast.error("Informe a razão social da transportadora.");
      return;
    }
    if (!isValidCnpj(cnpj)) {
      toast.error("CNPJ inválido (aceita formato numérico ou alfanumérico RFB).");
      return;
    }
    if (!emailEmpresa.trim().includes("@")) {
      toast.error("Informe um e-mail institucional válido.");
      return;
    }
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminNome.trim() || !adminEmail.trim().includes("@")) {
      toast.error("Informe o nome e e-mail do administrador master.");
      return;
    }
    if (adminCpf.trim() && !isValidCpf(adminCpf)) {
      toast.error("CPF do administrador inválido.");
      return;
    }
    if (!STRONG_PASSWORD_REGEX.test(adminSenha)) {
      toast.error(STRONG_PASSWORD_HINT);
      return;
    }
    if (adminSenha !== adminConfirmar) {
      toast.error("A confirmação de senha não confere.");
      return;
    }

    setLoading(true);
    try {
      await apiClient.publicPost("signup", {
        nome_empresa: nomeEmpresa.trim(),
        cnpj: cleanCnpj(cnpj),
        email_empresa: emailEmpresa.trim().toLowerCase(),
        telefone_empresa: onlyDigits(telefoneEmpresa) || undefined,
        endereco:
          cep || logradouro || cidade
            ? {
                cep: onlyDigits(cep),
                logradouro: logradouro.trim(),
                numero: numero.trim(),
                bairro: bairro.trim(),
                cidade: cidade.trim(),
                estado: estado.trim().toUpperCase(),
              }
            : undefined,
        admin: {
          nome: adminNome.trim(),
          email: adminEmail.trim().toLowerCase(),
          senha: adminSenha,
          ...(adminCpf.trim() ? { cpf: onlyDigits(adminCpf) } : {}),
          ...(adminTelefone.trim() ? { telefone: onlyDigits(adminTelefone) } : {}),
        },
      });
      toast.success("Transportadora cadastrada! Faça login para acessar.");
      router.push("/login");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Erro ao concluir o cadastro.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      maxWidth="md"
      footer={
        <>
          Já possui cadastro?{" "}
          <Link
            href="/login"
            className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            Voltar para o login
          </Link>
        </>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-foreground">
              Cadastrar transportadora
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {step === 1
                ? "Etapa 1 de 2 — Dados cadastrais da matriz"
                : "Etapa 2 de 2 — Conta do administrador principal"}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full",
                step === 1
                  ? "bg-primary text-primary-foreground"
                  : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
              )}
            >
              {step > 1 ? <Check className="h-3.5 w-3.5" /> : "1"}
            </span>
            <span className="h-px w-4 bg-border" />
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full",
                step === 2
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              2
            </span>
          </div>
        </div>

        {step === 1 ? (
          <form onSubmit={handleNext} className="space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-foreground">
                  Razão Social / Nome da Empresa *
                </label>
                <Input
                  required
                  value={nomeEmpresa}
                  onChange={(e) => setNomeEmpresa(e.target.value)}
                  placeholder="Ex: Transportadora Express Ltda"
                  className="h-10"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">CNPJ *</label>
                <Input
                  required
                  value={cnpj}
                  onChange={(e) => setCnpj(maskCnpj(e.target.value))}
                  placeholder="00.000.000/0001-00"
                  className="h-10 font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Telefone</label>
                <Input
                  value={telefoneEmpresa}
                  onChange={(e) => setTelefoneEmpresa(maskPhone(e.target.value))}
                  placeholder="(69) 99999-0000"
                  className="h-10 font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-foreground">
                  E-mail Institucional *
                </label>
                <Input
                  type="email"
                  required
                  value={emailEmpresa}
                  onChange={(e) => setEmailEmpresa(e.target.value)}
                  placeholder="contato@transportadora.com.br"
                  className="h-10"
                />
              </div>
            </div>

            <div className="space-y-2.5 rounded-lg border bg-muted/35 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground/80">
                <Building2 className="h-3.5 w-3.5 text-muted-foreground" /> Endereço (opcional)
              </p>
              <div className="grid gap-2 sm:grid-cols-6">
                <div className="flex gap-1.5 sm:col-span-3">
                  <Input
                    value={cep}
                    onChange={(e) => setCep(maskCep(e.target.value))}
                    placeholder="CEP 00000-000"
                    className="h-8.5 font-mono text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleCepLookup()}
                    disabled={cepLoading}
                  >
                    {cepLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
                <Input
                  value={logradouro}
                  onChange={(e) => setLogradouro(e.target.value)}
                  placeholder="Logradouro"
                  className="h-8.5 text-xs sm:col-span-3"
                />
                <Input
                  value={numero}
                  onChange={(e) => setNumero(e.target.value)}
                  placeholder="Nº"
                  className="h-8.5 text-xs sm:col-span-1"
                />
                <Input
                  value={bairro}
                  onChange={(e) => setBairro(e.target.value)}
                  placeholder="Bairro"
                  className="h-8.5 text-xs sm:col-span-2"
                />
                <Input
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  placeholder="Cidade"
                  className="h-8.5 text-xs sm:col-span-2"
                />
                <Input
                  value={estado}
                  onChange={(e) => setEstado(e.target.value.toUpperCase().slice(0, 2))}
                  placeholder="UF"
                  className="h-8.5 font-mono text-xs uppercase sm:col-span-1"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button type="submit" size="lg">
                Continuar <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-foreground">Nome Completo *</label>
                <Input
                  required
                  value={adminNome}
                  onChange={(e) => setAdminNome(e.target.value)}
                  placeholder="Nome do administrador"
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-foreground">E-mail de Acesso *</label>
                <Input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@transportadora.com.br"
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">CPF (opcional)</label>
                <Input
                  value={adminCpf}
                  onChange={(e) => setAdminCpf(maskCpf(e.target.value))}
                  placeholder="000.000.000-00"
                  className="h-10 font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Telefone</label>
                <Input
                  value={adminTelefone}
                  onChange={(e) => setAdminTelefone(maskPhone(e.target.value))}
                  placeholder="(69) 99999-0000"
                  className="h-10 font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Senha *</label>
                <Input
                  type="password"
                  required
                  value={adminSenha}
                  onChange={(e) => setAdminSenha(e.target.value)}
                  placeholder="Crie uma senha forte"
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Confirmar Senha *</label>
                <Input
                  type="password"
                  required
                  value={adminConfirmar}
                  onChange={(e) => setAdminConfirmar(e.target.value)}
                  placeholder="Repita a senha"
                  className="h-10"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{STRONG_PASSWORD_HINT}</p>

            <div className="flex items-center justify-between pt-1">
              <Button type="button" variant="outline" size="lg" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" /> Voltar
              </Button>
              <Button type="submit" size="lg" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? "Cadastrando..." : "Concluir Cadastro"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </AuthSplitLayout>
  );
}
