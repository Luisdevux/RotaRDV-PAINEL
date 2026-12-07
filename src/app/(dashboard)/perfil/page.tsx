"use client";

import * as React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { KeyRound, Loader2, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { UserAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { QueryErrorCard } from "@/components/ui/query-error-card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiClientError } from "@/core/api/api-client";
import { useConfirm } from "@/core/providers/ConfirmProvider";
import { queryKeys } from "@/core/query/query-client";
import { ROLE_LABELS } from "@/core/utils/format";
import {
  isValidCpf,
  maskCpf,
  maskPhone,
  onlyDigits,
  STRONG_PASSWORD_HINT,
  STRONG_PASSWORD_REGEX,
} from "@/core/utils/masks";
import type { Usuario } from "@/types/domain";

export default function PerfilPage() {
  const { data: session, update: updateSession } = useSession();
  const confirm = useConfirm();
  const userId = session?.user?.id;
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  const profileQuery = useQuery({
    queryKey: queryKeys.perfil.me(userId ?? ""),
    queryFn: () => apiClient.get<Usuario>(`usuarios/${userId}`),
    enabled: Boolean(userId),
  });

  const [nome, setNome] = React.useState("");
  const [cpf, setCpf] = React.useState("");
  const [cnh, setCnh] = React.useState("");
  const [telefone, setTelefone] = React.useState("");

  // Alterar Senha
  const [senhaAtual, setSenhaAtual] = React.useState("");
  const [novaSenha, setNovaSenha] = React.useState("");
  const [confirmarSenha, setConfirmarSenha] = React.useState("");

  React.useEffect(() => {
    const u = profileQuery.data;
    if (!u) return;
    setNome(u.nome || "");
    setCpf(u.cpf ? maskCpf(u.cpf) : "");
    setCnh(u.cnh || "");
    setTelefone(u.telefone ? maskPhone(u.telefone) : "");
  }, [profileQuery.data]);

  const saveProfileMutation = useMutation({
    mutationFn: () => {
      if (cpf.trim() && !isValidCpf(cpf)) throw new Error("CPF inválido.");
      return apiClient.patch<Usuario>(`usuarios/${userId}`, {
        nome: nome.trim(),
        ...(cpf.trim() ? { cpf: onlyDigits(cpf) } : {}),
        ...(cnh.trim() ? { cnh: onlyDigits(cnh) } : {}),
        telefone: onlyDigits(telefone),
      });
    },
    onSuccess: async () => {
      toast.success("Perfil atualizado!");
      await profileQuery.refetch();
      await updateSession();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Erro ao salvar perfil."),
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return apiClient.post(`usuarios/${userId}/foto`, fd);
    },
    onSuccess: async () => {
      toast.success("Foto de perfil atualizada!");
      await profileQuery.refetch();
      await updateSession();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao enviar foto."),
  });

  const removePhotoMutation = useMutation({
    mutationFn: () => apiClient.delete(`usuarios/${userId}/foto`),
    onSuccess: async () => {
      toast.success("Foto de perfil removida.");
      await profileQuery.refetch();
      await updateSession();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao remover foto."),
  });

  const changePasswordMutation = useMutation({
    mutationFn: () => {
      if (!STRONG_PASSWORD_REGEX.test(novaSenha)) throw new Error(STRONG_PASSWORD_HINT);
      if (novaSenha !== confirmarSenha) throw new Error("A confirmação da nova senha não confere.");
      return apiClient.patch("password/change", {
        senha_atual: senhaAtual,
        nova_senha: novaSenha,
      });
    },
    onSuccess: () => {
      toast.success("Senha alterada com sucesso!");
      setSenhaAtual("");
      setNovaSenha("");
      setConfirmarSenha("");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Erro ao alterar senha."),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Meu Perfil & Segurança"
        description="Atualize seus dados cadastrais, foto de perfil e credenciais de acesso."
      />

      {profileQuery.isError && (
        <QueryErrorCard
          error={profileQuery.error}
          onRetry={() => void profileQuery.refetch()}
          isRetrying={profileQuery.isFetching}
        />
      )}

      {profileQuery.isLoading || !profileQuery.data ? (
        <Skeleton className="h-80 w-full rounded-xl" />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-3">
          {/* Foto e Resumo da Conta */}
          <Card>
            <CardHeader>
              <CardTitle>Identidade</CardTitle>
              <CardDescription>Sua foto aparece na barra lateral e na gestão de equipe.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-4 text-center">
              <UserAvatar
                src={profileQuery.data.foto_perfil}
                name={profileQuery.data.nome}
                className="h-24 w-24 text-xl"
              />
              <div>
                <p className="font-display text-base font-bold text-foreground">{profileQuery.data.nome}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{profileQuery.data.email}</p>
                <div className="mt-2.5 flex justify-center gap-1.5">
                  <Badge variant="brand" className="text-[11px]">
                    {ROLE_LABELS[profileQuery.data.role]}
                  </Badge>
                  <Badge variant="secondary" className="text-[11px]">
                    {profileQuery.data.authProvider === "google" ? "Google" : "Senha Local"}
                  </Badge>
                </div>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadPhotoMutation.mutate(file);
                  e.target.value = "";
                }}
              />

              <div className="flex w-full gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  disabled={uploadPhotoMutation.isPending}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploadPhotoMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  Alterar Foto
                </Button>
                {profileQuery.data.foto_perfil && (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={removePhotoMutation.isPending}
                    onClick={async () => {
                      if (await confirm("Remover sua foto de perfil?")) {
                        removePhotoMutation.mutate();
                      }
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-5 lg:col-span-2">
            {/* Dados Pessoais */}
            <Card>
              <CardHeader>
                <CardTitle>Dados Pessoais</CardTitle>
                <CardDescription>Alterações refletem imediatamente na sua sessão ativa.</CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveProfileMutation.mutate();
                  }}
                  className="grid gap-3 text-xs sm:grid-cols-2"
                >
                  <div className="space-y-1 sm:col-span-2">
                    <label className="font-medium text-muted-foreground">Nome Completo *</label>
                    <Input required value={nome} onChange={(e) => setNome(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">CPF</label>
                    <Input value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} className="font-mono" />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">CNH (opcional)</label>
                    <Input value={cnh} onChange={(e) => setCnh(onlyDigits(e.target.value).slice(0, 11))} className="font-mono" />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="font-medium text-muted-foreground">Telefone</label>
                    <Input value={telefone} onChange={(e) => setTelefone(maskPhone(e.target.value))} className="font-mono" />
                  </div>
                  <div className="sm:col-span-2">
                    <Button type="submit" size="sm" disabled={saveProfileMutation.isPending}>
                      {saveProfileMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                      Salvar Alterações
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Alterar Senha */}
            {profileQuery.data.authProvider !== "google" && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-primary" /> Alterar Senha
                  </CardTitle>
                  <CardDescription>{STRONG_PASSWORD_HINT}</CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      changePasswordMutation.mutate();
                    }}
                    className="grid gap-3 text-xs sm:grid-cols-3"
                  >
                    <div className="space-y-1">
                      <label className="font-medium text-muted-foreground">Senha atual *</label>
                      <Input
                        type="password"
                        required
                        autoComplete="current-password"
                        value={senhaAtual}
                        onChange={(e) => setSenhaAtual(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-medium text-muted-foreground">Nova senha *</label>
                      <Input
                        type="password"
                        required
                        autoComplete="new-password"
                        value={novaSenha}
                        onChange={(e) => setNovaSenha(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-medium text-muted-foreground">Confirmar nova senha *</label>
                      <Input
                        type="password"
                        required
                        autoComplete="new-password"
                        value={confirmarSenha}
                        onChange={(e) => setConfirmarSenha(e.target.value)}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Button type="submit" size="sm" disabled={changePasswordMutation.isPending}>
                        {changePasswordMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Atualizar Senha
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
