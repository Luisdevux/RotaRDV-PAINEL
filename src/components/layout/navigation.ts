import {
  BarChart3,
  Building2,
  ClipboardCheck,
  History,
  LayoutDashboard,
  Receipt,
  Route,
  Settings,
  ShieldCheck,
  Target,
  Truck,
  UserCircle,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { UserRole } from "@/types/domain";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  keywords?: string[];
  roles?: UserRole[];
}

export interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: "visao-geral",
    title: "Visão Geral",
    items: [
      {
        label: "Dashboard",
        path: "/dashboard",
        icon: LayoutDashboard,
        keywords: ["inicio", "home", "kpi", "resumo", "graficos", "metricas"],
      },
      {
        label: "Relatórios & BI",
        path: "/relatorios",
        icon: BarChart3,
        keywords: ["analytics", "ranking", "consumo", "km", "pdf", "csv", "auditoria", "rotas"],
      },
    ],
  },
  {
    id: "operacoes",
    title: "Operações",
    items: [
      {
        label: "Viagens & RDV",
        path: "/viagens",
        icon: Route,
        keywords: ["rotas", "transito", "odometro", "encerrar", "rdv"],
      },
      {
        label: "Despesas & Notas",
        path: "/despesas",
        icon: Receipt,
        keywords: ["abastecimento", "diesel", "arla", "pedagio", "manutencao", "comprovante", "nota"],
      },
      {
        label: "Metas de Média",
        path: "/metas",
        icon: Target,
        keywords: ["media", "meta", "economia", "ranking", "rotas", "eixos", "combustivel"],
      },
      {
        label: "RDV Jornada (CLT)",
        path: "/rdv-jornada",
        icon: ClipboardCheck,
        keywords: ["jornada", "ponto", "lei 13103", "assinatura", "sha256", "eventos", "diario"],
      },
    ],
  },
  {
    id: "frota",
    title: "Frota & Condutores",
    items: [
      {
        label: "Veículos",
        path: "/veiculos",
        icon: Truck,
        keywords: ["caminhoes", "placas", "reboque", "carreta", "tanque", "frota"],
      },
      {
        label: "Motoristas",
        path: "/motoristas",
        icon: Users,
        keywords: ["condutores", "cnh", "cpf", "vincular"],
      },
    ],
  },
  {
    id: "administracao",
    title: "Administração",
    items: [
      {
        label: "Empresas & Filiais",
        path: "/empresas",
        icon: Building2,
        keywords: ["transportadoras", "matriz", "filial", "cnpj", "tenant"],
        roles: ["superAdmin", "admin"],
      },
      {
        label: "Equipe Interna",
        path: "/equipe",
        icon: ShieldCheck,
        keywords: ["administrativo", "gestores", "admins", "usuarios", "permissoes"],
      },
      {
        label: "Config. da Empresa",
        path: "/empresa/configuracoes",
        icon: Settings,
        keywords: ["logo", "endereco", "viacep", "razao social", "dados", "ciclo", "eixos", "clt"],
      },
      {
        label: "Auditoria",
        path: "/auditoria",
        icon: History,
        keywords: ["log", "historico", "rastreabilidade", "alteracoes", "seguranca"],
      },
      {
        label: "Meu Perfil",
        path: "/perfil",
        icon: UserCircle,
        keywords: ["conta", "senha", "foto", "seguranca"],
      },
    ],
  },
];

export function filterNavSectionsByRole(role?: UserRole): NavSection[] {
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.roles || (role ? item.roles.includes(role) : false)),
  })).filter((section) => section.items.length > 0);
}
