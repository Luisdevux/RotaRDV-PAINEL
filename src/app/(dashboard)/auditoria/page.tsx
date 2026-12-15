"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, History, Search, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTablePagination } from "@/components/ui/data-table-pagination";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { QueryErrorCard } from "@/components/ui/query-error-card";
import { SelectField } from "@/components/ui/select-field";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient } from "@/core/api/api-client";
import { useDebounce } from "@/core/hooks/use-debounce";
import { useTenant } from "@/core/providers/TenantProvider";
import { queryKeys } from "@/core/query/query-client";
import type { AuditLogEntry, PaginatedResponse } from "@/types/domain";

const ACTION_BADGE_VARIANT: Record<string, "default" | "success" | "destructive" | "warning" | "secondary"> = {
  DESPESA_APROVADA: "success",
  DESPESA_REPROVADA: "destructive",
  DESPESA_PENDENTE: "secondary",
  DESPESA_EDITADA: "warning",
  DESPESA_DELETADA: "destructive",
  VIAGEM_EDITADA: "warning",
  VIAGEM_DELETADA: "destructive",
  CONFIG_EMPRESA_ATUALIZADA: "default",
  USUARIO_STATUS_ALTERADO: "warning",
  ROTA_META_CRIADA: "success",
  ROTA_META_EDITADA: "warning",
  ROTA_META_DELETADA: "destructive",
  ROTAS_METAS_IMPORTADAS: "default",
  JORNADA_CRIADA: "success",
  JORNADA_EDITADA: "warning",
  JORNADA_DELETADA: "destructive",
  RDV_ASSINADO_MOTORISTA: "success",
  RDV_FECHADO_EMPRESA: "success",
  RDV_RETIFICADO: "warning",
};

function formatDateTimeBr(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR");
}

