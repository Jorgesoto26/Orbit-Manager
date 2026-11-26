import React, { useState, useEffect } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Megaphone, RefreshCw, Save } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

export default function TenderitoSuscripciones() {
  const { supabaseClient } = useProject();
  const [plans, setPlans] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const [plansRes, cfgRes] = await Promise.all([
        supabaseClient.from('subscription_plans').select('*').order('sort_order', { ascending: true }),
        supabaseClient.from('app_config').select('*').order('key', { ascending: true }),
      ]);
      setPlans(plansRes.data || []);
      setConfigs(cfgRes.data || []);
    } catch (err) {
      toast.error('Error cargando planes y configuración', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [supabaseClient]);

  const handleSaveConfig = async (cfg) => {
    try {
      const { error } = await supabaseClient
        .from('app_config')
        .update({ value: cfg.value, updated_at: new Date().toISOString() })
        .eq('key', cfg.key);
      if (error) throw error;
      toast.success(`Parámetro "${cfg.key}" actualizado`);
    } catch (err) {
      toast.error('Error guardando parámetro', { description: err.message });
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-violet-400" />
            Suscripciones, Publicidad & Configuración
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Planes parametrizables y variables de plataforma (`app_config`)
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={fetchData} loading={loading}>
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Actualizar
        </Button>
      </div>

      {/* PLANS */}
      <div>
        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">
          Planes de Suscripción
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((plan) => (
            <Card key={plan.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{plan.name}</CardTitle>
                  {plan.badge && <Badge variant="default" className="text-[10px]">{plan.badge}</Badge>}
                </div>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="text-xl font-black text-emerald-400">
                  {plan.price_text || formatCurrency(plan.price)}
                </div>
                <p className="text-slate-400">
                  Límite clientes: <span className="text-white font-semibold">{plan.customer_limit}</span>
                </p>
                <Badge variant={plan.is_active ? 'success' : 'secondary'} className="text-[10px]">
                  {plan.is_active ? 'Activo' : 'Inactivo'}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* APP CONFIG / PUBLICIDAD & ESTADOS */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold text-white">
            Parámetros de Plataforma & Estados (`app_config`)
          </CardTitle>
          <CardDescription>
            WhatsApp de soporte, días de gracia y textos dinámicos de la app
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {configs.map((cfg, idx) => (
            <div
              key={cfg.key}
              className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800"
            >
              <div className="flex-1 min-w-0">
                <span className="font-mono text-xs font-bold text-indigo-400 block">{cfg.key}</span>
                <span className="text-[11px] text-slate-400 block">{cfg.description}</span>
              </div>
              <div className="flex items-center gap-2 sm:w-80">
                <Input
                  value={cfg.value}
                  onChange={(e) => {
                    const next = [...configs];
                    next[idx] = { ...cfg, value: e.target.value };
                    setConfigs(next);
                  }}
                  className="h-9 text-xs"
                />
                <Button
                  variant="primary"
                  size="sm"
                  className="h-9 shrink-0"
                  onClick={() => handleSaveConfig(cfg)}
                >
                  <Save className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
