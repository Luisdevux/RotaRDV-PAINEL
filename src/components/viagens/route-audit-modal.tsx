"use client";

import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gauge,
  MapPin,
  Navigation,
  Receipt,
  ShieldAlert,
} from "lucide-react";
import { apiClient } from "@/core/api/api-client";
import type { AuditoriaRotaResponse } from "@/types/domain";
import { formatCurrency, formatDateTime, formatDurationMinutes, formatNumber } from "@/core/utils/format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

const RouteAuditMap = dynamic(
  () => import("./route-audit-map").then((m) => m.RouteAuditMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[340px] w-full rounded-xl" />,
  }
);

interface RouteAuditModalProps {
  viagemId: string | null;
  onClose: () => void;
}

const STATUS_BADGE = {
  CONFORME: { label: "Rota Conforme", variant: "success" as const },
  ATENCAO: { label: "Atenção na Rota", variant: "warning" as const },
  CRITICO: { label: "Alerta Crítico", variant: "destructive" as const },
  SEM_DADOS: { label: "Sem Telemetria GPS", variant: "secondary" as const },
};

export function RouteAuditModal({ viagemId, onClose }: RouteAuditModalProps) {
  const query = useQuery({
    queryKey: ["viagem-rastreamento", viagemId],
    enabled: Boolean(viagemId),
    queryFn: () => apiClient.get<AuditoriaRotaResponse>(`viagens/${viagemId}/rastreamento`),
  });

  const data = query.data;
  const statusInfo = data ? STATUS_BADGE[data.status_auditoria_rota] : null;

  return (
    <Dialog open={Boolean(viagemId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2">
                <Navigation className="h-5 w-5 text-blue-600" />
                Auditoria Automática de Rota (GPS)
              </DialogTitle>
              <DialogDescription>
                {data?.viagem
                  ? `${data.viagem.origem.cidade}/${data.viagem.origem.estado} → ${data.viagem.destino.cidade}/${data.viagem.destino.estado} • ${data.viagem.usuario_snapshot?.nome || ""} (${data.viagem.veiculo_snapshot?.placa || ""})`
                  : "Cruzamento da trilha GPS em segundo plano contra odômetro, meta oficial e despesas."}
              </DialogDescription>
            </div>
            {statusInfo && <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>}
          </div>
        </DialogHeader>

        {query.isLoading && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-[340px] w-full rounded-xl" />
          </div>
        )}

        {query.isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
            Não foi possível carregar os dados de telemetria desta viagem.
          </div>
        )}

        {data && (
          <div className="space-y-5">
            {/* KPIs principais */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/70 dark:bg-slate-900/40">
                <div className="text-xs text-slate-500">Distância GPS</div>
                <div className="text-xl font-bold mt-1">{formatNumber(data.distancia_gps_km, 1)} km</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {data.total_pontos_validos} ponto(s) válidos • {formatDurationMinutes(data.duracao_rastreamento_minutos)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/70 dark:bg-slate-900/40">
                <div className="text-xs text-slate-500">Odômetro x GPS</div>
                <div className="text-xl font-bold mt-1">
                  {data.distancia_odometro_km !== null ? `${formatNumber(data.distancia_odometro_km, 1)} km` : "Em aberto"}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {data.divergencia_odometro_gps_percentual !== null
                    ? `Divergência: ${data.divergencia_odometro_gps_percentual}% (${data.divergencia_odometro_gps_km! > 0 ? "+" : ""}${data.divergencia_odometro_gps_km} km)`
                    : "Aguardando fechamento"}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/70 dark:bg-slate-900/40">
                <div className="text-xs text-slate-500">Velocidade Máx / Média</div>
                <div className="text-xl font-bold mt-1">
                  {formatNumber(data.velocidade_maxima_kmh, 1)} km/h
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Média: {formatNumber(data.velocidade_media_kmh, 1)} km/h • Limite: {data.parametros_auditoria.velocidade_alerta_kmh} km/h
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/70 dark:bg-slate-900/40">
                <div className="text-xs text-slate-500">Paradas / Excessos</div>
                <div className="text-xl font-bold mt-1">
                  {data.paradas_detectadas.length} / {data.excessos_velocidade.length}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Paradas &ge; {data.parametros_auditoria.tempo_minimo_parada_minutos} min
                </div>
              </div>
            </div>

            {/* Alertas */}
            {data.alertas.length > 0 && (
              <div className="space-y-2">
                {data.alertas.map((alerta, idx) => {
                  const isCrit = alerta.severidade === "critical";
                  const isWarn = alerta.severidade === "warning";
                  return (
                    <div
                      key={`${alerta.codigo}-${idx}`}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                        isCrit
                          ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
                          : isWarn
                          ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                          : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-300"
                      }`}
                    >
                      {isCrit ? (
                        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                      ) : isWarn ? (
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-semibold">{alerta.codigo}: </span>
                        {alerta.mensagem}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Mapa Interativo Leaflet */}
            {data.pontos.length > 0 ? (
              <div className="space-y-2">
                <RouteAuditMap data={data} />
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-green-600" /> Início
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-600" /> Fim / Atual
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" /> Parada
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-violet-600" /> Despesa na rota
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-600" /> Excesso de velocidade
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
                <MapPin className="h-8 w-8 mx-auto mb-2 opacity-40" />
                Nenhum ponto GPS sincronizado para esta viagem até o momento.
              </div>
            )}

            {/* Paradas Detectadas */}
            {data.paradas_detectadas.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" /> Paradas Detectadas ({data.paradas_detectadas.length})
                </h4>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                      <tr>
                        <th className="text-left px-3 py-2">Início</th>
                        <th className="text-left px-3 py-2">Fim</th>
                        <th className="text-left px-3 py-2">Duração</th>
                        <th className="text-right px-3 py-2">Mapa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {data.paradas_detectadas.map((p, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2">{formatDateTime(p.inicio)}</td>
                          <td className="px-3 py-2">{formatDateTime(p.fim)}</td>
                          <td className="px-3 py-2 font-medium">{formatDurationMinutes(p.duracao_minutos)}</td>
                          <td className="px-3 py-2 text-right">
                            <a
                              href={`https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=15/${p.latitude}/${p.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                            >
                              Ver local <ExternalLink className="h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Despesas Geolocalizadas */}
            {data.despesas_geolocalizadas.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Receipt className="h-3.5 w-3.5" /> Despesas com Carimbo GPS ({data.despesas_geolocalizadas.length})
                </h4>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                      <tr>
                        <th className="text-left px-3 py-2">Categoria / Local</th>
                        <th className="text-right px-3 py-2">Valor</th>
                        <th className="text-right px-3 py-2">Distância da Trilha</th>
                        <th className="text-right px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {data.despesas_geolocalizadas.map((d) => (
                        <tr key={d._id}>
                          <td className="px-3 py-2">
                            <span className="font-medium">{d.tipo}</span>
                            {d.local ? ` • ${d.local}` : ""}
                          </td>
                          <td className="px-3 py-2 text-right font-medium">{formatCurrency(d.valor_total)}</td>
                          <td className="px-3 py-2 text-right">
                            {d.distancia_trilha_km !== null ? `${formatNumber(d.distancia_trilha_km, 2)} km` : "-"}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Badge variant={d.fora_da_rota ? "destructive" : "success"}>
                              {d.fora_da_rota ? "Fora da rota" : "Na rota"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Excessos de Velocidade */}
            {data.excessos_velocidade.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Gauge className="h-3.5 w-3.5" /> Excessos de Velocidade ({data.excessos_velocidade.length})
                </h4>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-48 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                      <tr>
                        <th className="text-left px-3 py-2">Data/Hora</th>
                        <th className="text-right px-3 py-2">Velocidade</th>
                        <th className="text-right px-3 py-2">Limite</th>
                        <th className="text-right px-3 py-2">Coordenadas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {data.excessos_velocidade.slice(0, 20).map((e, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2">{formatDateTime(e.capturado_em)}</td>
                          <td className="px-3 py-2 text-right font-bold text-rose-600">{e.velocidade_kmh} km/h</td>
                          <td className="px-3 py-2 text-right">{e.limite_kmh} km/h</td>
                          <td className="px-3 py-2 text-right font-mono text-[11px]">
                            {e.latitude.toFixed(4)}, {e.longitude.toFixed(4)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
