import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Megaphone, AlertTriangle, MousePointerClick, RefreshCw, ArrowRight, Radio } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

export default function AlDiaDashboard() {
  const navigate = useNavigate();
  const { supabaseClient } = useProject();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    activeAds: 0,
    totalClicks: 0,
    adRevenue: 0,
    activeAlerts: 0,
    activeCheckpoints: 0,
  });

  const loadStats = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const nowIso = new Date().toISOString();
      const [adsRes, alertsRes, cpRes] = await Promise.all([
        supabaseClient.from('sponsored_ads').select('id, is_active, starts_at, ends_at, clicks_count, price_cop'),
        supabaseClient.from('city_alerts').select('id, active'),
        supabaseClient
          .from('traffic_checkpoints')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'active')
          .gt('expires_at', nowIso),
      ]);

      const ads = !adsRes.error && adsRes.data ? adsRes.data : [];
      const activeAds = ads.filter(
        a => a.is_active && a.starts_at <= nowIso && a.ends_at >= nowIso
      ).length;
      const totalClicks = ads.reduce((acc, a) => acc + (Number(a.clicks_count) || 0), 0);
      const adRevenue = ads.reduce((acc, a) => acc + (Number(a.price_cop) || 0), 0);
      const alerts = !alertsRes.error && alertsRes.data ? alertsRes.data : [];
      const activeAlerts = alerts.filter(a => a.active).length;

      setStats({
        activeAds,
        totalClicks,
        adRevenue,
        activeAlerts,
        activeCheckpoints: cpRes.count || 0,
      });
    } catch (err) {
      toast.error('Error cargando resumen de Al Día Colombia: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, [supabaseClient]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Al Día Colombia · Panel Admin</h1>
          <p className="text-sm text-slate-400">
            Control de pauta publicitaria propia, decretos de movilidad y reportes viales.
          </p>
        </div>
        <Button variant="secondary" onClick={loadStats} disabled={loading} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold">Pautas Vigentes</p>
              <p className="text-2xl font-bold text-slate-100 mt-1">{stats.activeAds}</p>
            </div>
            <Megaphone className="h-7 w-7 text-blue-400" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold">Clics en Pauta</p>
              <p className="text-2xl font-bold text-slate-100 mt-1">{stats.totalClicks}</p>
            </div>
            <MousePointerClick className="h-7 w-7 text-emerald-400" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold">Decretos / Alertas</p>
              <p className="text-2xl font-bold text-slate-100 mt-1">{stats.activeAlerts}</p>
            </div>
            <AlertTriangle className="h-7 w-7 text-amber-400" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold">Retenes Activos</p>
              <p className="text-2xl font-bold text-slate-100 mt-1">{stats.activeCheckpoints}</p>
            </div>
            <Radio className="h-7 w-7 text-rose-400" />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Publicidad (Carrusel App)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-slate-400">
              Crea y programa anuncios con logo + texto o banner gráfico completo (1024×320 px). Ingreso registrado en pautas: <strong className="text-slate-200">{formatCurrency(stats.adRevenue)}</strong>.
            </p>
            <Button onClick={() => navigate('/al-dia/publicidad')} className="gap-2">
              Administrar Publicidad
              <ArrowRight className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Decretos y Alertas por Ciudad</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-slate-400">
              Actualiza fechas de vigencia de medidas temporales de Pico y Placa (ej. Manizales Decreto 0402) sin lanzar nueva versión de la app.
            </p>
            <Button variant="secondary" onClick={() => navigate('/al-dia/alertas')} className="gap-2">
              Gestionar Alertas
              <ArrowRight className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
