import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  Building2,
  Users,
  ShieldCheck,
  Receipt,
  RefreshCw,
  Wallet,
  History,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { formatCurrency, timeAgo } from '@/lib/utils';
import { toast } from 'sonner';

export default function ZendaDashboard() {
  const navigate = useNavigate();
  const { supabaseClient } = useProject();
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({
    orgs_total: 0,
    orgs_activas: 0,
    orgs_suspendidas: 0,
    total_admins: 0,
    total_vendedores: 0,
    total_clientes: 0,
    cajas_abiertas: 0,
    cartera_total: 0,
  });
  const [recentActivity, setRecentActivity] = useState([]);

  const loadData = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      // 1. Try RPC first
      let loaded = false;
      try {
        const { data: rpcData, error: rpcErr } = await supabaseClient.rpc('manager_get_dashboard_metrics', {
          p_organizacion_id: null,
        });
        if (!rpcErr && rpcData) {
          setMetrics(rpcData);
          loaded = true;
        }
      } catch {
        // Fallback below
      }

      if (!loaded) {
        const [orgsRes, profRes, clientsRes, cajasRes] = await Promise.all([
          supabaseClient.from('organizaciones').select('id, estado'),
          supabaseClient.from('profiles').select('id, rol'),
          supabaseClient.from('clients').select('id', { count: 'exact', head: true }),
          supabaseClient.from('cajas').select('id, estado, saldo_actual').eq('estado', 'abierta'),
        ]);

        const orgs = orgsRes.data || [];
        const profs = profRes.data || [];
        const cajas = cajasRes.data || [];

        setMetrics({
          orgs_total: orgs.length,
          orgs_activas: orgs.filter((o) => (o.estado || 'activa') === 'activa').length,
          orgs_suspendidas: orgs.filter((o) => o.estado === 'suspendida').length,
          total_admins: profs.filter((p) => p.rol === 'admin').length,
          total_vendedores: profs.filter((p) => p.rol === 'vendedor').length,
          total_clientes: clientsRes.count || 0,
          cajas_abiertas: cajas.length,
          cartera_total: cajas.reduce((acc, c) => acc + (Number(c.saldo_actual) || 0), 0),
        });
      }

      const { data: auditData } = await supabaseClient
        .from('auditoria_soporte')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(6);

      setRecentActivity(auditData || []);
    } catch (err) {
      toast.error('Error cargando métricas de Zenda', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [supabaseClient]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Building2 className="h-6 w-6 text-blue-400" />
            Zenda Manager — Resumen
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Estado en tiempo real de organizaciones, cajas, usuarios y facturación
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={loadData} loading={loading} className="gap-2">
          <RefreshCw className="h-3.5 w-3.5" />
          Actualizar
        </Button>
      </div>

      {/* KPI GRID */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="cursor-pointer hover:border-blue-500/40" onClick={() => navigate('/zenda/organizaciones')}>
          <CardHeader className="pb-2">
            <span className="text-xs text-slate-400 font-medium">Organizaciones</span>
            <CardTitle className="text-2xl font-black text-white">{metrics.orgs_total}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] flex items-center gap-2">
            <Badge variant="success" className="text-[10px]">{metrics.orgs_activas} activas</Badge>
            {metrics.orgs_suspendidas > 0 && (
              <Badge variant="destructive" className="text-[10px]">{metrics.orgs_suspendidas} susp.</Badge>
            )}
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-blue-500/40" onClick={() => navigate('/zenda/administradores')}>
          <CardHeader className="pb-2">
            <span className="text-xs text-slate-400 font-medium">Admins & Vendedores</span>
            <CardTitle className="text-2xl font-black text-white">
              {(metrics.total_admins || 0) + (metrics.total_vendedores || 0)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-400">
            {metrics.total_admins} admins · {metrics.total_vendedores} vendedores
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <span className="text-xs text-slate-400 font-medium">Cajas Abiertas</span>
            <CardTitle className="text-2xl font-black text-emerald-400">{metrics.cajas_abiertas}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-400">
            Clientes: {metrics.total_clientes}
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-blue-500/40" onClick={() => navigate('/zenda/facturacion')}>
          <CardHeader className="pb-2">
            <span className="text-xs text-slate-400 font-medium">Cartera / Saldo</span>
            <CardTitle className="text-xl sm:text-2xl font-black text-blue-400">
              {formatCurrency(metrics.cartera_total)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-400 flex items-center gap-1">
            <span>Ir a Facturación</span>
            <ArrowRight className="h-3 w-3" />
          </CardContent>
        </Card>
      </div>

      {/* QUICK ACCESS MODULES */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="hover:border-blue-500/50 cursor-pointer" onClick={() => navigate('/zenda/organizaciones')}>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-sm">Organizaciones</CardTitle>
              <p className="text-xs text-slate-400">Crear, editar, suspender empresas</p>
            </div>
          </CardHeader>
        </Card>

        <Card className="hover:border-blue-500/50 cursor-pointer" onClick={() => navigate('/zenda/facturacion')}>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-sm">Facturación & Pagos</CardTitle>
              <p className="text-xs text-slate-400">Aprobar comprobantes y facturas</p>
            </div>
          </CardHeader>
        </Card>

        <Card className="hover:border-blue-500/50 cursor-pointer" onClick={() => navigate('/zenda/auditoria')}>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
              <History className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-sm">Auditoría & Cajas</CardTitle>
              <p className="text-xs text-slate-400">Trazabilidad de soporte y movimientos</p>
            </div>
          </CardHeader>
        </Card>
      </div>

      {/* RECENT AUDIT ACTIVITY */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
            <History className="h-4 w-4 text-blue-400" />
            Actividad Reciente de Soporte
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={() => navigate('/zenda/auditoria')} className="text-xs">
            Ver todo
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No hay registros de auditoría recientes.</p>
          ) : (
            recentActivity.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/70 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-white block truncate">{log.accion || log.modulo}</span>
                  <span className="text-slate-400 text-[11px] truncate block">{log.detalle || log.usuario_email}</span>
                </div>
                <span className="text-[11px] text-slate-500 shrink-0 ml-3">{timeAgo(log.created_at)}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
