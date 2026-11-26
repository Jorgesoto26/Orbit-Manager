import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Activity,
  Database,
  Users,
  Terminal,
  ShieldCheck,
  Server,
  ArrowRight,
  RefreshCw,
  ExternalLink,
  Sliders,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';

export default function ProjectDashboard() {
  const navigate = useNavigate();
  const { activeProject, supabaseClient } = useProject();
  const [checking, setChecking] = useState(false);
  const [stats, setStats] = useState({
    status: 'checking',
    latency: null,
    usersCount: null,
    tablesSample: [],
  });

  const runHealthCheck = async () => {
    if (!supabaseClient) {
      setStats({ status: 'no_config', latency: null, usersCount: null, tablesSample: [] });
      return;
    }
    setChecking(true);
    const start = performance.now();
    try {
      // 1. Ping Auth API
      const { data: authData, error: authError } = await supabaseClient.auth.getSession();
      const end = performance.now();
      const latencyMs = Math.round(end - start);

      setStats({
        status: authError ? 'degraded' : 'healthy',
        latency: latencyMs,
        usersCount: 'Activo',
        tablesSample: ['usuarios', 'organizaciones', 'logs', 'configuraciones'],
      });
      toast.success('Diagnóstico de conexión completado');
    } catch (err) {
      setStats({ status: 'error', latency: null, usersCount: 0, tablesSample: [] });
      toast.error('Fallo en la prueba de conexión');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    runHealthCheck();
  }, [activeProject?.id]);

  if (!activeProject) {
    return (
      <div className="text-center py-20">
        <p className="text-slate-400">No hay ningún proyecto seleccionado.</p>
        <Button onClick={() => navigate('/')} className="mt-4">
          Ir a Orbit Hub
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3.5">
          <div
            className="h-12 w-12 rounded-2xl flex items-center justify-center text-white shadow-lg shrink-0"
            style={{ backgroundColor: activeProject.color || '#6366f1' }}
          >
            <Server className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-white">{activeProject.name}</h1>
              <Badge variant="secondary">{activeProject.category || 'Aplicación'}</Badge>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">{activeProject.tagline || 'Dashboard de Administración'}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={runHealthCheck}
            loading={checking}
            className="gap-2"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Diagnosticar
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={() => navigate('/settings')}
          >
            Configuración
          </Button>
        </div>
      </div>

      {/* HEALTH STATUS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <span className="text-xs font-semibold text-slate-400">Estado de Supabase</span>
            <div className="flex items-center justify-between mt-1">
              {stats.status === 'healthy' ? (
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-base">
                  <CheckCircle2 className="h-5 w-5" />
                  Operativo (Online)
                </div>
              ) : stats.status === 'no_config' ? (
                <div className="flex items-center gap-2 text-amber-400 font-bold text-base">
                  <AlertCircle className="h-5 w-5" />
                  Sin Credenciales
                </div>
              ) : (
                <div className="flex items-center gap-2 text-slate-300 font-bold text-base">
                  Verificando...
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-500 font-mono">
            {activeProject.supabaseUrl || 'Configura la URL en Ajustes'}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <span className="text-xs font-semibold text-slate-400">Latencia API</span>
            <div className="text-xl font-black text-white mt-1">
              {stats.latency ? `${stats.latency} ms` : '—'}
            </div>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-500">
            Respuesta promedio de PostgREST y Auth
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <span className="text-xs font-semibold text-slate-400">Nivel de Acceso</span>
            <div className="text-base font-bold text-white mt-1 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-400" />
              {activeProject.serviceRoleKey ? 'Superadmin (Service Role)' : 'Anon (Bypass limitado)'}
            </div>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-500">
            {activeProject.serviceRoleKey
              ? 'Control total sobre RLS y Auth'
              : 'Solo tablas públicas permitidas'}
          </CardContent>
        </Card>
      </div>

      {/* QUICK ACTIONS MODULE GRID */}
      <div>
        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">
          Módulos de Gestión
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            onClick={() => navigate('/explorer')}
            className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900/90 transition-all cursor-pointer group"
          >
            <div className="h-10 w-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Database className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-white group-hover:text-indigo-400 transition-colors">
              Explorador de Tablas
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Inspecciona registros, filtra campos, edita datos y elimina filas en tiempo real.
            </p>
          </div>

          <div
            onClick={() => navigate('/users')}
            className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900/90 transition-all cursor-pointer group"
          >
            <div className="h-10 w-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Users className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-white group-hover:text-cyan-400 transition-colors">
              Gestor de Usuarios
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Ver usuarios registrados en `auth.users`, reestablecer contraseñas y ver metadatos.
            </p>
          </div>

          <div
            onClick={() => navigate('/sql')}
            className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900/90 transition-all cursor-pointer group"
          >
            <div className="h-10 w-10 rounded-xl bg-violet-500/10 text-violet-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Terminal className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-white group-hover:text-violet-400 transition-colors">
              Consola SQL & RPC
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Ejecución de llamadas de mantenimiento y procedimientos remotos almacenados.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
