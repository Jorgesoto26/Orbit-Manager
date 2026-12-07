import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Users,
  ShieldCheck,
  UserCheck,
  AlertTriangle,
  ArrowUpRight,
  RefreshCw,
  Clock,
  Layers,
  Receipt,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { getDashboardMetrics, getRecentActivity } from '@/modules/zenda/services/metricsService';
import { getPendingApprovals } from '@/modules/zenda/services/billingManagerService';
import { useSupport } from '@/modules/zenda/context/SupportContext';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export default function ZendaDashboard() {
  const { selectedOrgId, selectedOrg } = useSupport();
  const [metrics, setMetrics] = useState(null);
  const [activity, setActivity] = useState([]);
  const [pendingBillingCount, setPendingBillingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [metricsData, activityData, pendingBilling] = await Promise.all([
        getDashboardMetrics(selectedOrgId),
        getRecentActivity(8),
        getPendingApprovals().catch(() => ({ data: [] })),
      ]);
      setMetrics(metricsData);
      setActivity(activityData);
      setPendingBillingCount(pendingBilling?.data?.length || 0);
    } catch (err) {
      console.error('Error cargando dashboard:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedOrgId]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Dashboard General</h1>
          <p className="text-sm text-slate-400 mt-1">
            {selectedOrgId ? (
              <span>
                Visualizando métricas consolidadas de la organización:{' '}
                <strong className="text-white">{selectedOrg?.nombre || 'Seleccionada'}</strong>
              </span>
            ) : (
              'Monitoreo y supervisión consolidada de toda la plataforma Zenda'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            loading={refreshing}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden xs:inline">Actualizar</span>
            <span className="xs:hidden">Recargar</span>
          </Button>
          <Link to="/zenda/organizaciones">
            <Button size="sm" className="gap-1.5">
              <Building2 className="h-4 w-4" />
              <span>Ver Organizaciones</span>
            </Button>
          </Link>
        </div>
      </div>

      {pendingBillingCount > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/35 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-200">
                {pendingBillingCount} {pendingBillingCount === 1 ? 'comprobante de pago pendiente' : 'comprobantes de pago pendientes'} de validación
              </h4>
              <p className="text-xs text-amber-300/80 mt-0.5">
                Hay transferencias reportadas por administradores de organizaciones esperando conciliación.
              </p>
            </div>
          </div>
          <Link to="/zenda/facturacion?tab=aprobaciones" className="self-end sm:self-center shrink-0">
            <Button size="sm" className="bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs gap-1.5 border-amber-500/30">
              <span>Revisar Bandeja</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover:border-slate-700 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Organizaciones
            </CardTitle>
            <div className="h-8 w-8 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center">
              <Building2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {loading ? '—' : metrics?.orgs_activas ?? 0}
            </div>
            <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
              <span className="text-emerald-400 font-medium">
                {metrics?.orgs_activas ?? 0} activas
              </span>
              <span>·</span>
              <span className="text-amber-400 font-medium">
                {metrics?.orgs_suspendidas ?? 0} suspendidas
              </span>
              <span>·</span>
              <span>{metrics?.orgs_total ?? 0} total</span>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:border-slate-700 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Administradores
            </CardTitle>
            <div className="h-8 w-8 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {loading ? '—' : metrics?.total_admins ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Responsables de franquicias y equipos
            </p>
          </CardContent>
        </Card>

        <Card className="hover:border-slate-700 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Vendedores Activos
            </CardTitle>
            <div className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <UserCheck className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {loading ? '—' : metrics?.total_vendedores ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Rutas y cobros en campo
            </p>
          </CardContent>
        </Card>

        <Card className="hover:border-slate-700 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Clientes Registrados
            </CardTitle>
            <div className="h-8 w-8 rounded-lg bg-purple-500/15 text-purple-400 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {loading ? '—' : metrics?.total_clientes ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Titulares de cartera y créditos
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-blue-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Cartera Total Activa
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {loading ? '—' : formatCurrency(metrics?.cartera_total ?? 0)}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Saldo pendiente de cobro en créditos vigentes
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-red-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Saldo Vencido (Mora)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-400">
              {loading ? '—' : formatCurrency(metrics?.saldo_vencido ?? 0)}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Cuotas con fecha de vencimiento anterior a hoy
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Cajas Abiertas Hoy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {loading ? '—' : metrics?.cajas_abiertas ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Turnos de cobro y ventas actualmente operando
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-2">
            <div>
              <CardTitle className="text-base font-semibold text-white">
                Últimas Transacciones Registradas
              </CardTitle>
              <p className="text-xs text-slate-400 mt-0.5">
                Movimientos de caja reportados por las organizaciones
              </p>
            </div>
            <Link
              to="/zenda/auditoria"
              className="text-xs font-medium text-blue-400 hover:text-blue-300 flex items-center gap-1 self-start sm:self-auto"
            >
              <span>Ver auditoría completa</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="pt-4 p-0">
            {activity.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No hay movimientos registrados recientemente.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {activity.map((mov) => {
                  const usuario = mov.caja?.usuario;
                  const org = usuario?.organizacion;
                  const isIngreso = ['ingreso', 'pago'].includes(mov.tipo);
                  return (
                    <div
                      key={mov.id}
                      className="flex items-center justify-between p-3 sm:p-4 hover:bg-slate-800/40 transition-colors gap-3"
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div
                          className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                            isIngreso
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-slate-800 text-slate-300 border border-slate-700'
                          }`}
                        >
                          {isIngreso ? '+' : '-'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-slate-200 truncate">
                            {mov.descripcion || `Movimiento de tipo ${mov.tipo}`}
                          </p>
                          <p className="text-[11px] sm:text-xs text-slate-400 flex flex-wrap items-center gap-1 sm:gap-1.5 mt-0.5">
                            <span className="truncate">
                              {usuario?.nombre || 'Usuario'} ({usuario?.rol || 'vendedor'})
                            </span>
                            {org?.nombre && (
                              <>
                                <span>·</span>
                                <span className="text-blue-400 font-medium truncate">{org.nombre}</span>
                              </>
                            )}
                            <span>·</span>
                            <span>{formatDateTime(mov.fecha)}</span>
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`text-xs sm:text-sm font-bold ${
                            isIngreso ? 'text-emerald-400' : 'text-slate-200'
                          }`}
                        >
                          {isIngreso ? '+' : '-'} {formatCurrency(mov.monto)}
                        </span>
                        <Badge variant="secondary" className="block mt-1 text-[9px] sm:text-[10px] w-fit ml-auto py-0">
                          {mov.tipo}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3 border-b border-slate-800">
              <CardTitle className="text-sm font-semibold text-white flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <span>Diagnóstico Operativo</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-3">
                <Clock className="h-4 w-4 text-slate-400 mt-0.5" />
                <div className="flex-1 text-xs">
                  <p className="font-semibold text-slate-200">Apertura de Cajas</p>
                  <p className="text-slate-400 mt-0.5">
                    Modo configurado predominantemente: <strong className="text-slate-200">Admin Masivo</strong>.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-3">
                <Layers className="h-4 w-4 text-slate-400 mt-0.5" />
                <div className="flex-1 text-xs">
                  <p className="font-semibold text-slate-200">Parámetros Globales</p>
                  <p className="text-slate-400 mt-0.5">
                    Catálogo unificado para intereses, plazos y conceptos de gastos.
                  </p>
                </div>
              </div>

              <Link to="/zenda/soporte" className="block pt-2">
                <Button variant="outline" className="w-full text-xs justify-between">
                  <span>Ir a Centro de Soporte Técnico</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-[#EE272D]/20 via-slate-900 to-slate-950 border-[#EE272D]/30">
            <CardContent className="p-5 space-y-2">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#C9A86A]">
                Buenas Prácticas
              </span>
              <h4 className="text-sm font-bold text-white">Integridad de Cartera</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Recuerda que suspender una organización previene la emisión de nuevos créditos, pero
                preserva el historial contable y los saldos para su recuperación.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
