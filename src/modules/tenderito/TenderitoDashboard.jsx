import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Store, UserCheck, CreditCard, Megaphone, RefreshCw, ArrowRight, DollarSign } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

export default function TenderitoDashboard() {
  const navigate = useNavigate();
  const { supabaseClient } = useProject();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    storesCount: 0,
    customersCount: 0,
    creditsPendingCount: 0,
    carteraPendiente: 0,
    subscriptionRevenue: 0,
    subscriptionMonthRevenue: 0,
    plans: { free: 0, basic: 0, pro: 0 },
  });

  const loadStats = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const [storesRes, custRes, creditsRes, subPayRes] = await Promise.all([
        supabaseClient.from('stores').select('id, subscription_plan'),
        supabaseClient.from('customers').select('id', { count: 'exact', head: true }),
        supabaseClient.from('credits').select('id, amount, status').in('status', ['pending', 'partially_paid']),
        supabaseClient.from('subscription_payments').select('amount_paid, paid_at'),
      ]);

      const stores = storesRes.data || [];
      const credits = creditsRes.data || [];
      const subPayments = !subPayRes.error && subPayRes.data ? subPayRes.data : [];
      const now = new Date();
      let subTotal = 0;
      let subMonth = 0;
      for (const p of subPayments) {
        const amt = Number(p.amount_paid) || 0;
        subTotal += amt;
        if (p.paid_at) {
          const d = new Date(p.paid_at);
          if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
            subMonth += amt;
          }
        }
      }

      setStats({
        storesCount: stores.length,
        customersCount: custRes.count || 0,
        creditsPendingCount: credits.length,
        carteraPendiente: credits.reduce((sum, c) => sum + (Number(c.amount) || 0), 0),
        subscriptionRevenue: subTotal,
        subscriptionMonthRevenue: subMonth,
        plans: {
          free: stores.filter((s) => (s.subscription_plan || 'free') === 'free').length,
          basic: stores.filter((s) => s.subscription_plan === 'basic').length,
          pro: stores.filter((s) => s.subscription_plan === 'pro').length,
        },
      });
    } catch (err) {
      toast.error('Error cargando métricas de Tenderito', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, [supabaseClient]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Store className="h-6 w-6 text-emerald-400" />
            Tenderito Manager — Resumen
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Control de tenderos, clientes, cuentas por cobrar, suscripciones y configuración
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={loadStats} loading={loading} className="gap-2">
          <RefreshCw className="h-3.5 w-3.5" />
          Actualizar
        </Button>
      </div>

      {/* KPI GRID */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <Card className="cursor-pointer hover:border-emerald-500/40" onClick={() => navigate('/tenderito/tenderos')}>
          <CardHeader className="pb-2">
            <span className="text-xs text-slate-400 font-medium">Tenderos / Tiendas</span>
            <CardTitle className="text-2xl font-black text-white">{stats.storesCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] flex flex-wrap gap-1.5">
            <Badge variant="secondary" className="text-[10px]">Free: {stats.plans.free}</Badge>
            <Badge variant="default" className="text-[10px]">Basic: {stats.plans.basic}</Badge>
            <Badge variant="success" className="text-[10px]">Pro: {stats.plans.pro}</Badge>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-emerald-500/40" onClick={() => navigate('/tenderito/clientes')}>
          <CardHeader className="pb-2">
            <span className="text-xs text-slate-400 font-medium">Clientes Totales</span>
            <CardTitle className="text-2xl font-black text-cyan-400">{stats.customersCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-400 flex items-center gap-1">
            <span>Ver directorio</span>
            <ArrowRight className="h-3 w-3" />
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-emerald-500/40" onClick={() => navigate('/tenderito/cuentas')}>
          <CardHeader className="pb-2">
            <span className="text-xs text-slate-400 font-medium">Créditos Activos</span>
            <CardTitle className="text-2xl font-black text-amber-400">{stats.creditsPendingCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-400">
            Pendientes o con abono parcial
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-emerald-500/40" onClick={() => navigate('/tenderito/cuentas')}>
          <CardHeader className="pb-2">
            <span className="text-xs text-slate-400 font-medium">Cartera Registrada</span>
            <CardTitle className="text-xl sm:text-2xl font-black text-emerald-400">
              {formatCurrency(stats.carteraPendiente)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-400">
            Monto total de cuentas activas
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-emerald-500/40 col-span-2 lg:col-span-1" onClick={() => navigate('/tenderito/suscripciones')}>
          <CardHeader className="pb-2">
            <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
              <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
              Ingresos Suscripciones
            </span>
            <CardTitle className="text-xl sm:text-2xl font-black text-emerald-400">
              {formatCurrency(stats.subscriptionRevenue)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-400">
            Este mes: <span className="text-slate-200 font-semibold">{formatCurrency(stats.subscriptionMonthRevenue)}</span>
          </CardContent>
        </Card>
      </div>

      {/* SHORTCUTS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover:border-emerald-500/50 cursor-pointer" onClick={() => navigate('/tenderito/tenderos')}>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-sm">Tenderos</CardTitle>
              <p className="text-xs text-slate-400">Tiendas y planes</p>
            </div>
          </CardHeader>
        </Card>

        <Card className="hover:border-emerald-500/50 cursor-pointer" onClick={() => navigate('/tenderito/clientes')}>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-sm">Clientes</CardTitle>
              <p className="text-xs text-slate-400">Saldos y documentos</p>
            </div>
          </CardHeader>
        </Card>

        <Card className="hover:border-emerald-500/50 cursor-pointer" onClick={() => navigate('/tenderito/cuentas')}>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-sm">Cuentas & Abonos</CardTitle>
              <p className="text-xs text-slate-400">Créditos y pagos</p>
            </div>
          </CardHeader>
        </Card>

        <Card className="hover:border-emerald-500/50 cursor-pointer" onClick={() => navigate('/tenderito/suscripciones')}>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-sm">Suscripciones & Config</CardTitle>
              <p className="text-xs text-slate-400">Planes, parámetros e ingresos</p>
            </div>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
