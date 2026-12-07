import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { AnalyticsDashboardResponse, Despesa, Empresa, Viagem } from "@/types/domain";
import {
  EXPENSE_CATEGORY_META,
  formatConsumption,
  formatCurrency,
  formatDate,
  formatKm,
  formatLiters,
  formatLocation,
  FUEL_LABELS,
  TRIP_STATUS_META,
} from "./format";
import { formatCnpj } from "./masks";

function drawHeader(doc: jsPDF, title: string, subtitle: string, empresa?: Empresa | null) {
  // Cabeçalho Midnight Navy RotaRDV + tarja laranja #FF851A
  doc.setFillColor(11, 18, 33);
  doc.rect(0, 0, 210, 29, "F");
  doc.setFillColor(255, 133, 26);
  doc.rect(0, 29, 210, 1.4, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Rota", 14, 12);
  const rotaWidth = doc.getTextWidth("Rota");
  doc.setTextColor(255, 133, 26);
  doc.text("RDV", 14 + rotaWidth, 12);
  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(" — Gestão de Frota & Despesas", 14 + rotaWidth + doc.getTextWidth("RDV") + 1, 12);

  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(title, 14, 19);
  doc.text(subtitle, 14, 24);

  if (empresa) {
    doc.setFontSize(8.5);
    doc.setTextColor(248, 250, 252);
    doc.text(empresa.nome_empresa, 196, 13, { align: "right" });
    doc.setTextColor(203, 213, 225);
    doc.text(`CNPJ: ${formatCnpj(empresa.cnpj)}`, 196, 18.5, { align: "right" });
  }
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Emitido em ${new Date().toLocaleString("pt-BR")}`, 196, 24, { align: "right" });
  doc.setTextColor(15, 23, 42);
}

function drawFooter(doc: jsPDF) {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `RotaRDV Painel Administrativo • Página ${i} de ${totalPages}`,
      105,
      290,
      { align: "center" },
    );
  }
}

export function exportTripRdvPdf(viagem: Viagem, despesas: Despesa[], empresa?: Empresa | null) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const rota = `${formatLocation(viagem.origem)} → ${formatLocation(viagem.destino)}`;
  drawHeader(doc, `Relatório de Despesas de Viagem (RDV)`, `Rota: ${rota}`, empresa);

  const kmPercorrido =
    viagem.km_final != null && viagem.km_final > viagem.km_inicial
      ? viagem.km_final - viagem.km_inicial
      : viagem.resumo_financeiro?.metricas.km_percorrido ?? 0;

  const totalGeral =
    viagem.resumo_financeiro?.total_geral ??
    despesas.reduce((acc, d) => acc + (Number(d.valor_total) || 0), 0);

  autoTable(doc, {
    startY: 34,
    theme: "grid",
    head: [["Condutor", "Veículo", "Período", "Status"]],
    body: [
      [
        `${viagem.usuario_snapshot.nome}\n${viagem.usuario_snapshot.email}`,
        `${viagem.veiculo_snapshot.placa} — ${viagem.veiculo_snapshot.modelo}`,
        `Início: ${formatDate(viagem.data_inicio)}\nFim: ${formatDate(viagem.data_fim)}`,
        TRIP_STATUS_META[viagem.status]?.label || viagem.status,
      ],
    ],
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
  });

  const yAfterInfo = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

  autoTable(doc, {
    startY: yAfterInfo,
    theme: "grid",
    head: [["KM Inicial", "KM Final", "KM Percorrido", "Consumo Médio", "Total Despesas"]],
    body: [
      [
        formatKm(viagem.km_inicial),
        formatKm(viagem.km_final),
        formatKm(kmPercorrido),
        formatConsumption(viagem.resumo_financeiro?.metricas.media_consumo),
        formatCurrency(totalGeral),
      ],
    ],
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 9, fontStyle: "bold" },
  });

  const yAfterKpi = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  autoTable(doc, {
    startY: yAfterKpi,
    theme: "striped",
    head: [["Data", "Categoria", "Local / Detalhe", "Nota", "Valor"]],
    body:
      despesas.length > 0
        ? despesas.map((d) => {
            const extra =
              d.tipo === "ABASTECIMENTO"
                ? `${formatLiters(d.litros)} ${d.tipo_combustivel ? FUEL_LABELS[d.tipo_combustivel] : ""} (${formatCurrency(d.valor_litro)}/L)`
                : d.oficina_nome || d.praca_nome || d.tipo_refeicao || d.descricao || "";
            return [
              formatDate(d.data),
              EXPENSE_CATEGORY_META[d.tipo]?.label || d.tipo,
              [d.local, extra].filter(Boolean).join(" • ") || "—",
              d.foto_anexo ? "Sim" : "Pendente",
              formatCurrency(d.valor_total),
            ];
          })
        : [["—", "Nenhuma despesa registrada nesta viagem", "—", "—", "R$ 0,00"]],
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 4: { halign: "right", fontStyle: "bold" } },
  });

  const ySig = Math.min(255, (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22);
  doc.setDrawColor(161, 161, 170);
  doc.line(20, ySig, 90, ySig);
  doc.line(120, ySig, 190, ySig);
  doc.setFontSize(8);
  doc.setTextColor(82, 82, 91);
  doc.text(`Assinatura do Motorista (${viagem.usuario_snapshot.nome})`, 55, ySig + 5, { align: "center" });
  doc.text("Aprovação Financeira / Gestor", 155, ySig + 5, { align: "center" });

  drawFooter(doc);
  doc.save(`RDV_${viagem.veiculo_snapshot.placa}_${formatDate(viagem.data_inicio).replace(/\//g, "-")}.pdf`);
}

export function exportExpensesConsolidatedPdf(
  despesas: Despesa[],
  opts: { periodoLabel: string; empresa?: Empresa | null },
) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  drawHeader(
    doc,
    "Relatório Consolidado de Despesas",
    `Período: ${opts.periodoLabel} • ${despesas.length} lançamento(s)`,
    opts.empresa,
  );

  const byCat = new Map<string, { qtd: number; total: number }>();
  let totalGeral = 0;
  let semNota = 0;

  for (const d of despesas) {
    const val = Number(d.valor_total) || 0;
    totalGeral += val;
    if (!d.foto_anexo) semNota += 1;
    const prev = byCat.get(d.tipo) ?? { qtd: 0, total: 0 };
    prev.qtd += 1;
    prev.total += val;
    byCat.set(d.tipo, prev);
  }

  autoTable(doc, {
    startY: 34,
    theme: "grid",
    head: [["Categoria", "Lançamentos", "% do Total", "Subtotal"]],
    body: [
      ...Array.from(byCat.entries()).map(([tipo, st]) => [
        EXPENSE_CATEGORY_META[tipo as keyof typeof EXPENSE_CATEGORY_META]?.label || tipo,
        String(st.qtd),
        totalGeral > 0 ? `${((st.total / totalGeral) * 100).toFixed(1)}%` : "0%",
        formatCurrency(st.total),
      ]),
      ["TOTAL GERAL", String(despesas.length), `Sem nota: ${semNota}`, formatCurrency(totalGeral)],
    ],
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 3: { halign: "right", fontStyle: "bold" } },
  });

  const yStart = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  autoTable(doc, {
    startY: yStart,
    theme: "striped",
    head: [["Data", "Categoria", "Motorista / Veículo", "Local / Detalhe", "Nota", "Valor"]],
    body: despesas.map((d) => [
      formatDate(d.data),
      EXPENSE_CATEGORY_META[d.tipo]?.label || d.tipo,
      d.viagem_resumo
        ? `${d.viagem_resumo.usuario_snapshot.nome} (${d.viagem_resumo.veiculo_snapshot.placa})`
        : "—",
      d.local || d.descricao || "—",
      d.foto_anexo ? "OK" : "Sem nota",
      formatCurrency(d.valor_total),
    ]),
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
    columnStyles: { 5: { halign: "right", fontStyle: "bold" } },
  });

  drawFooter(doc);
  doc.save(`Despesas_RotaRDV_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportExecutiveAnalyticsPdf(
  analytics: AnalyticsDashboardResponse,
  empresa?: Empresa | null,
) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  drawHeader(
    doc,
    "Relatório Executivo de Frota & Despesas",
    `Escopo: ${analytics.escopo.nome_exibicao} • Período: ${analytics.escopo.periodo}`,
    empresa,
  );

  const k = analytics.kpis;
  autoTable(doc, {
    startY: 34,
    theme: "grid",
    head: [["Total Despesas", "KM Rodado", "Custo / KM", "Consumo Frota", "Compliance NF"]],
    body: [
      [
        formatCurrency(k.total_despesas),
        formatKm(k.total_km_rodado),
        `${formatCurrency(k.custo_medio_km)}/km`,
        formatConsumption(k.media_consumo_frota),
        `${k.compliance_comprovantes_pct}%`,
      ],
    ],
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 9, fontStyle: "bold" },
  });

  const y1 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  autoTable(doc, {
    startY: y1,
    theme: "striped",
    head: [["Placa", "Modelo", "Viagens", "KM Rodado", "Consumo", "R$/km", "Total Gasto"]],
    body: analytics.ranking_veiculos.map((v) => [
      v.placa,
      v.modelo,
      String(v.viagens_total),
      formatKm(v.km_rodado),
      formatConsumption(v.media_consumo),
      v.custo_por_km > 0 ? formatCurrency(v.custo_por_km) : "—",
      formatCurrency(v.total_despesas),
    ]),
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 6: { halign: "right", fontStyle: "bold" } },
  });

  const y2 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  autoTable(doc, {
    startY: y2,
    theme: "striped",
    head: [["Motorista", "Viagens", "KM Rodado", "Consumo", "Sem Nota", "Total Gasto"]],
    body: analytics.ranking_motoristas.map((m) => [
      m.nome,
      String(m.viagens_total),
      formatKm(m.km_rodado),
      formatConsumption(m.media_consumo),
      `${m.sem_comprovante_qtd} (${formatCurrency(m.sem_comprovante_valor)})`,
      formatCurrency(m.total_despesas),
    ]),
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 5: { halign: "right", fontStyle: "bold" } },
  });

  drawFooter(doc);
  doc.save(`Relatorio_Executivo_RotaRDV_${new Date().toISOString().slice(0, 10)}.pdf`);
}
