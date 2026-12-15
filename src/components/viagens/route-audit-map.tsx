"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { AuditoriaRotaResponse } from "@/types/domain";
import { formatCurrency, formatDateTime } from "@/core/utils/format";

function escapeHtml(raw: string | number | null | undefined): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface RouteAuditMapProps {
  data: AuditoriaRotaResponse;
}

export function RouteAuditMap({ data }: RouteAuditMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const pontos = data.pontos || [];
    if (pontos.length === 0) return;

    const first = pontos[0];
    const map = L.map(el, {
      center: [first.latitude, first.longitude],
      zoom: 12,
      scrollWheelZoom: true,
    });
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const latLngs: L.LatLngExpression[] = pontos.map((p) => [p.latitude, p.longitude]);
    const polyline = L.polyline(latLngs, {
      color: "#2563eb",
      weight: 4,
      opacity: 0.9,
    }).addTo(map);

    // Origem da trilha
    L.circleMarker([first.latitude, first.longitude], {
      radius: 8,
      fillColor: "#16a34a",
      color: "#ffffff",
      weight: 2,
      fillOpacity: 1,
    })
      .bindPopup(
        `<strong>Início da trilha</strong><br/>${formatDateTime(first.capturado_em)}<br/>${first.latitude.toFixed(5)}, ${first.longitude.toFixed(5)}`
      )
      .addTo(map);

    // Último ponto
    if (pontos.length > 1) {
      const last = pontos[pontos.length - 1];
      L.circleMarker([last.latitude, last.longitude], {
        radius: 8,
        fillColor: "#dc2626",
        color: "#ffffff",
        weight: 2,
        fillOpacity: 1,
      })
        .bindPopup(
          `<strong>Fim / Último ponto</strong><br/>${formatDateTime(last.capturado_em)}<br/>${last.latitude.toFixed(5)}, ${last.longitude.toFixed(5)}`
        )
        .addTo(map);
    }

    // Paradas detectadas
    for (const parada of data.paradas_detectadas || []) {
      L.circleMarker([parada.latitude, parada.longitude], {
        radius: 7,
        fillColor: "#f59e0b",
        color: "#ffffff",
        weight: 2,
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<strong>Parada (${parada.duracao_minutos} min)</strong><br/>De: ${formatDateTime(parada.inicio)}<br/>Até: ${formatDateTime(parada.fim)}`
        )
        .addTo(map);
    }

    // Excessos de velocidade
    for (const exc of (data.excessos_velocidade || []).slice(0, 30)) {
      L.circleMarker([exc.latitude, exc.longitude], {
        radius: 6,
        fillColor: "#e11d48",
        color: "#ffffff",
        weight: 1.5,
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<strong>Excesso de Velocidade</strong><br/>${exc.velocidade_kmh} km/h (limite: ${exc.limite_kmh} km/h)<br/>${formatDateTime(exc.capturado_em)}`
        )
        .addTo(map);
    }

    // Despesas geolocalizadas
    for (const desp of data.despesas_geolocalizadas || []) {
      L.circleMarker([desp.latitude, desp.longitude], {
        radius: 7,
        fillColor: desp.fora_da_rota ? "#ef4444" : "#7c3aed",
        color: "#ffffff",
        weight: 2,
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<strong>Despesa: ${escapeHtml(desp.tipo)}</strong><br/>${escapeHtml(desp.local || "Sem local")} • ${escapeHtml(formatCurrency(desp.valor_total))}<br/>Distância à trilha: ${escapeHtml(desp.distancia_trilha_km ?? "-")} km${desp.fora_da_rota ? " (FORA DA ROTA)" : ""}`
        )
        .addTo(map);
    }

    const bounds = polyline.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15 });
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [data]);

  return (
    <div
      ref={containerRef}
      className="h-[340px] w-full rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden z-0"
    />
  );
}
