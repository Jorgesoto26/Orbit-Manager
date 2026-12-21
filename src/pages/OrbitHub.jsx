import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProjectSwitcherModal } from '@/components/layout/ProjectSwitcherModal';
import { resolveBrandTheme } from '@/lib/brandThemes';
import {
  Building2,
  Store,
  Newspaper,
  Plus,
  ArrowRight,
  ShieldCheck,
  Server,
  Layers,
  Sparkles,
} from 'lucide-react';

const ICONS_MAP = {
  Building2,
  Store,
  Newspaper,
};

export default function OrbitHub() {
  const navigate = useNavigate();
  const { projects, activeProjectId, selectProject } = useProject();
  const [modalOpen, setModalOpen] = useState(false);

  const handleEnterProject = (proj) => {
    selectProject(proj.id);
    if (proj.workspaceType === 'zenda') {
      navigate('/zenda');
    } else if (proj.workspaceType === 'tenderito') {
      navigate('/tenderito');
    } else if (proj.workspaceType === 'al-dia-colombia') {
      navigate('/al-dia');
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 max-w-7xl mx-auto">
      {/* HERO BANNER */}
      <div
        className="relative overflow-hidden rounded-3xl border p-6 sm:p-8 shadow-2xl"
        style={{
          backgroundColor: 'var(--brand-surface)',
          borderColor: 'var(--brand-border)',
        }}
      >
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Centro de Control Multiapp</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
              Orbit Manager Hub
            </h1>
            <p className="text-sm text-slate-400 max-w-xl">
              Elige un proyecto para autenticarte con su superusuario de Supabase y operar sus módulos específicos respetando sus políticas RLS.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700/80 text-xs text-slate-300">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Auth RLS por Proyecto</span>
            </div>
            <Button
              variant="primary"
              size="default"
              className="gap-2 shadow-lg"
              onClick={() => setModalOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Conectar Nueva App
            </Button>
          </div>
        </div>
      </div>

      {/* APPLICATIONS GRID */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Layers className="h-5 w-5 text-indigo-400" />
            Ecosistema de Aplicaciones
          </h2>
          <span className="text-xs text-slate-400">
            Sesiones independientes por base de datos
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {projects.map((proj) => {
            const IconComp = ICONS_MAP[proj.icon] || Server;
            const theme = resolveBrandTheme(proj);
            const logoSrc = proj.logo || theme.logo;
            const isCurrent = proj.id === activeProjectId;
            const isConfigured = !!proj.supabaseUrl && !!proj.anonKey;

            return (
              <Card
                key={proj.id}
                className="relative overflow-hidden transition-all duration-200 hover:shadow-2xl group flex flex-col justify-between"
                style={{
                  borderColor: isCurrent ? theme.primary : undefined,
                  boxShadow: isCurrent ? `0 0 0 1px ${theme.primary}, 0 16px 32px -12px ${theme.glow}` : undefined,
                }}
              >
                <div
                  className="h-1.5 w-full absolute top-0 left-0"
                  style={{ backgroundColor: theme.primary }}
                />

                <CardHeader className="pt-6">
                  <div className="flex items-start justify-between gap-3">
                    {logoSrc ? (
                      <div
                        className="h-12 w-12 rounded-2xl overflow-hidden flex items-center justify-center shrink-0 shadow-md transition-transform group-hover:scale-105 bg-slate-900 border"
                        style={{
                          borderColor: theme.border,
                          boxShadow: `0 6px 18px ${theme.glow}`,
                        }}
                      >
                        <img src={logoSrc} alt={proj.name} className="h-full w-full object-cover" />
                      </div>
                    ) : (
                      <div
                        className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 shadow-md transition-transform group-hover:scale-105"
                        style={{
                          backgroundColor: `${theme.primary}20`,
                          color: theme.primary,
                        }}
                      >
                        <IconComp className="h-6 w-6" />
                      </div>
                    )}

                    <div className="flex flex-col items-end gap-1">
                      {isCurrent && (
                        <Badge variant="default" className="text-[10px]">
                          Seleccionado
                        </Badge>
                      )}
                      <Badge variant="secondary" className="text-[10px]">
                        {proj.category || 'SaaS'}
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-3">
                    <CardTitle className="text-lg font-extrabold text-white group-hover:text-indigo-400 transition-colors">
                      {proj.name}
                    </CardTitle>
                    <CardDescription className="line-clamp-2 mt-1">
                      {proj.tagline || 'Plataforma conectada a Supabase'}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Conexión Supabase</span>
                      {isConfigured ? (
                        <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          Listo
                        </span>
                      ) : (
                        <span className="text-amber-400">Pendiente URL/Key</span>
                      )}
                    </div>
                    {isConfigured && (
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                        <span>Host</span>
                        <span className="truncate max-w-[150px]">
                          {proj.supabaseUrl.replace('https://', '')}
                        </span>
                      </div>
                    )}
                    {proj.defaultEmail && (
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>Superusuario</span>
                        <span className="font-mono text-indigo-300 truncate max-w-[150px]">
                          {proj.defaultEmail}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>

                <CardFooter className="pt-0 flex items-center justify-between gap-2 border-t border-slate-800/50 mt-2 p-4">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => {
                      selectProject(proj.id);
                      navigate('/settings');
                    }}
                  >
                    Configurar
                  </Button>

                  <Button
                    variant={isCurrent ? 'primary' : 'default'}
                    size="sm"
                    className="gap-2 text-xs font-semibold"
                    onClick={() => handleEnterProject(proj)}
                  >
                    <span>Ingresar</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}

          {/* ADD CARD PROMPT */}
          <div
            onClick={() => setModalOpen(true)}
            className="rounded-2xl border-2 border-dashed border-slate-800 hover:border-indigo-500/60 bg-slate-900/20 hover:bg-slate-900/50 p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all min-h-[220px] group"
          >
            <div className="h-12 w-12 rounded-2xl bg-slate-800 group-hover:bg-indigo-600/20 text-slate-400 group-hover:text-indigo-400 flex items-center justify-center mb-3 transition-colors">
              <Plus className="h-6 w-6" />
            </div>
            <h3 className="font-bold text-sm text-white group-hover:text-indigo-400 transition-colors">
              Conectar Otra Aplicación
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-xs">
              Añade un nuevo proyecto de Supabase en segundos
            </p>
          </div>
        </div>
      </div>

      <ProjectSwitcherModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onNavigate={(path) => navigate(path)}
      />
    </div>
  );
}
