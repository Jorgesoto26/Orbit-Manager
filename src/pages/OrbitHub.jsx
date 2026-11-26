import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { useBiometricAuth } from '@/context/BiometricAuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProjectSwitcherModal } from '@/components/layout/ProjectSwitcherModal';
import {
  Building2,
  Store,
  Newspaper,
  Plus,
  ArrowRight,
  Database,
  Users,
  ShieldCheck,
  Server,
  Activity,
  Layers,
  Sparkles,
  Lock,
  ExternalLink,
} from 'lucide-react';

const ICONS_MAP = {
  Building2: Building2,
  Store: Store,
  Newspaper: Newspaper,
};

export default function OrbitHub() {
  const navigate = useNavigate();
  const { projects, activeProjectId, selectProject } = useProject();
  const { hasBiometrics, isBiometricSupported } = useBiometricAuth();
  const [modalOpen, setModalOpen] = useState(false);

  const handleEnterProject = (projId) => {
    selectProject(projId);
    navigate('/dashboard');
  };

  return (
    <div className="space-y-6 sm:space-y-8 max-w-7xl mx-auto">
      {/* HERO BANNER */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Centro de Control Multiapp</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
              Bienvenido a Orbit Hub
            </h1>
            <p className="text-sm text-slate-400 max-w-xl">
              Selecciona una aplicación para gestionar sus usuarios, bases de datos Supabase, facturación y soporte técnico en tiempo real.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700/80 text-xs text-slate-300">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>
                {hasBiometrics ? 'Biometría Activa' : 'Bóveda Cifrada'}
              </span>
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

      {/* METRIC STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 backdrop-blur-sm">
          <span className="text-[11px] font-medium text-slate-400 block uppercase tracking-wider">Apps Registradas</span>
          <span className="text-xl sm:text-2xl font-black text-white mt-1 block">{projects.length}</span>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 backdrop-blur-sm">
          <span className="text-[11px] font-medium text-slate-400 block uppercase tracking-wider">Conectadas a Supabase</span>
          <span className="text-xl sm:text-2xl font-black text-emerald-400 mt-1 block">
            {projects.filter(p => !!p.supabaseUrl).length}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 backdrop-blur-sm">
          <span className="text-[11px] font-medium text-slate-400 block uppercase tracking-wider">Seguridad Local</span>
          <span className="text-xl sm:text-2xl font-black text-indigo-400 mt-1 block">AES-256</span>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 backdrop-blur-sm">
          <span className="text-[11px] font-medium text-slate-400 block uppercase tracking-wider">Modo PWA</span>
          <span className="text-xl sm:text-2xl font-black text-cyan-400 mt-1 block">Instalable</span>
        </div>
      </div>

      {/* APPLICATIONS GRID */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Layers className="h-5 w-5 text-indigo-400" />
            Tus Aplicaciones
          </h2>
          <span className="text-xs text-slate-400">
            Haz clic en cualquier app para iniciar sesión de manager
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {projects.map((proj) => {
            const IconComp = ICONS_MAP[proj.icon] || Server;
            const isCurrent = proj.id === activeProjectId;
            const isConfigured = !!proj.supabaseUrl;

            return (
              <Card
                key={proj.id}
                className={`relative overflow-hidden transition-all duration-200 hover:border-indigo-500/50 hover:shadow-2xl group flex flex-col justify-between ${
                  isCurrent ? 'ring-2 ring-indigo-500/50 border-indigo-500/40 bg-slate-900/80' : ''
                }`}
              >
                {/* Accent Top Border */}
                <div
                  className="h-1.5 w-full absolute top-0 left-0"
                  style={{ backgroundColor: proj.color || '#6366f1' }}
                />

                <CardHeader className="pt-6">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 shadow-md transition-transform group-hover:scale-105"
                      style={{
                        backgroundColor: `${proj.color || '#6366f1'}20`,
                        color: proj.color || '#6366f1',
                      }}
                    >
                      <IconComp className="h-6 w-6" />
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      {isCurrent && (
                        <Badge variant="default" className="text-[10px]">
                          Activo en barra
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
                      <span className="text-slate-400">Estado Conexión</span>
                      {isConfigured ? (
                        <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          Conectado
                        </span>
                      ) : (
                        <span className="text-amber-400">Requiere configuración</span>
                      )}
                    </div>
                    {isConfigured && (
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                        <span>Host</span>
                        <span className="truncate max-w-[140px]">
                          {proj.supabaseUrl.replace('https://', '')}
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
                    Credenciales
                  </Button>

                  <Button
                    variant={isCurrent ? 'primary' : 'default'}
                    size="sm"
                    className="gap-2 text-xs font-semibold"
                    onClick={() => handleEnterProject(proj.id)}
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
              Añade un nuevo proyecto de Supabase en 30 segundos
            </p>
          </div>
        </div>
      </div>

      <ProjectSwitcherModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