export default function AuditoriaPage() {
  const { activeEmpresaId, incluirFiliais, isReady } = useTenant();
  const [busca, setBusca] = React.useState("");
  const debouncedBusca = useDebounce(busca, 300);
  const [entidade, setEntidade] = React.useState("");
  const [dataInicio, setDataInicio] = React.useState("");
  const [dataFim, setDataFim] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [limite, setLimite] = React.useState(25);
  const [selectedLog, setSelectedLog] = React.useState<AuditLogEntry | null>(null);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedBusca, entidade, dataInicio, dataFim, activeEmpresaId, incluirFiliais]);

  const listParams = React.useMemo(
    () => ({
      empresa_id: activeEmpresaId || undefined,
      incluir_filiais: incluirFiliais ? "true" : undefined,
      entidade: entidade || undefined,
      busca: debouncedBusca || undefined,
      data_inicio: dataInicio || undefined,
      data_fim: dataFim || undefined,
      page,
      limite,
    }),
    [activeEmpresaId, incluirFiliais, entidade, debouncedBusca, dataInicio, dataFim, page, limite],
  );

  const logsQuery = useQuery({
    queryKey: queryKeys.auditoria.list(listParams),
    queryFn: () => apiClient.get<PaginatedResponse<AuditLogEntry>>("audit-logs", listParams),
    enabled: isReady,
  });

  const docs = logsQuery.data?.docs ?? [];
  const totalDocs = logsQuery.data?.totalDocs ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Trilha de Auditoria"
        description="Registro imutável de aprovações, reprovações, edições, exclusões e alterações de configuração."
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2.5 pt-5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por responsável, ação, ID ou motivo..."
              className="h-9 pl-9 text-xs"
            />
          </div>
          <SelectField value={entidade} onChange={(e) => setEntidade(e.target.value)} className="h-9 w-44 text-xs">
            <option value="">Todas entidades</option>
            <option value="Despesa">Despesa</option>
            <option value="Viagem">Viagem</option>
            <option value="Empresa">Empresa</option>
            <option value="Usuario">Usuário</option>
            <option value="RotaMeta">Rota / Meta</option>
            <option value="JornadaDiaria">Jornada Diária</option>
            <option value="FechamentoRdv">Fechamento RDV</option>
          </SelectField>
          <Input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="h-9 w-36 text-xs" />
          <Input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="h-9 w-36 text-xs" />
          {(busca || entidade || dataInicio || dataFim) && (
            <Button
              size="sm"
              variant="ghost"
              className="h-9 text-xs"
              onClick={() => {
                setBusca("");
                setEntidade("");
                setDataInicio("");
                setDataFim("");
              }}
            >
              Limpar
            </Button>
          )}
        </CardContent>
      </Card>

      {logsQuery.isError && (
        <QueryErrorCard
          error={logsQuery.error}
          title="Erro ao carregar trilha de auditoria"
          onRetry={() => void logsQuery.refetch()}
          isRetrying={logsQuery.isFetching}
        />
      )}

      <Card>
        <CardContent className="pt-5">
          {logsQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <EmptyState
              icon={History}
              title="Nenhum evento de auditoria registrado"
              description="Alterações em despesas, viagens, configurações e fechamentos aparecerão aqui automaticamente."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="rounded-l-lg py-2.5 pl-3 pr-3">Data / Hora</th>
                      <th className="py-2.5 pr-3">Responsável</th>
                      <th className="py-2.5 pr-3">Ação</th>
                      <th className="py-2.5 pr-3">Entidade</th>
                      <th className="py-2.5 pr-3">Motivo / IP</th>
                      <th className="rounded-r-lg py-2.5 pr-3 text-right">Diff</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {docs.map((log) => (
                      <tr key={log._id} className="transition-colors hover:bg-muted/35">
                        <td className="whitespace-nowrap py-3 pl-3 pr-3 font-mono tabular-nums text-muted-foreground">
                          {formatDateTimeBr(log.createdAt)}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-foreground">{log.ator_nome || "Sistema"}</div>
                          <div className="text-[11px] text-muted-foreground">{log.ator_role}</div>
                        </td>
                        <td className="py-3 pr-3">
                          <Badge variant={ACTION_BADGE_VARIANT[log.acao] || "secondary"} className="font-mono text-[10px]">
                            {log.acao}
                          </Badge>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-medium text-foreground">{log.entidade}</div>
                          <div className="font-mono text-[10px] text-muted-foreground">{log.entidade_id.slice(0, 12)}…</div>
                        </td>
                        <td className="max-w-[260px] py-3 pr-3">
                          <div className="truncate text-foreground" title={log.motivo || ""}>
                            {log.motivo || "—"}
                          </div>
                          {log.ip && <div className="font-mono text-[10px] text-muted-foreground">IP: {log.ip}</div>}
                        </td>
                        <td className="py-3 pr-3 text-right">
                          <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => setSelectedLog(log)}>
                            <Eye className="h-3.5 w-3.5" /> Detalhes
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <DataTablePagination
                page={page}
                pageSize={limite}
                total={totalDocs}
                onPageChange={setPage}
                onPageSizeChange={setLimite}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(selectedLog)} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-brand" />
              Detalhes da Auditoria — {selectedLog?.acao}
            </DialogTitle>
            <DialogDescription>
              {selectedLog?.entidade} ({selectedLog?.entidade_id}) • {formatDateTimeBr(selectedLog?.createdAt)}
            </DialogDescription>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-3 text-xs">
              <div className="grid gap-2 rounded-lg border bg-muted/25 p-3 sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground">Responsável: </span>
                  <strong className="text-foreground">{selectedLog.ator_nome} ({selectedLog.ator_role})</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">IP: </span>
                  <strong className="font-mono text-foreground">{selectedLog.ip || "—"}</strong>
                </div>
                {selectedLog.motivo && (
                  <div className="sm:col-span-2">
                    <span className="text-muted-foreground">Motivo: </span>
                    <strong className="text-foreground">{selectedLog.motivo}</strong>
                  </div>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1 font-semibold text-muted-foreground">Antes</p>
                  <pre className="max-h-64 overflow-auto rounded-lg border bg-muted/30 p-2.5 font-mono text-[11px]">
                    {selectedLog.antes ? JSON.stringify(selectedLog.antes, null, 2) : "null"}
                  </pre>
                </div>
                <div>
                  <p className="mb-1 font-semibold text-muted-foreground">Depois</p>
                  <pre className="max-h-64 overflow-auto rounded-lg border bg-muted/30 p-2.5 font-mono text-[11px]">
                    {selectedLog.depois ? JSON.stringify(selectedLog.depois, null, 2) : "null"}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
