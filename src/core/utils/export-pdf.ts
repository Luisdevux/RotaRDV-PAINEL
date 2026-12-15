import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type {
  AnalyticsDashboardResponse,
  Despesa,
  Empresa,
  EnvelopeReportResponse,
  ExpenseCategory,
  MediaMensalResponse,
  MediaRankingResponse,
  RdvCicloResponse,
  Viagem,
} from "@/types/domain";
import {
  EXPENSE_CATEGORY_META,
  formatConsumption,
  formatCurrency,
  formatDate,
  formatDurationMinutes,
  formatKm,
  formatLiters,
  formatLocation,
  FUEL_LABELS,
  TRIP_STATUS_META,
} from "./format";
import { formatCnpj } from "./masks";

type DocWithTable = jsPDF & { lastAutoTable?: { finalY: number } };

function getFinalY(doc: jsPDF, fallback = 34): number {
  return (doc as DocWithTable).lastAutoTable?.finalY ?? fallback;
}

/**
 * Converte a URL pública do logotipo da empresa em PNG DataURL para embutir no PDF.
 * Falhas de rede/CORS são absorvidas de forma silenciosa para nunca impedir a emissão do PDF.
 */
async function loadLogoDataUrl(url?: string | null): Promise<string | null> {
  if (!url || typeof window === "undefined") return null;
  if (/^data:image\/(png|jpeg|jpg);base64,[A-Za-z0-9+/=]+$/.test(url)) return url;
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const res = await fetch(url, { mode: "cors", cache: "force-cache" });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === "string" ? reader.result : null;
        if (!result) return resolve(null);
        // Se for SVG, rasteriza em canvas para compatibilidade nativa com jsPDF
        if (blob.type.includes("svg")) {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width = 240;
            canvas.height = 120;
            const ctx = canvas.getContext("2d");
            if (!ctx) return resolve(null);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL("image/png"));
          };
          img.onerror = () => resolve(null);
          img.src = result;
          return;
        }
        resolve(result);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function drawHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
  empresa?: Pick<Empresa, "nome_empresa" | "cnpj" | "inscricao_estadual" | "foto_logo"> | null,
  logoDataUrl?: string | null,
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(11, 18, 33);
  doc.rect(0, 0, pageWidth, 30, "F");
  doc.setFillColor(255, 133, 26);
  doc.rect(0, 30, pageWidth, 1.4, "F");

  let leftX = 14;
  if (logoDataUrl) {
    try {
      const imgType = logoDataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG";
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(12, 4.5, 21, 21, 2, 2, "F");
      doc.addImage(logoDataUrl, imgType, 13, 5.5, 19, 19, undefined, "FAST");
      leftX = 37;
    } catch {
      leftX = 14;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Rota", leftX, 12);
  const rotaWidth = doc.getTextWidth("Rota");
  doc.setTextColor(255, 133, 26);
  doc.text("RDV", leftX + rotaWidth, 12);
  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(" — Gestão de Frota & Despesas", leftX + rotaWidth + doc.getTextWidth("RDV") + 1, 12);

  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(title, leftX, 19);
  doc.setFontSize(8.5);
  doc.text(subtitle, leftX, 24.5);

  const rightX = pageWidth - 14;
  if (empresa) {
    doc.setFontSize(8.5);
    doc.setTextColor(248, 250, 252);
    doc.text(empresa.nome_empresa, rightX, 11.5, { align: "right" });
    doc.setTextColor(203, 213, 225);
    const docLine = [
      `CNPJ: ${formatCnpj(empresa.cnpj)}`,
      empresa.inscricao_estadual ? `IE: ${empresa.inscricao_estadual}` : "",
    ]
      .filter(Boolean)
      .join(" • ");
    doc.text(docLine, rightX, 17, { align: "right" });
  }
  doc.setFontSize(7.8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Emitido em ${new Date().toLocaleString("pt-BR")}`, rightX, 24.5, { align: "right" });
  doc.setTextColor(15, 23, 42);
}

function drawFooter(doc: jsPDF) {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `RotaRDV Painel Administrativo • Página ${i} de ${totalPages}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
  }
}

export async function exportTripRdvPdf(viagem: Viagem, despesas: Despesa[], empresa?: Empresa | null) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const logoDataUrl = await loadLogoDataUrl(empresa?.foto_logo);

  const rota = [
    [formatLocation(viagem.origem), viagem.origem.local_nome].filter(Boolean).join(" - "),
    viagem.ponto_intermediario?.nome ? `UP: ${viagem.ponto_intermediario.nome}` : "",
    [formatLocation(viagem.destino), viagem.destino.local_nome].filter(Boolean).join(" - "),
  ]
    .filter(Boolean)
    .join(" → ");

  drawHeader(doc, "Relatório de Despesas de Viagem (RDV)", `Rota: ${rota}`, empresa, logoDataUrl);

  const kmPercorrido =
    viagem.km_final != null && viagem.km_final > viagem.km_inicial
      ? viagem.km_final - viagem.km_inicial
      : viagem.resumo_financeiro?.metricas.km_percorrido ?? 0;

  const totalGeral =
    viagem.resumo_financeiro?.total_geral ??
    despesas.reduce((acc, d) => acc + (Number(d.valor_total) || 0), 0);

  const veiculoLabel = [
    viagem.veiculo_snapshot.placa,
    viagem.veiculo_snapshot.numero_frota ? `Frota ${viagem.veiculo_snapshot.numero_frota}` : "",
    viagem.veiculo_snapshot.modelo,
    viagem.veiculo_snapshot.reboque?.placas?.length
      ? `CT: ${viagem.veiculo_snapshot.reboque.placas.join(" / ")}`
      : "",
  ]
    .filter(Boolean)
    .join(" • ");

  autoTable(doc, {
    startY: 35,
    theme: "grid",
    head: [["Condutor", "Veículo / Conjunto", "Período", "Status / Regime"]],
    body: [
      [
        `${viagem.usuario_snapshot.nome}\n${viagem.usuario_snapshot.email}`,
        veiculoLabel,
        `Início: ${formatDate(viagem.data_inicio)}\nFim: ${formatDate(viagem.data_fim)}`,
        [
          TRIP_STATUS_META[viagem.status]?.label || viagem.status,
          viagem.regime_carga ? `Regime: ${viagem.regime_carga}` : "",
          viagem.capacidade_utilizada ? `Carga: ${viagem.capacidade_utilizada.toLocaleString("pt-BR")} ${viagem.unidade_carga || ""}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      ],
    ],
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
  });

  autoTable(doc, {
    startY: getFinalY(doc) + 4,
    theme: "grid",
    head: [["KM Inicial", "KM Final", "KM Percorrido", "Combustível / Arla", "Consumo Médio", "Total Despesas"]],
    body: [
      [
        formatKm(viagem.km_inicial),
        formatKm(viagem.km_final),
        formatKm(kmPercorrido),
        `${formatLiters(viagem.resumo_financeiro?.metricas.total_litros ?? 0)} / ${formatLiters(viagem.resumo_financeiro?.metricas.total_litros_arla ?? 0)} Arla`,
        formatConsumption(viagem.resumo_financeiro?.metricas.media_consumo),
        formatCurrency(totalGeral),
      ],
    ],
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8.5, fontStyle: "bold" },
  });

  // Resumo por categoria
  const porCategoria = viagem.resumo_financeiro?.por_categoria;
  if (porCategoria) {
    const catRows = (Object.keys(porCategoria) as ExpenseCategory[])
      .filter((k) => (porCategoria[k] ?? 0) > 0)
      .map((k) => [
        EXPENSE_CATEGORY_META[k]?.label || k,
        totalGeral > 0 ? `${(((porCategoria[k] ?? 0) / totalGeral) * 100).toFixed(1)}%` : "0%",
        formatCurrency(porCategoria[k] ?? 0),
      ]);
    if (catRows.length > 0) {
      autoTable(doc, {
        startY: getFinalY(doc) + 4,
        theme: "grid",
        head: [["Resumo por Categoria", "% do Total", "Subtotal"]],
        body: catRows,
        headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8 },
        bodyStyles: { fontSize: 8 },
        columnStyles: { 2: { halign: "right", fontStyle: "bold" } },
      });
    }
  }

  // Acerto / Reembolso do Motorista (quando houver adiantamento ou despesas pagas pelo motorista)
  const acerto = viagem.resumo_financeiro?.acerto;
  if (acerto && (acerto.valor_adiantamento > 0 || acerto.total_pago_motorista > 0)) {
    const situacaoLabel =
      acerto.situacao === "REEMBOLSAR_MOTORISTA"
        ? `Reembolsar ${formatCurrency(acerto.saldo_acerto)} ao motorista`
        : acerto.situacao === "DEVOLVER_EMPRESA"
          ? `Motorista devolve ${formatCurrency(Math.abs(acerto.saldo_acerto))} à empresa`
          : "Quitado (R$ 0,00)";
    autoTable(doc, {
      startY: getFinalY(doc) + 4,
      theme: "grid",
      head: [["Adiantamento", "Pago pela Empresa", "Pago pelo Motorista", "Saldo / Situação do Acerto"]],
      body: [
        [
          formatCurrency(acerto.valor_adiantamento),
          formatCurrency(acerto.total_pago_empresa),
          formatCurrency(acerto.total_pago_motorista),
          situacaoLabel,
        ],
      ],
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8, fontStyle: "bold" },
    });
  }

  autoTable(doc, {
    startY: getFinalY(doc) + 5,
    theme: "striped",
    head: [["Data", "Categoria", "Nº Nota", "Local / Detalhe", "Auditoria / Pagador", "Valor"]],
    body:
      despesas.length > 0
        ? despesas.map((d) => {
            const extra =
              d.tipo === "ABASTECIMENTO"
                ? `${formatLiters(d.litros)} ${d.tipo_combustivel ? FUEL_LABELS[d.tipo_combustivel] : ""} (R$ ${Number(d.valor_litro ?? 0).toFixed(4)}/L • ${d.km_atual ?? 0} km)`
                : d.oficina_nome || d.praca_nome || d.tipo_refeicao || d.descricao || "";
            const auditStr = d.status_auditoria === "aprovada"
              ? "Aprovada"
              : d.status_auditoria === "reprovada"
                ? "Reprovada"
                : "Pendente";
            const pagadorStr = d.pago_pelo_motorista ? "Motorista" : "Empresa";
            return [
              formatDate(d.data),
              EXPENSE_CATEGORY_META[d.tipo]?.label || d.tipo,
              d.numero_nota || "—",
              [d.local, extra].filter(Boolean).join(" • ") || "—",
              `${auditStr} • ${pagadorStr} • ${d.foto_anexo ? "Com NF" : "Sem NF"}`,
              formatCurrency(d.valor_total),
            ];
          })
        : [["—", "Nenhuma despesa registrada nesta viagem", "—", "—", "—", "R$ 0,00"]],
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
    columnStyles: { 5: { halign: "right", fontStyle: "bold" } },
  });

  // Observação da viagem (se existir)
  if (viagem.descricao?.trim()) {
    let obsY = getFinalY(doc) + 6;
    if (obsY > 255) {
      doc.addPage();
      obsY = 20;
    }
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Observações: ${viagem.descricao.trim()}`, 14, obsY, { maxWidth: 182 });
  }

  // Bloco de assinaturas com quebra de página segura (corrige colisão em tabelas longas)
  let ySig = getFinalY(doc) + (viagem.descricao?.trim() ? 24 : 20);
  if (ySig > 265) {
    doc.addPage();
    ySig = 40;
  }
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

/**
 * Emite o PDF consolidado de Abastecimentos (Página 1 — Frente) + Viagens Realizadas (Página 2 — Verso).
 */
export async function exportEnvelopeConsolidadoPdf(envelope: EnvelopeReportResponse) {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const logoDataUrl = await loadLogoDataUrl(envelope.empresa?.foto_logo);
  const dec = envelope.cabecalho.casas_decimais_valor_litro || 4;

  const periodoSub = envelope.periodo.ciclo_referencia
    ? `Ciclo: ${envelope.periodo.ciclo_referencia} (${formatDate(envelope.periodo.data_inicio)} a ${formatDate(envelope.periodo.data_fim)})`
    : `${formatDate(envelope.periodo.data_inicio)} a ${formatDate(envelope.periodo.data_fim)}`;

  drawHeader(
    doc,
    "CONTROLE DE ABASTECIMENTO (ENVELOPE — FRENTE)",
    periodoSub,
    envelope.empresa,
    logoDataUrl,
  );

  // Cabeçalho operacional (Placa, Frota, Km Anterior, Local Ult. Abast., Motorista)
  autoTable(doc, {
    startY: 35,
    theme: "grid",
    head: [["Placa", "Frota", "KM Anterior", "Local Últ. Abast.", "Motorista", "Data Emissão"]],
    body: [
      [
        envelope.cabecalho.veiculo?.placa || "—",
        envelope.cabecalho.veiculo?.numero_frota || "—",
        envelope.cabecalho.km_anterior != null ? envelope.cabecalho.km_anterior.toLocaleString("pt-BR") : "—",
        envelope.cabecalho.local_ultimo_abastecimento || "—",
        envelope.cabecalho.motorista?.nome || "—",
        new Date().toLocaleDateString("pt-BR"),
      ],
    ],
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 9, fontStyle: "bold" },
  });

  // Tabela Frente — Abastecimentos
  autoTable(doc, {
    startY: getFinalY(doc) + 4,
    theme: "grid",
    head: [[
      "DATA",
      "Nº DA NOTA",
      "LOCAL DO ABASTECIMENTO",
      "KM",
      "QTD. LITROS",
      "VALOR LITROS",
      "VALOR NOTA FISCAL",
      "COMBUSTÍVEL / STATUS",
    ]],
    body: [
      ...(envelope.frente_abastecimentos.length > 0
        ? envelope.frente_abastecimentos.map((item) => [
            formatDate(item.data),
            item.numero_nota || "—",
            item.local || "—",
            item.km ? item.km.toLocaleString("pt-BR") : "—",
            item.litros.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
            item.valor_litro.toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec }),
            formatCurrency(item.valor_nota_fiscal),
            `${FUEL_LABELS[item.tipo_combustivel as keyof typeof FUEL_LABELS] || item.tipo_combustivel} • ${item.status_auditoria}`,
          ])
        : [["—", "—", "Nenhum abastecimento registrado no período", "—", "0,00", "0,0000", "R$ 0,00", "—"]]),
      [
        "TOTAIS",
        `${envelope.totais.quantidade_abastecimentos} nota(s)`,
        `Arla 32: ${formatLiters(envelope.totais.total_litros_arla)}`,
        "—",
        `${envelope.totais.total_litros_combustivel.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} L`,
        "—",
        formatCurrency(envelope.totais.total_valor_notas),
        "",
      ],
    ],
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: {
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right", fontStyle: "bold" },
    },
  });

  // Quadro OBS
  let obsY = getFinalY(doc) + 5;
  if (obsY > 180) {
    doc.addPage();
    obsY = 20;
  }
  doc.setDrawColor(148, 163, 184);
  doc.rect(14, obsY, 269, 18);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("OBS:", 16, obsY + 5);
  doc.setFont("helvetica", "normal");
  const obsText = envelope.observacoes.length > 0 ? envelope.observacoes.join(" | ") : "Sem observações adicionais.";
  doc.text(obsText, 26, obsY + 5, { maxWidth: 254 });

  // Página 2 — VERSO: Viagens Realizadas
  doc.addPage();
  drawHeader(
    doc,
    "VIAGENS REALIZADAS (ENVELOPE — VERSO)",
    periodoSub,
    envelope.empresa,
    logoDataUrl,
  );

  autoTable(doc, {
    startY: 36,
    theme: "grid",
    head: [["DATA", "CAPACIDADE", "ORIGEM", "DESTINO", "PLACA", "PRODUTO / CT-e / OBS"]],
    body:
      envelope.verso_viagens_realizadas.length > 0
        ? envelope.verso_viagens_realizadas.map((v) => [
            formatDate(v.data),
            v.capacidade != null
              ? `${v.capacidade.toLocaleString("pt-BR")}${v.unidade_carga ? ` ${v.unidade_carga}` : ""}`
              : "—",
            v.origem || "—",
            v.destino || "—",
            v.placa || "—",
            [v.produto, v.numero_cte ? `CT-e ${v.numero_cte}` : "", v.regime_carga, v.observacao]
              .filter(Boolean)
              .join(" • ") || "—",
          ])
        : [["—", "—", "Nenhuma viagem registrada no período", "—", "—", "—"]],
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 1: { halign: "right" } },
  });

  drawFooter(doc);
  const tag = envelope.cabecalho.veiculo?.placa || envelope.periodo.ciclo_referencia || new Date().toISOString().slice(0, 10);
  doc.save(`Envelope_Abastecimento_${tag}.pdf`);
}

