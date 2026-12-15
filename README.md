# 🚛 RotaRDV — Painel Web Administrativo & Analítico

<div align="center">
  <img src="https://rota-rdv.web.fslab.dev/7c4bb021-7946-44b4-acc2-cdb9c29aadc2.jpeg" width="120" height="120" style="border-radius: 20px;" alt="RotaRDV Logo" />
  <h3>Central SaaS Multi-Tenant de Gestão de Frotas, Auditoria de Despesas, Metas de Eficiência e Controle de Jornada (Lei 13.103)</h3>
</div>

---

## 📌 Visão Geral

O **RotaRDV Painel Web** é a central gerencial e de auditoria do ecossistema RotaRDV. Desenvolvido em **Next.js 15 (App Router)**, **React 19** e **TypeScript**, atua em arquitetura **BFF (Backend-for-Frontend)** onde tokens JWT da API nunca ficam expostos no navegador:

- **Dashboard & Relatórios Executivos (`/dashboard`, `/relatorios`):** KPIs de frota, eficiência energética (km/L e R$/km), consumo por fluido (isolando Arla 32), **Ranking & Metas de Consumo** com filtro dinâmico de eixos e planilha mensal viagem-a-viagem.
- **Quadro de Rotas & Metas (`/metas`):** Gestão completa de rotas oficiais (`Origem × UP/Usina × Destino × Regime`), metas por configuração de eixos da empresa, importação de presets opcionais e exportação CSV.
- **Controle de Jornada CLT — Diário de Bordo (`/rdv-jornada`):** Conferência de horários/odômetros e eventos diários, alertas CLT parametrizados, ocorrências/fiscalização, edição de apontamentos, **pad de assinatura digital da empresa (HTML5 Canvas PNG)**, verificação criptográfica **SHA-256**, retificação formal versionada e emissão do **PDF Oficial de Jornada**.
- **Viagens, Auditoria GPS, Relatório Consolidado & Acerto/Reembolso (`/viagens`):** Gestão de rotas, múltiplos trechos/fretes realizados, adiantamentos, cálculo de reembolso/devolução de troco, **Auditoria Automática de Rota com mapa interativo Leaflet (OpenStreetMap)** exibindo trilha GPS, paradas detectadas, excessos de velocidade, divergência Odômetro × GPS e despesas geolocalizadas, além da emissão do **PDF RDV da Viagem** e **Relatório Consolidado Frente/Verso**.
- **Auditoria de Despesas (`/despesas`):** Visualização de comprovantes S3 (zoom/rotação), badges de captura automática (**QR Code / OCR**) com chave NF-e e link **GPS** no mapa, edição auditada com motivo obrigatório, aprovação/reprovação individual e em lote, identificação de pagador (Motorista × Empresa) e preço unitário com 4 casas decimais.
- **Trilha Imutável de Auditoria (`/auditoria`):** Histórico completo de ações com diff `Antes / Depois`, responsável, motivo e IP.
- **Frota, Motoristas, Equipe & Multi-Filial (`/veiculos`, `/motoristas`, `/equipe`, `/empresas`, `/empresa/configuracoes`):** Visão consolidada Matriz + Filiais (`incluir_filiais`), herança de parâmetros operacionais, nº de frota, pool de veículos autorizados, RG/matrícula e CNPJ alfanumérico (IN RFB 2.229/2024).

---

## 🛠️ Tecnologias & Arquitetura

