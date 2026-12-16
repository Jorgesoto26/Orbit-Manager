import React, { useEffect, useState } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { RefreshCw, Power } from 'lucide-react';
import { toast } from 'sonner';

export default function AlDiaAlertas() {
  const { supabaseClient } = useProject();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAlerts = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const { data, error } = await supabaseClient
        .from('city_alerts')
        .select('*')
        .order('city_slug', { ascending: true });
      if (error) throw error;
      setAlerts(data || []);
    } catch (err) {
      toast.error('Error cargando alertas: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, [supabaseClient]);

  const toggleAlert = async (alert) => {
    try {
      const { error } = await supabaseClient
        .from('city_alerts')
        .update({ active: !alert.active, updated_at: new Date().toISOString() })
        .eq('id', alert.id);
      if (error) throw error;
      toast.success(alert.active ? 'Alerta desactivada' : 'Alerta activada');
      await loadAlerts();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Decretos y Alertas por Ciudad</h1>
          <p className="text-sm text-slate-400">
            Administra las medidas temporales de Pico y Placa sincronizadas cada 12 horas en la app.
          </p>
        </div>
        <Button variant="secondary" onClick={loadAlerts} disabled={loading} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Alertas Registradas ({alerts.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="text-sm text-slate-400">Cargando...</p>
          ) : alerts.length === 0 ? (
            <p className="text-sm text-slate-400">No hay alertas registradas en city_alerts.</p>
          ) : (
            alerts.map(a => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-800 bg-slate-900/50"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-100 uppercase text-xs">{a.city_slug}</span>
                    <Badge variant={a.active ? 'success' : 'secondary'}>
                      {a.active ? 'Vigente' : 'Inactiva'}
                    </Badge>
                    <span className="text-xs text-amber-400 font-medium">{a.badge}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-200">{a.title}</p>
                  <p className="text-xs text-slate-400">{a.message}</p>
                  <p className="text-xs text-slate-500">
                    Vigencia: {a.valid_from || '—'} hasta {a.valid_until || 'Indefinida'}
                  </p>
                </div>

                <Button variant="secondary" size="sm" onClick={() => toggleAlert(a)} className="gap-2">
                  <Power className="h-4 w-4" />
                  {a.active ? 'Desactivar' : 'Activar'}
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