export async function exportExpensesConsolidatedPdf(
  despesas: Despesa[],
  opts: { periodoLabel: string; empresa?: Empresa | null },
) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const logoDataUrl = await loadLogoDataUrl(opts.empresa?.foto_logo);
  drawHeader(
    doc,
    "Relatório Consolidado de Despesas",
    `Período: ${opts.periodoLabel} • ${despesas.length} lançamento(s)`,
    opts.empresa,
    logoDataUrl,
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
    startY: 35,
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

  autoTable(doc, {
    startY: getFinalY(doc) + 6,
    theme: "striped",
    head: [["Data", "Categoria", "Nº Nota", "Motorista / Veículo", "Local / Detalhe", "Status / NF", "Valor"]],
    body: despesas.map((d) => [
      formatDate(d.data),
      EXPENSE_CATEGORY_META[d.tipo]?.label || d.tipo,
      d.numero_nota || "—",
      d.viagem_resumo
        ? `${d.viagem_resumo.usuario_snapshot.nome} (${d.viagem_resumo.veiculo_snapshot.placa})`
        : "—",
      d.local || d.descricao || "—",
      `${d.status_auditoria || "pendente"} • ${d.foto_anexo ? "OK" : "Sem NF"}`,
      formatCurrency(d.valor_total),
    ]),
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.2 },
    columnStyles: { 6: { halign: "right", fontStyle: "bold" } },
  });

  drawFooter(doc);
  doc.save(`Despesas_RotaRDV_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export async function exportExecutiveAnalyticsPdf(
  analytics: AnalyticsDashboardResponse,
  empresa?: Empresa | null,
) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const logoDataUrl = await loadLogoDataUrl(empresa?.foto_logo);
  drawHeader(
    doc,
    "Relatório Executivo de Frota & Despesas",
    `Escopo: ${analytics.escopo.nome_exibicao} • Período: ${analytics.escopo.periodo}`,
    empresa,
    logoDataUrl,
  );

  const k = analytics.kpis;
  autoTable(doc, {
    startY: 35,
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

  autoTable(doc, {
    startY: getFinalY(doc) + 6,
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

  autoTable(doc, {
    startY: getFinalY(doc) + 6,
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

export async function exportMediaRankingPdf(
  data: MediaRankingResponse,
  empresa?: Empresa | null,
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const logoDataUrl = await loadLogoDataUrl(empresa?.foto_logo);

  const subtitulo = [
    data.periodo.ciclo_referencia ? `Ciclo ${data.periodo.ciclo_referencia}` : "Período personalizado",
    data.periodo.data_inicio ? `${formatDate(data.periodo.data_inicio)} a ${formatDate(data.periodo.data_fim)}` : "",
  ]
    .filter(Boolean)
    .join(" • ");

  drawHeader(doc, "Ranking de Eficiência & Média de Combustível", subtitulo, empresa, logoDataUrl);

  const r = data.resumo_frota;
  autoTable(doc, {
    startY: 34,
    theme: "grid",
    head: [["KM Rodado", "Litros Diesel", "Média Real", "Meta Ponderada", "Índice %", "Saldo Litros", "Economia / Prejuízo (R$)"]],
    body: [
      [
        formatKm(r.km_rodado),
        formatLiters(r.litros_combustivel),
        r.media_real != null ? `${r.media_real.toFixed(2)} km/L` : "—",
        r.meta_ponderada_km_l != null ? `${r.meta_ponderada_km_l.toFixed(2)} km/L` : "—",
        r.indice_pct != null ? `${r.indice_pct.toFixed(1)}%` : "—",
        r.saldo_litros != null ? `${r.saldo_litros >= 0 ? "+" : ""}${r.saldo_litros.toFixed(2)} L` : "—",
        r.saldo_reais != null ? `${r.saldo_reais >= 0 ? "+" : ""}${formatCurrency(r.saldo_reais)}` : "—",
      ],
    ],
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8.5, fontStyle: "bold" },
  });

  autoTable(doc, {
    startY: getFinalY(doc) + 5,
    theme: "striped",
    head: [[
      "Pos.",
      "Motorista",
      "Frota / Placa",
      "Viagens",
      "KM Rodado",
      "Litros",
      "Média Real",
      "Meta (km/L)",
      "Índice %",
      "Litros Meta",
      "Saldo (L)",
      "Economia (R$)",
      "% Econ.",
    ]],
    body: data.ranking.map((m) => [
      m.posicao != null ? `${m.posicao}º` : "—",
      m.nome,
      m.veiculos.join(", ") || "—",
      String(m.viagens),
      formatKm(m.km_rodado),
      formatLiters(m.litros_combustivel),
      m.media_real != null ? m.media_real.toFixed(2) : "—",
      m.meta_ponderada_km_l != null ? m.meta_ponderada_km_l.toFixed(2) : "—",
      m.indice_pct != null ? `${m.indice_pct.toFixed(1)}%` : "—",
      m.litros_meta != null ? m.litros_meta.toFixed(2) : "—",
      m.saldo_litros != null ? `${m.saldo_litros >= 0 ? "+" : ""}${m.saldo_litros.toFixed(2)}` : "—",
      m.saldo_reais != null ? `${m.saldo_reais >= 0 ? "+" : ""}${formatCurrency(m.saldo_reais)}` : "—",
      m.economia_pct != null ? `${m.economia_pct >= 0 ? "+" : ""}${m.economia_pct.toFixed(1)}%` : "—",
    ]),
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 7.3 },
    bodyStyles: { fontSize: 7.3 },
    columnStyles: {
      0: { halign: "center", fontStyle: "bold" },
      8: { halign: "right", fontStyle: "bold" },
      10: { halign: "right", fontStyle: "bold" },
      11: { halign: "right", fontStyle: "bold" },
    },
  });

  drawFooter(doc);
  doc.save(`Ranking_Media_${data.periodo.ciclo_referencia || new Date().toISOString().slice(0, 10)}.pdf`);
}

export async function exportMediaMensalMotoristaPdf(
  data: MediaMensalResponse,
  empresa?: Empresa | null,
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const logoDataUrl = await loadLogoDataUrl(empresa?.foto_logo);

  drawHeader(
    doc,
    `Controle Mensal de Média — ${data.motorista.nome}`,
    `Ciclo ${data.periodo.ciclo_referencia || "Personalizado"} • Matrícula: ${data.motorista.matricula || "—"} • ${data.viagens.length} viagem(ns)`,
    empresa,
    logoDataUrl,
  );

  autoTable(doc, {
    startY: 34,
    theme: "striped",
    head: [[
      "Data",
      "Frota/Placa",
      "Eixos",
      "Origem",
      "UP / Usina",
      "Destino",
      "Reg.",
      "KM",
      "Litros",
      "Média",
      "Meta",
      "Índice %",
      "Saldo (L)",
      "Saldo (R$)",
    ]],
    body: [
      ...data.viagens.map((v) => [
        formatDate(v.data_inicio),
        v.frota ? `${v.frota} / ${v.placa}` : v.placa || "—",
        v.configuracao_eixos || "—",
        v.origem_local ? `${v.origem} (${v.origem_local})` : v.origem,
        v.unidade_produtora || "—",
        v.destino_local ? `${v.destino} (${v.destino_local})` : v.destino,
        v.regime_carga || "—",
        formatKm(v.km_rodado),
        v.litros_combustivel.toFixed(2),
        v.media_real != null ? v.media_real.toFixed(2) : "—",
        v.meta_km_l != null ? v.meta_km_l.toFixed(2) : "—",
        v.indice_pct != null ? `${v.indice_pct.toFixed(1)}%` : "—",
        v.saldo_litros != null ? `${v.saldo_litros >= 0 ? "+" : ""}${v.saldo_litros.toFixed(2)}` : "—",
        v.saldo_reais != null ? `${v.saldo_reais >= 0 ? "+" : ""}${formatCurrency(v.saldo_reais)}` : "—",
      ]),
      [
        "TOTAL",
        "",
        "",
        "",
        "",
        `${data.resumo.total_viagens} viagem(ns)`,
        "",
        formatKm(data.resumo.km_rodado),
        data.resumo.litros_combustivel.toFixed(2),
        data.resumo.media_real != null ? data.resumo.media_real.toFixed(2) : "—",
        data.resumo.meta_ponderada_km_l != null ? data.resumo.meta_ponderada_km_l.toFixed(2) : "—",
        data.resumo.indice_pct != null ? `${data.resumo.indice_pct.toFixed(1)}%` : "—",
        data.resumo.saldo_litros != null
          ? `${data.resumo.saldo_litros >= 0 ? "+" : ""}${data.resumo.saldo_litros.toFixed(2)}`
          : "—",
        data.resumo.saldo_reais != null
          ? `${data.resumo.saldo_reais >= 0 ? "+" : ""}${formatCurrency(data.resumo.saldo_reais)}`
          : "—",
      ],
    ],
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 7.2 },
    bodyStyles: { fontSize: 7.2 },
    columnStyles: {
      7: { halign: "right" },
      8: { halign: "right" },
      9: { halign: "right", fontStyle: "bold" },
      11: { halign: "right", fontStyle: "bold" },
      12: { halign: "right", fontStyle: "bold" },
      13: { halign: "right", fontStyle: "bold" },
    },
  });

  drawFooter(doc);
  const safeName = data.motorista.nome.replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`Media_Mensal_${safeName}_${data.periodo.ciclo_referencia || new Date().toISOString().slice(0, 10)}.pdf`);
}

export async function exportRdvJornadaPdf(ciclo: RdvCicloResponse) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const empresaInfo: Empresa | null = ciclo.empresa
    ? {
        _id: ciclo.empresa._id,
        nome_empresa: ciclo.empresa.nome_empresa,
        cnpj: ciclo.empresa.cnpj,
        inscricao_estadual: ciclo.empresa.inscricao_estadual,
        telefone: ciclo.empresa.telefone,
        endereco: ciclo.empresa.endereco,
        foto_logo: ciclo.empresa.foto_logo,
        email: "",
        status: "ativo",
      }
    : null;

  const logoDataUrl = await loadLogoDataUrl(empresaInfo?.foto_logo);
  const params = ciclo.parametros_rdv;

  // PÁGINA 1 — FRENTE: HORÁRIOS DE TRABALHO E DESCANSO
  drawHeader(
    doc,
    "RDV — CONTROLE DE JORNADA E TEMPO DE DIREÇÃO (FRENTE)",
    `Leis 12.619/2012 e 13.103/2015 • Ciclo ${ciclo.periodo.ciclo_referencia} (${formatDate(ciclo.periodo.data_inicio_ciclo)} a ${formatDate(ciclo.periodo.data_fim_ciclo)}) • ${params.setor_emissor || "SSMA"} • ${params.revisao_documento || "Rev. 01"}`,
    empresaInfo,
    logoDataUrl,
  );

  autoTable(doc, {
    startY: 33,
    theme: "grid",
    body: [
      [
        `Motorista: ${ciclo.motorista.nome}`,
        `CPF: ${ciclo.motorista.cpf || "—"} | RG: ${ciclo.motorista.rg || "—"}`,
        `CNH: ${ciclo.motorista.cnh || "—"} | Matrícula: ${ciclo.motorista.matricula || "—"}`,
      ],
      [
        `Veículo: ${ciclo.veiculo ? `${ciclo.veiculo.numero_frota ? `Frota ${ciclo.veiculo.numero_frota} • ` : ""}${ciclo.veiculo.placa} (${ciclo.veiculo.modelo})` : "—"}`,
        `Capacidade: ${ciclo.veiculo?.capacidade_carga_m3 ? `${ciclo.veiculo.capacidade_carga_m3} m³` : "—"} | Vel. Máx.: ${params.velocidade_pista_seca_kmh}km/h (seca) / ${params.velocidade_pista_molhada_kmh}km/h (molhada)`,
        `Emergência: ${params.telefone_emergencia || ciclo.empresa?.telefone || "—"}`,
      ],
    ],
    styles: { fontSize: 7.4, cellPadding: 2 },
  });

  autoTable(doc, {
    startY: getFinalY(doc) + 3,
    theme: "grid",
    head: [[
      "Data",
      "Tipo",
      "Local Saída",
      "Início",
      "KM Saída",
      "Refeição",
      "Local Pernoite",
      "Pernoite",
      "KM Fim",
      "KM Dia",
      "Jornada",
      "Espera",
      "Folga / Obs.",
    ]],
    body: ciclo.frente_dias.length > 0
      ? ciclo.frente_dias.map((d) => [
          d.data_referencia.split("-").reverse().join("/"),
          d.tipo_dia,
          d.inicio_jornada?.local || "—",
          d.inicio_jornada?.hora || "—",
          d.inicio_jornada?.km != null ? formatKm(d.inicio_jornada.km) : "—",
          d.refeicao?.hora_inicio || d.refeicao?.hora_termino
            ? `${d.refeicao?.hora_inicio || "--"} às ${d.refeicao?.hora_termino || "--"}`
            : "—",
          d.pernoite?.local || "—",
          d.pernoite?.hora_inicio || "—",
          d.pernoite?.km != null ? formatKm(d.pernoite.km) : "—",
          d.metricas_dia?.km_dia ? formatKm(d.metricas_dia.km_dia) : "—",
          d.metricas_dia ? formatDurationMinutes(d.metricas_dia.minutos_jornada_liquida) : "—",
          d.metricas_dia && d.metricas_dia.minutos_espera > 0 ? formatDurationMinutes(d.metricas_dia.minutos_espera) : "—",
          d.tipo_dia === "FOLGA" ? (d.cidade_folga || "Folga") : (d.observacoes || "—"),
        ])
      : [["Nenhum apontamento registrado neste ciclo.", "", "", "", "", "", "", "", "", "", "", "", ""]],
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 7 },
    bodyStyles: { fontSize: 6.9, cellPadding: 1.7 },
  });

  // Bloco de Assinaturas & Selo SHA-256 (com proteção contra quebra de página)
  let sigY = getFinalY(doc) + 6;
  const pageH = doc.internal.pageSize.getHeight();
  if (sigY + 34 > pageH - 12) {
    doc.addPage();
    sigY = 20;
  }

  doc.setFontSize(7.2);
  doc.setTextColor(51, 65, 85);
  doc.text(
    "DECLARAÇÃO: Declaro serem verdadeiras as informações de horários de jornada, descansos, refeições e eventos registrados neste RDV, nos termos das Leis 12.619/2012 e 13.103/2015.",
    14,
    sigY,
  );
  sigY += 4;

  const fech = ciclo.fechamento;
  const sigMotoristaImg = fech?.assinatura_motorista?.imagem_url
    ? await loadLogoDataUrl(fech.assinatura_motorista.imagem_url)
    : null;
  const sigEmpresaImg = fech?.assinatura_empresa?.imagem_url
    ? await loadLogoDataUrl(fech.assinatura_empresa.imagem_url)
    : null;

  if (sigMotoristaImg) {
    try {
      doc.addImage(sigMotoristaImg, "PNG", 24, sigY, 55, 16);
    } catch {
      /* ignore */
    }
  }
  if (sigEmpresaImg) {
    try {
      doc.addImage(sigEmpresaImg, "PNG", 170, sigY, 55, 16);
    } catch {
      /* ignore */
    }
  }

  const lineY = sigY + 18;
  doc.setDrawColor(100, 116, 139);
  doc.line(20, lineY, 118, lineY);
  doc.line(160, lineY, 268, lineY);
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Empregado: ${ciclo.motorista.nome} • RG: ${ciclo.motorista.rg || "—"}`,
    20,
    lineY + 4,
  );
  doc.text(
    `Empresa / Digitador: ${fech?.assinatura_empresa?.nome_snapshot || ciclo.empresa?.nome_empresa || "—"}`,
    160,
    lineY + 4,
  );

  if (fech?.hash_sha256) {
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Selo Criptográfico Anti-Rasura SHA-256: ${fech.hash_sha256} • Status: ${fech.status.toUpperCase()} • Rev: ${fech.versao_retificacao || 0}`,
      14,
      lineY + 10,
    );
  }

  // PÁGINA 2 — VERSO: REGISTRO DE EVENTOS DIÁRIOS & OCORRÊNCIAS
  doc.addPage();
  drawHeader(
    doc,
    "RDV — REGISTRO DE EVENTOS DIÁRIOS E OCORRÊNCIAS (VERSO)",
    `Motorista: ${ciclo.motorista.nome} • Ciclo ${ciclo.periodo.ciclo_referencia} • Total Jornada: ${formatDurationMinutes(ciclo.resumo_jornada.total_minutos_jornada)} • KM: ${formatKm(ciclo.resumo_jornada.km_rodado_total)}`,
    empresaInfo,
    logoDataUrl,
  );

  autoTable(doc, {
    startY: 34,
    theme: "grid",
    head: [["Data", "Local", "Hora Início", "Hora Término", "Categoria do Evento", "Motivo / Detalhes"]],
    body: ciclo.verso_eventos.length > 0
      ? ciclo.verso_eventos.map((ev) => [
          ev.data_referencia ? ev.data_referencia.split("-").reverse().join("/") : "—",
          ev.local || "—",
          ev.hora_inicio || "—",
          ev.hora_termino || "—",
          ev.categoria,
          ev.motivo || "—",
        ])
      : [["Nenhum evento diário lançado no verso neste ciclo.", "", "", "", "", ""]],
    headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.3 },
  });

  if (ciclo.ocorrencias.length > 0 || ciclo.alertas_clt.length > 0) {
    autoTable(doc, {
      startY: getFinalY(doc) + 6,
      theme: "striped",
      head: [["Data", "Tipo", "Local / Código", "Descrição / Autorização"]],
      body: [
        ...ciclo.ocorrencias.map((oc) => [
          oc.data_referencia ? oc.data_referencia.split("-").reverse().join("/") : "—",
          "OCORRÊNCIA",
          oc.local || "—",
          `${oc.descricao}${oc.autorizado_por ? ` (Aut.: ${oc.autorizado_por})` : ""}`,
        ]),
        ...ciclo.alertas_clt.map((al) => [
          al.data_referencia ? al.data_referencia.split("-").reverse().join("/") : "—",
          `ALERTA CLT (${al.severidade.toUpperCase()})`,
          al.codigo,
          al.mensagem,
        ]),
      ],
      headStyles: { fillColor: [180, 83, 9], textColor: 255, fontSize: 7.5 },
      bodyStyles: { fontSize: 7.2 },
    });
  }

  drawFooter(doc);
  const safeMotorista = ciclo.motorista.nome.replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`RDV_Controle_Jornada_${safeMotorista}_${ciclo.periodo.ciclo_referencia}.pdf`);
}
