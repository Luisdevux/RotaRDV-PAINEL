"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { signOut, useSession } from "next-auth/react";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Globe,
  Layers,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  UserCircle,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { useTenant } from "@/core/providers/TenantProvider";
import { useTheme } from "@/core/providers/ThemeProvider";
import { cn } from "@/core/utils/cn";
import { ROLE_LABELS } from "@/core/utils/format";
import { CommandPalette } from "./CommandPalette";
import { ErrorBoundary } from "./ErrorBoundary";
import { filterNavSectionsByRole } from "./navigation";

const SIDEBAR_GROUPS_KEY = "rotardv_sidebar_collapsed_groups";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const qc = useQueryClient();
  const { theme, toggleTheme } = useTheme();
  const {
    empresas,
    activeEmpresa,
    activeEmpresaId,
    incluirFiliais,
    canSwitchTenant,
    hasMultipleEmpresas,
    isGlobalMode,
    setActiveEmpresaId,
    setIncluirFiliais,
  } = useTenant();

  const user = session?.user;
  const sections = React.useMemo(() => filterNavSectionsByRole(user?.role), [user?.role]);

  const currentBreadcrumb = React.useMemo(() => {
    for (const sec of sections) {
      const found = sec.items.find(
        (item) => pathname === item.path || pathname.startsWith(`${item.path}/`),
      );
      if (found) return { section: sec.title, page: found.label };
    }
    return null;
  }, [pathname, sections]);

  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [collapsedGroups, setCollapsedGroups] = React.useState<Record<string, boolean>>({});
  const [loggingOut, setLoggingOut] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_GROUPS_KEY);
      if (saved) setCollapsedGroups(JSON.parse(saved) as Record<string, boolean>);
    } catch {
      // ignore
    }
  }, []);

  // Auto-expande a seção da rota ativa
  React.useEffect(() => {
    const activeSection = sections.find((s) =>
      s.items.some((item) => pathname === item.path || pathname.startsWith(`${item.path}/`)),
    );
    if (activeSection) {
      setCollapsedGroups((prev) =>
        prev[activeSection.id] ? { ...prev, [activeSection.id]: false } : prev,
      );
    }
  }, [pathname, sections]);

  React.useEffect(() => {
    if (!mobileMenuOpen) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileMenuOpen]);

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(SIDEBAR_GROUPS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      // Revoga o refresh token no backend antes de encerrar o cookie HttpOnly
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
      try {
        window.localStorage.removeItem("rotardv_active_empresa_id");
        window.localStorage.removeItem("rotardv_incluir_filiais");
      } catch {
        // ignore
      }
      qc.clear();
      await signOut({ callbackUrl: "/login" });
    } finally {
      setLoggingOut(false);
    }
  };

  const sidebarContent = (
    <div className="relative flex h-full flex-col overflow-hidden bg-sidebar text-sidebar-foreground">
      {/* Brand Header */}
      <div className="relative flex h-16 items-center border-b border-sidebar-border px-4 pr-11 lg:pr-4">
        <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} className="min-w-0 flex-1">
          <BrandLogo surface="dark" size="md" subtitle="Gestão de Frotas" />
        </Link>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Navegação principal"
        className="relative flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {sections.map((section) => {
          const isCollapsed = Boolean(collapsedGroups[section.id]);
          return (
            <div key={section.id} className="space-y-1">
              <button
                type="button"
                onClick={() => toggleGroup(section.id)}
                className="flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400/75 transition-colors hover:text-slate-200 cursor-pointer"
              >
                <span>{section.title}</span>
                {isCollapsed ? (
                  <ChevronRight className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {!isCollapsed && (
                <div className="space-y-0.5">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.path || pathname.startsWith(`${item.path}/`);
                    return (
                      <Link
                        key={item.path}
                        href={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all",
                          active
                            ? "bg-[#FF851A]/15 text-white shadow-xs ring-1 ring-[#FF851A]/25"
                            : "text-slate-300/80 hover:bg-white/[0.06] hover:text-white",
                        )}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#FF851A]" />
                        )}
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0 transition-colors",
                            active
                              ? "text-[#FF851A]"
                              : "text-slate-400 group-hover:text-slate-200",
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer Profile Card */}
      <div className="relative border-t border-sidebar-border p-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/perfil"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-90"
            >
              <UserAvatar
                src={user?.foto_perfil}
                name={user?.nome}
                className="h-8 w-8 border-white/15 bg-[#FF851A]/20 text-[#FFA857]"
              />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-white">
                  {user?.nome || "Usuário"}
                </p>
                <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
              </div>
            </Link>
            <button
              type="button"
              title="Sair da conta"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
            <span className="inline-flex items-center rounded-full bg-[#FF851A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FFA857]">
              {user?.role ? ROLE_LABELS[user.role] : "—"}
            </span>
            <span className="inline-flex items-center gap-1.5 truncate text-[10px] font-medium text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Operação ativa
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Midnight Navy Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-68 border-r border-sidebar-border bg-sidebar shadow-2xl">
            <button
              type="button"
              aria-label="Fechar menu"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Elevated Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b bg-card/90 px-4 backdrop-blur-md lg:px-7">
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-9 w-9 shrink-0 lg:hidden"
              aria-label="Abrir menu"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>

            {currentBreadcrumb && (
              <div className="hidden items-center gap-1.5 text-xs xl:flex">
                <span className="font-medium text-muted-foreground">
                  {currentBreadcrumb.section}
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
                <span className="font-display font-semibold text-foreground">
                  {currentBreadcrumb.page}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Navegação rápida"
              className="flex h-9 shrink-0 items-center gap-2 rounded-lg border border-input bg-muted/45 px-2.5 text-xs text-muted-foreground transition-colors hover:border-brand/40 hover:bg-muted/80 hover:text-foreground sm:w-60 sm:justify-between sm:px-3 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="hidden sm:inline">Navegação rápida...</span>
              </span>
              <kbd className="hidden rounded border bg-card px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            {/* Multi-Tenant Empresa / Filial Switcher */}
            {canSwitchTenant ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 max-w-[155px] gap-1.5 rounded-lg px-2.5 text-xs font-medium sm:max-w-[240px] sm:gap-2 sm:px-3"
                  >
                    {isGlobalMode ? (
                      <Globe className="h-4 w-4 shrink-0 text-sky-500" />
                    ) : incluirFiliais ? (
                      <Layers className="h-4 w-4 shrink-0 text-emerald-500" />
                    ) : activeEmpresa?.foto_logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeEmpresa.foto_logo}
                        alt=""
                        className="h-4 w-4 shrink-0 rounded object-cover"
                      />
                    ) : (
                      <Building2 className="h-4 w-4 shrink-0 text-brand" />
                    )}
                    <span className="truncate">
                      {isGlobalMode
                        ? "Todas as Empresas"
                        : incluirFiliais && hasMultipleEmpresas
                          ? `${activeEmpresa?.nome_empresa || "Grupo"} (+Filiais)`
                          : activeEmpresa?.nome_empresa || "Selecionar Unidade"}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-68 rounded-xl">
                  <DropdownMenuLabel>Escopo Operacional</DropdownMenuLabel>
                  {user?.role === "superAdmin" && (
                    <DropdownMenuItem
                      onClick={() => {
                        setIncluirFiliais(false);
                        setActiveEmpresaId(null);
                      }}
                      className={cn(isGlobalMode && "bg-accent font-semibold")}
                    >
                      <Globe className="h-4 w-4 text-sky-500" />
                      Todas as Empresas (Visão Global)
                    </DropdownMenuItem>
                  )}
                  {user?.role === "admin" && hasMultipleEmpresas && (
                    <DropdownMenuItem
                      onClick={() => setIncluirFiliais(!incluirFiliais)}
                      className={cn(incluirFiliais && "bg-accent font-semibold")}
                    >
                      <Layers className="h-4 w-4 text-emerald-500" />
                      {incluirFiliais
                        ? "✓ Matriz + Todas as Filiais"
                        : "Consolidar Matriz + Filiais"}
                    </DropdownMenuItem>
                  )}
                  {empresas.length > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuLabel>Unidades ({empresas.length})</DropdownMenuLabel>
                  <div className="max-h-60 overflow-y-auto">
                    {empresas.map((emp) => (
                      <DropdownMenuItem
                        key={emp._id}
                        onClick={() => {
                          setIncluirFiliais(false);
                          setActiveEmpresaId(emp._id);
                        }}
                        className={cn(
                          !incluirFiliais &&
                            activeEmpresaId === emp._id &&
                            "bg-brand/10 font-semibold text-primary",
                        )}
                      >
                        <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="flex-1 truncate">{emp.nome_empresa}</span>
                        {emp.matriz_id && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            Filial
                          </span>
                        )}
                      </DropdownMenuItem>
                    ))}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : activeEmpresa ? (
              <div className="hidden h-9 items-center gap-2 rounded-xl border bg-muted/40 px-3 text-xs sm:flex">
                <Building2 className="h-4 w-4 text-brand" />
                <span className="max-w-[190px] truncate font-semibold">
                  {activeEmpresa.nome_empresa}
                </span>
              </div>
            ) : null}

            <Separator orientation="vertical" className="hidden h-5 sm:block" />

            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-9 w-9 rounded-xl"
              title={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
              aria-label="Alternar tema"
              onClick={toggleTheme}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-600" />
              )}
            </Button>

            {/* Quick Account Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Menu da conta"
                  className="flex items-center gap-2 rounded-xl p-1 transition-colors hover:bg-accent cursor-pointer"
                >
                  <UserAvatar src={user?.foto_perfil} name={user?.nome} className="h-8 w-8" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl">
                <DropdownMenuLabel className="font-normal">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {user?.nome || "Usuário"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/perfil">
                    <UserCircle className="h-4 w-4" /> Meu Perfil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/empresa/configuracoes">
                    <Settings className="h-4 w-4" /> Config. da Empresa
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => void handleLogout()}
                  disabled={loggingOut}
                  className="text-rose-600 focus:text-rose-600 dark:text-rose-400"
                >
                  <LogOut className="h-4 w-4" /> Sair da conta
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 lg:px-7">
          <ErrorBoundary key={pathname}>{children}</ErrorBoundary>
        </main>
      </div>

      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} role={user?.role} />
    </div>
  );
}
