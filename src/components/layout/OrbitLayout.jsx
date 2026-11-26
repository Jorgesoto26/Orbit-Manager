import React, { useState, useMemo } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { useProjectAuth } from '@/context/ProjectAuthContext';
import { ProjectSwitcherModal } from '@/components/layout/ProjectSwitcherModal';
import {
  LayoutGrid,
  Database,
  Users,
  Terminal,
  Settings,
  LogOut,
  ChevronDown,
  Layers,
  Activity,
  Menu,
  X,
  Building2,
  Receipt,
  ShieldCheck,
  History,
  Store,
  CreditCard,
  Megaphone,
  UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function OrbitLayout() {
  const navigate = useNavigate();
  const { activeProject } = useProject();
  const { isAuthenticated, supportProfile, signOut } = useProjectAuth();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = useMemo(() => {
    const base = [{ label: 'Orbit Hub', path: '/', icon: LayoutGrid, exact: true }];

    if (!activeProject) {
      return base;
    }

    if (activeProject.workspaceType === 'zenda') {
      return [
        ...base,
        { label: 'Dashboard Zenda', path: '/zenda', icon: Activity, exact: true },
        { label: 'Organizaciones', path: '/zenda/organizaciones', icon: Building2 },
        { label: 'Facturación', path: '/zenda/facturacion', icon: Receipt },
        { label: 'Administradores', path: '/zenda/administradores', icon: ShieldCheck },
        { label: 'Usuarios', path: '/zenda/usuarios', icon: Users },
        { label: 'Auditoría & Logs', path: '/zenda/auditoria', icon: History },
        { label: 'Explorador Datos', path: '/explorer', icon: Database },
        { label: 'Ajustes', path: '/settings', icon: Settings },
      ];
    }

    if (activeProject.workspaceType === 'tenderito') {
      return [
        ...base,
        { label: 'Dashboard', path: '/tenderito', icon: Activity, exact: true },
        { label: 'Tenderos', path: '/tenderito/tenderos', icon: Store },
        { label: 'Clientes', path: '/tenderito/clientes', icon: UserCheck },
        { label: 'Cuentas / Créditos', path: '/tenderito/cuentas', icon: CreditCard },
        { label: 'Suscripciones & Config', path: '/tenderito/suscripciones', icon: Megaphone },
        { label: 'Explorador Datos', path: '/explorer', icon: Database },
        { label: 'Ajustes', path: '/settings', icon: Settings },
      ];
    }

    return [
      ...base,
      { label: 'Dashboard', path: '/dashboard', icon: Activity },
      { label: 'Explorador Datos', path: '/explorer', icon: Database },
      { label: 'Usuarios Auth', path: '/users', icon: Users },
      { label: 'Consola RPC', path: '/sql', icon: Terminal },
      { label: 'Ajustes', path: '/settings', icon: Settings },
    ];
  }, [activeProject]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased">
      {/* TOPBAR / HEADER */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3 sm:gap-5 min-w-0">
          {/* Brand Logo */}
          <NavLink to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="relative h-9 w-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-indigo-600/30 group-hover:scale-105 transition-transform">
              <Layers className="h-5 w-5" />
            </div>
            <div className="hidden sm:block">
              <span className="font-extrabold text-base tracking-tight text-white block leading-none">
                Orbit
              </span>
              <span className="text-[10px] text-slate-400 font-mono tracking-wider uppercase">
                Manager Hub
              </span>
            </div>
          </NavLink>

          <div className="h-5 w-[1px] bg-slate-800 hidden sm:block" />

          {/* INSTANCE SWITCHER PILL (ODOO-STYLE) */}
          <button
            onClick={() => setSwitcherOpen(true)}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-800/80 transition-all text-left max-w-[200px] sm:max-w-xs cursor-pointer shadow-xs"
          >
            <div
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: activeProject?.color || '#6366f1' }}
            />
            <div className="min-w-0">
              <span className="text-xs font-bold text-white block truncate leading-tight">
                {activeProject?.name || 'Elegir Proyecto'}
              </span>
              <span className="text-[10px] text-slate-400 truncate block leading-none">
                {activeProject ? activeProject.category : 'Orbit Hub'}
              </span>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0 ml-1" />
          </button>
        </div>

        {/* TOPBAR RIGHT ACTIONS */}
        <div className="flex items-center gap-2.5">
          {activeProject && isAuthenticated && (
            <>
              <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-400 font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="truncate max-w-[140px]">
                  {supportProfile?.email || supportProfile?.nombre || 'Autenticado'}
                </span>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={signOut}
                className="text-slate-400 hover:text-red-400 gap-1.5 text-xs"
                title={`Cerrar sesión en ${activeProject.name}`}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Salir</span>
              </Button>
            </>
          )}

          {/* Mobile hamburger menu */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-slate-400 hover:bg-slate-900"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* BODY WITH SIDEBAR & MAIN */}
      <div className="flex-1 flex overflow-hidden">
        {/* DESKTOP SIDEBAR */}
        <aside className="hidden md:flex w-60 border-r border-slate-800/80 bg-slate-950/60 flex-col p-4 space-y-1 shrink-0 overflow-y-auto">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">
            {activeProject ? `Módulos · ${activeProject.name}` : 'Navegación'}
          </div>
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.exact}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 font-semibold'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900/80'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <div className="mt-auto pt-4 border-t border-slate-900 text-[11px] text-slate-500 px-3">
            <p className="font-mono">Orbit v2.0 • PWA</p>
            <p className="text-[10px] text-slate-600 mt-0.5">Sesiones RLS por proyecto</p>
          </div>
        </aside>

        {/* MOBILE DRAWER */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-slate-950/80 backdrop-blur-sm md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="w-64 bg-slate-900 border-r border-slate-800 h-full p-4 space-y-1.5 overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-xs font-bold text-slate-400 px-3 py-2">
                {activeProject ? activeProject.name : 'Menú Orbit'}
              </div>
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.exact}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${
                        isActive
                          ? 'bg-indigo-600 text-white font-semibold'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        )}

        {/* MAIN OUTLET SCROLLABLE CONTENT */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
          <Outlet />
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-slate-950/95 backdrop-blur-lg border-t border-slate-800/80 flex items-center justify-around px-1">
        {navLinks.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center w-16 h-12 rounded-xl text-[10px] transition-all ${
                  isActive ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                }`
              }
            >
              <Icon className="h-4 w-4 mb-0.5" />
              <span className="truncate max-w-[58px]">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* PROJECT SWITCHER MODAL */}
      <ProjectSwitcherModal
        isOpen={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        onNavigate={(path) => navigate(path)}
      />
    </div>
  );
}