| Camada | Stack |
| :--- | :--- |
| **Framework & UI** | Next.js 15.1 (App Router, Standalone Output), React 19, TypeScript 5.7, Tailwind CSS 4, Radix UI, Lucide Icons, `cmdk` |
| **Auth & Segurança (BFF)** | NextAuth.js v4 (Credentials + Google OAuth) com sessão encriptada no servidor e proxy seguro `/api/proxy/[...path]` + `/api/public/[...path]` (zero token exposto ao client) |
| **Estado & Dados** | TanStack Query v5 (`QueryClient`), `TenantProvider` (troca de unidade + consolidado multi-filial), Zod 3 |
| **Relatórios, Mapas & Gráficos** | Recharts 2.15, **Leaflet (OpenStreetMap)** para auditoria visual de trilhas GPS, `jsPDF` + `jspdf-autotable` (PDFs RDV Viagem, Relatório Consolidado, Ranking de Eficiência, Planilha Mensal e Diário de Bordo CLT), exportação CSV com proteção contra Formula Injection |
| **Qualidade & Testes** | Vitest 3, ESLint 9, TypeScript Strict (`tsc --noEmit`) |

---

## 📁 Estrutura do Projeto

```text
tcc-despesas-painel/
├── deploy/                               # Manifestos Kubernetes / K3s
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── auth/[...nextauth]/       # Sessão NextAuth (JWT server-side)
    │   │   ├── proxy/[...path]/          # Proxy BFF autenticado com allowlist de recursos
    │   │   └── public/[...path]/         # Proxy para rotas públicas (signup, recover, reset)
    │   ├── (auth)/                       # Login, Cadastro (Onboarding), Esqueci/Redefinir Senha
    │   └── (dashboard)/                  # Rotas autenticadas com Sidebar & Topbar RBAC
    │       ├── dashboard/
    │       ├── viagens/
    │       ├── despesas/
    │       ├── metas/                    # Quadro de Rotas & Metas de Média
    │       ├── rdv-jornada/              # RDV Legal (CLT), Assinatura Canvas & SHA-256
    │       ├── relatorios/               # Eficiência, Ranking MEDIA, Motoristas, Combustível
    │       ├── auditoria/                # Trilha Imutável de Auditoria (AuditLog)
    │       ├── veiculos/
    │       ├── motoristas/
    │       ├── equipe/
    │       ├── empresas/
    │       ├── empresa/configuracoes/    # Cadastro, Logo, Combustível/Eixos, Regras RDV/CLT e Rastreamento GPS
    │       └── perfil/
    ├── components/                       # Layout (AppShell, Sidebar, Topbar, CommandPalette), UI & Domain
    ├── core/
    │   ├── api/api-client.ts             # Cliente HTTP BFF + getApiErrorMessage
    │   ├── auth/auth-options.ts          # NextAuth Options & auto-refresh de token
    │   ├── providers/                    # TenantProvider, QueryProvider, ConfirmProvider, ThemeProvider
    │   ├── query/query-client.ts         # Query keys centralizadas
    │   └── utils/                        # format.ts, masks.ts, export-csv.ts, export-pdf.ts, viacep.ts
    ├── features/dashboard/               # API de analytics executivo
    └── types/domain.ts                   # Contratos TypeScript de todo o domínio
```

---

## 🚀 Instalação e Execução Local

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env.local
```

Configure no `.env.local`:

```env
API_URL=http://localhost:5040
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=sua_chave_secreta_forte_aqui
GOOGLE_CLIENT_ID=opcional
GOOGLE_CLIENT_SECRET=opcional
```

```bash
# 3. Subir em modo desenvolvimento
npm run dev
```

Acesse `http://localhost:3000`.

---

## 📜 Scripts & Validação

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Servidor de desenvolvimento (porta 3000) |
| `npm run typecheck` | Verificação estrita TypeScript (`tsc --noEmit`) |
| `npm test` | Executa testes unitários com Vitest (`utils.test.ts`, `format.test.ts`) |
| `npm run lint` | Verificação ESLint Next.js |
| `npm run build` | Build de produção otimizado (standalone) |

---

## 🔗 Ecossistema RotaRDV

- **API RESTful:** `tcc-despesas-api`
- **App Mobile Offline-First:** `tcc-despesas-mobile`

---

## 📄 Licença

MIT — desenvolvido por **Luis Felipe Lopes**.
