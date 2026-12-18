import React, { useState, useEffect, useMemo } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  Megaphone,
  RefreshCw,
  Save,
  Edit,
  Plus,
  Trash2,
  DollarSign,
  TrendingUp,
  Receipt,
  Copy,
  AlertTriangle,
  Search,
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { toast } from 'sonner';
import {
  SUBSCRIPTION_PAYMENTS_SQL,
  PLAN_PERIODICITY_SQL,
  toPlainDateInput,
  plainDateToStartOfDayIso,
} from './tenderitoHelpers';

const BILLING_PERIOD_OPTIONS = [
  { value: 'monthly', label: 'Mensual (1 mes)', suffix: '/mes' },
  { value: 'quarterly', label: 'Trimestral (3 meses)', suffix: '/trimestre' },
  { value: 'annual', label: 'Anual (12 meses)', suffix: '/año' },
  { value: 'lifetime', label: 'Ilimitado / Vitalicio', suffix: ' · Vitalicio' },
];

const BILLING_PERIOD_LABELS = {
  monthly: 'Mensual',
  quarterly: 'Trimestral',
  annual: 'Anual',
  lifetime: 'Vitalicio',
};

const DURATION_LABELS = {
  '1_month': '1 mes',
  '3_months': '3 meses',
  custom: 'Fecha específica',
  custom_date: 'Fecha específica',
  vitalicio: 'Vitalicio',
};

const PAYMENT_METHODS = [
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'nequi', label: 'Nequi' },
  { value: 'daviplata', label: 'Daviplata' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'otro', label: 'Otro' },
];

export default function TenderitoSuscripciones() {
  const { supabaseClient } = useProject();
  const [plans, setPlans] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paymentsTableMissing, setPaymentsTableMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [paymentSearch, setPaymentSearch] = useState('');

  // Plan edit/create modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planForm, setPlanForm] = useState({
    id: '',
    name: '',
    description: '',
    price: '0',
    price_text: '$0',
    billing_period: 'monthly',
    customer_limit: '10',
    badge: '',
    sort_order: '1',
    is_active: true,
  });

  // Config create modal
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [newConfigForm, setNewConfigForm] = useState({
    key: '',
    value: '',
    description: '',
  });

  // Payment edit modal
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount_paid: '0',
    payment_method: 'transferencia',
    paid_at: '',
    notes: '',
  });

  const fetchData = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const [plansRes, cfgRes, payRes] = await Promise.all([
        supabaseClient.from('subscription_plans').select('*').order('sort_order', { ascending: true }),
        supabaseClient.from('app_config').select('*').order('key', { ascending: true }),
        supabaseClient
          .from('subscription_payments')
          .select('*, store:stores(store_name, phone)')
          .order('paid_at', { ascending: false })
          .limit(200),
      ]);

      if (plansRes.error) throw plansRes.error;
      if (cfgRes.error) throw cfgRes.error;

      setPlans(plansRes.data || []);
      setConfigs(cfgRes.data || []);

      if (payRes.error) {
        const msg = (payRes.error.message || '').toLowerCase();
        if (payRes.error.code === '42P01' || msg.includes('subscription_payments')) {
          setPaymentsTableMissing(true);
          setPayments([]);
        } else {
          throw payRes.error;
        }
      } else {
        setPaymentsTableMissing(false);
        setPayments(payRes.data || []);
      }
    } catch (err) {
      toast.error('Error cargando parámetros e ingresos', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [supabaseClient]);

  // Revenue KPIs
  const revenueStats = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    let totalRevenue = 0;
    let monthRevenue = 0;

    for (const p of payments) {
      const amt = Number(p.amount_paid) || 0;
      totalRevenue += amt;
      if (p.paid_at) {
        const d = new Date(p.paid_at);
        if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
          monthRevenue += amt;
        }
      }
    }

    return {
      totalRevenue,
      monthRevenue,
      paymentsCount: payments.length,
    };
  }, [payments]);

  const filteredPayments = useMemo(() => {
    const term = paymentSearch.trim().toLowerCase();
    if (!term) return payments;
    return payments.filter((p) => {
      return (
        (p.store?.store_name || '').toLowerCase().includes(term) ||
        (p.plan_id || '').toLowerCase().includes(term) ||
        (p.payment_method || '').toLowerCase().includes(term) ||
        (p.notes || '').toLowerCase().includes(term)
      );
    });
  }, [payments, paymentSearch]);

  // --- Plan CRUD ---
  const openEditPlan = (plan) => {
    setEditingPlan(plan);
    setPlanForm({
      id: plan.id,
      name: plan.name || '',
      description: plan.description || '',
      price: String(plan.price ?? 0),
      price_text: plan.price_text || '',
      billing_period: plan.billing_period || 'monthly',
      customer_limit: String(plan.customer_limit ?? 10),
      badge: plan.badge || '',
      sort_order: String(plan.sort_order ?? 1),
      is_active: plan.is_active !== false,
    });
    setPlanModalOpen(true);
  };

  const openCreatePlan = () => {
    setEditingPlan(null);
    setPlanForm({
      id: '',
      name: '',
      description: '',
      price: '0',
      price_text: '$0/mes',
      billing_period: 'monthly',
      customer_limit: '100',
      badge: '',
      sort_order: String(plans.length + 1),
      is_active: true,
    });
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    setSavingPlan(true);
    try {
      const payload = {
        name: planForm.name.trim(),
        description: planForm.description.trim(),
        price: Number(planForm.price) || 0,
        price_text: planForm.price_text.trim() || formatCurrency(Number(planForm.price) || 0),
        billing_period: planForm.billing_period || 'monthly',
        customer_limit: Math.max(0, parseInt(planForm.customer_limit, 10) || 0),
        badge: planForm.badge.trim() || null,
        sort_order: parseInt(planForm.sort_order, 10) || 0,
        is_active: Boolean(planForm.is_active),
        updated_at: new Date().toISOString(),
      };

      const saveOp = async (dataToSave) => {
        if (editingPlan) {
          return supabaseClient
            .from('subscription_plans')
            .update(dataToSave)
            .eq('id', editingPlan.id);
        }
        const cleanId = planForm.id
          .trim()
          .toLowerCase()
          .replace(/\s+/g, '_')
          .replace(/[^a-z0-9_-]/g, '');
        if (!cleanId) {
          throw new Error('Debes ingresar un identificador válido para el plan');
        }
        return supabaseClient
          .from('subscription_plans')
          .insert({ id: cleanId, ...dataToSave });
      };

      const { error } = await saveOp(payload);
      if (error) {
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('billing_period')) {
          const { billing_period: _ignored, ...fallbackPayload } = payload;
          const { error: fbErr } = await saveOp(fallbackPayload);
          if (fbErr) throw fbErr;
          navigator.clipboard?.writeText(PLAN_PERIODICITY_SQL).catch(() => {});
          toast.warning('Plan guardado sin periodicidad (falta columna en Supabase)', {
            description: 'Se copió el SQL para agregar `billing_period` en subscription_plans.',
          });
        } else {
          throw error;
        }
      } else {
        toast.success(editingPlan ? `Plan "${payload.name}" actualizado` : `Plan "${payload.name}" creado`);
      }

      setPlanModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error('Error guardando plan', { description: err.message });
    } finally {
      setSavingPlan(false);
    }
  };

  // --- App Config CRUD ---
  const handleSaveConfig = async (cfg) => {
    try {
      const { error } = await supabaseClient
        .from('app_config')
        .update({
          value: cfg.value,
          description: cfg.description,
          updated_at: new Date().toISOString(),
        })
        .eq('key', cfg.key);
      if (error) throw error;
      toast.success(`Parámetro "${cfg.key}" actualizado`);
    } catch (err) {
      toast.error('Error guardando parámetro', { description: err.message });
    }
  };

  const handleCreateConfig = async (e) => {
    e.preventDefault();
    const cleanKey = newConfigForm.key
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '');
    if (!cleanKey) {
      toast.error('La clave del parámetro es obligatoria');
      return;
    }

    setSavingConfig(true);
    try {
      const { error } = await supabaseClient.from('app_config').upsert({
        key: cleanKey,
        value: newConfigForm.value,
        description: newConfigForm.description.trim() || null,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      toast.success(`Parámetro "${cleanKey}" guardado`);
      setConfigModalOpen(false);
      setNewConfigForm({ key: '', value: '', description: '' });
      fetchData();
    } catch (err) {
      toast.error('Error creando parámetro', { description: err.message });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleDeleteConfig = async (key) => {
    if (!window.confirm(`¿Eliminar el parámetro "${key}" de app_config?`)) return;
    try {
      const { error } = await supabaseClient.from('app_config').delete().eq('key', key);
      if (error) throw error;
      toast.success(`Parámetro "${key}" eliminado`);
      fetchData();
    } catch (err) {
      toast.error('Error eliminando parámetro', { description: err.message });
    }
  };

  // --- Subscription Payments Edit / Delete ---
  const openEditPayment = (payment) => {
    setEditingPayment(payment);
    setPaymentForm({
      amount_paid: String(payment.amount_paid ?? 0),
      payment_method: payment.payment_method || 'transferencia',
      paid_at: toPlainDateInput(payment.paid_at),
      notes: payment.notes || '',
    });
    setPaymentModalOpen(true);
  };

  const handleSavePayment = async (e) => {
    e.preventDefault();
    if (!editingPayment) return;
    setSavingPayment(true);
    try {
      const amount = Math.max(0, Number(paymentForm.amount_paid) || 0);
      const { error } = await supabaseClient
        .from('subscription_payments')
        .update({
          amount_paid: amount,
          payment_method: paymentForm.payment_method,
          paid_at: paymentForm.paid_at
            ? plainDateToStartOfDayIso(paymentForm.paid_at)
            : editingPayment.paid_at,
          notes: paymentForm.notes.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingPayment.id);

      if (error) throw error;
      toast.success('Pago de suscripción actualizado');
      setPaymentModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error('Error actualizando pago', { description: err.message });
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeletePayment = async (payment) => {
    if (!window.confirm(`¿Eliminar el registro de pago de "${payment.store?.store_name || 'Tienda'}"?`)) {
      return;
    }
    try {
      const { error } = await supabaseClient
        .from('subscription_payments')
        .delete()
        .eq('id', payment.id);
      if (error) throw error;
      toast.success('Registro de pago eliminado');
      fetchData();
    } catch (err) {
      toast.error('Error eliminando pago', { description: err.message });
    }
  };

  const copySqlToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(SUBSCRIPTION_PAYMENTS_SQL);
      toast.success('SQL copiado al portapapeles. Pégalo en Supabase SQL Editor.');
    } catch {
      toast.error('No se pudo copiar automáticamente');
    }
  };

  const hasDefaultMonthsConfig = configs.some((c) => c.key === 'default_subscription_months');

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-violet-400" />
            Suscripciones, Parámetros & Ingresos
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Edición de planes, parámetros de plataforma y control real de ingresos por suscripción
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={fetchData} loading={loading}>
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Actualizar
        </Button>
      </div>

      {/* REVENUE SUMMARY */}
      {paymentsTableMissing ? (
        <Card className="border-amber-500/40 bg-amber-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Falta crear la tabla `subscription_payments` en Tenderito
            </CardTitle>
            <CardDescription className="text-amber-200/80">
              Para registrar y editar lo que cada tienda te ha pagado y calcular tus ingresos reales, ejecuta esta migración SQL en el SQL Editor de tu Supabase de Tenderito.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <pre className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-48">
              {SUBSCRIPTION_PAYMENTS_SQL}
            </pre>
            <div className="flex items-center gap-2">
              <Button variant="primary" size="sm" onClick={copySqlToClipboard}>
                <Copy className="h-3.5 w-3.5 mr-1.5" />
                Copiar SQL
              </Button>
              <Button variant="outline" size="sm" onClick={fetchData}>
                Ya lo ejecuté, verificar
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border-emerald-500/30 bg-emerald-950/10">
            <CardHeader className="pb-1">
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
                Total Ingresado (Suscripciones)
              </span>
              <CardTitle className="text-2xl font-black text-emerald-400">
                {formatCurrency(revenueStats.totalRevenue)}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-[11px] text-slate-400">
              Suma real de pagos registrados y editables
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-indigo-400" />
                Ingresos del Mes Actual
              </span>
              <CardTitle className="text-2xl font-black text-white">
                {formatCurrency(revenueStats.monthRevenue)}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-[11px] text-slate-400">
              Recaudado en el mes en curso
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <Receipt className="h-3.5 w-3.5 text-violet-400" />
                Pagos Registrados
              </span>
              <CardTitle className="text-2xl font-black text-violet-300">
                {revenueStats.paymentsCount}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-[11px] text-slate-400">
              Asignaciones y renovaciones cobradas
            </CardContent>
          </Card>
        </div>
      )}

      {/* PLANS */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider">
            Planes de Suscripción (Parametrizables)
          </h2>
          <Button variant="outline" size="sm" onClick={openCreatePlan} className="h-8 text-xs">
            <Plus className="h-3.5 w-3.5 mr-1" />
            Nuevo Plan
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((plan) => (
            <Card key={plan.id} className="flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{plan.name}</CardTitle>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <Badge variant="outline" className="text-[10px]">
                      {BILLING_PERIOD_LABELS[plan.billing_period] || 'Mensual'}
                    </Badge>
                    {plan.badge && (
                      <Badge variant="default" className="text-[10px]">
                        {plan.badge}
                      </Badge>
                    )}
                    <Badge variant={plan.is_active ? 'success' : 'secondary'} className="text-[10px]">
                      {plan.is_active ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </div>
                </div>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div>
                  <div className="text-xl font-black text-emerald-400">
                    {formatCurrency(plan.price)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Texto app: <span className="text-slate-200">{plan.price_text}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>
                    Límite clientes:{' '}
                    <span className="text-white font-semibold">{plan.customer_limit}</span>
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">id: {plan.id}</span>
                </div>

                <div className="pt-2 border-t border-slate-800 flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1.5"
                    onClick={() => openEditPlan(plan)}
                  >
                    <Edit className="h-3.5 w-3.5" />
                    Editar Parámetros
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* PAYMENT HISTORY */}
      {!paymentsTableMissing && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-sm font-bold text-white">
                Historial de Pagos e Ingresos por Suscripción
              </CardTitle>
              <CardDescription>
                Edita el monto real que pagó cada tienda para mantener tus ingresos exactos
              </CardDescription>
            </div>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Buscar tienda, plan, método..."
                value={paymentSearch}
                onChange={(e) => setPaymentSearch(e.target.value)}
                className="pl-9 w-60 h-9 text-xs"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            {filteredPayments.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No hay pagos registrados todavía. Asigna una suscripción desde{' '}
                <span className="text-emerald-400 font-semibold">Tenderos & Tiendas</span> para registrar ingresos.
              </div>
            ) : (
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/60 border-y border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Tienda</th>
                    <th className="px-4 py-3">Plan / Duración</th>
                    <th className="px-4 py-3">Vigencia</th>
                    <th className="px-4 py-3">Parametrizado</th>
                    <th className="px-4 py-3">Pagado Real</th>
                    <th className="px-4 py-3">Método / Fecha</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredPayments.map((p) => {
                    const expected = Number(p.amount_expected ?? p.expected_amount) || 0;
                    const paid = Number(p.amount_paid) || 0;
                    const diff = paid - expected;
                    return (
                      <tr key={p.id} className="hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-white">
                            {p.store?.store_name || 'Tienda'}
                          </div>
                          {p.notes && (
                            <div className="text-[11px] text-slate-400 truncate max-w-[200px]">
                              {p.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="default" className="text-[10px] uppercase mr-1.5">
                            {p.plan_id}
                          </Badge>
                          <span className="text-slate-400">
                            {DURATION_LABELS[p.duration_type] || p.duration_type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-400">
                          {formatDate(p.period_start)} →{' '}
                          <span className="text-slate-200">
                            {p.period_end ? formatDate(p.period_end) : 'Vitalicio'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-400">{formatCurrency(expected)}</td>
                        <td className="px-4 py-3">
                          <span className="font-bold text-emerald-400">
                            {formatCurrency(paid)}
                          </span>
                          {diff !== 0 && (
                            <span
                              className={`block text-[10px] ${
                                diff < 0 ? 'text-amber-400' : 'text-cyan-400'
                              }`}
                            >
                              {diff > 0 ? '+' : ''}
                              {formatCurrency(diff)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[11px]">
                          <span className="capitalize text-slate-200 block">
                            {p.payment_method || '—'}
                          </span>
                          <span className="text-slate-400">{formatDate(p.paid_at)}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-[11px]"
                              onClick={() => openEditPayment(p)}
                              title="Editar monto pagado"
                            >
                              <Edit className="h-3 w-3 mr-1" />
                              Editar
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-rose-400 hover:text-rose-300"
                              onClick={() => handleDeletePayment(p)}
                              title="Eliminar pago"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {/* APP CONFIG / PARAMETERS */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm font-bold text-white">
              Parámetros de Plataforma (`app_config`)
            </CardTitle>
            <CardDescription>
              WhatsApp de soporte, días de gracia, duración por defecto y variables globales
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!hasDefaultMonthsConfig && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  setNewConfigForm({
                    key: 'default_subscription_months',
                    value: '1',
                    description: 'Duración por defecto en meses al asignar suscripción (1 o 3)',
                  });
                  setConfigModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Parametrizar duración default
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                setNewConfigForm({ key: '', value: '', description: '' });
                setConfigModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Nuevo Parámetro
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {configs.map((cfg, idx) => (
            <div
              key={cfg.key}
              className="flex flex-col lg:flex-row lg:items-center gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800"
            >
              <div className="flex-1 min-w-0 space-y-1.5">
                <span className="font-mono text-xs font-bold text-indigo-400 block">{cfg.key}</span>
                <Input
                  value={cfg.description || ''}
                  placeholder="Descripción del parámetro..."
                  onChange={(e) => {
                    const next = [...configs];
                    next[idx] = { ...cfg, description: e.target.value };
                    setConfigs(next);
                  }}
                  className="h-8 text-[11px] text-slate-300 bg-slate-900/60"
                />
              </div>
              <div className="flex items-center gap-2 lg:w-96">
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
                  title="Guardar parámetro"
                >
                  <Save className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 shrink-0 text-rose-400 hover:text-rose-300"
                  onClick={() => handleDeleteConfig(cfg.key)}
                  title="Eliminar parámetro"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* MODAL: EDIT / CREATE PLAN */}
      <Modal
        isOpen={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={editingPlan ? `Editar Plan: ${editingPlan.name}` : 'Nuevo Plan de Suscripción'}
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          {!editingPlan && (
            <div>
              <label htmlFor="plan-id" className="text-xs font-semibold text-slate-300 block mb-1">
                ID del Plan (slug)
              </label>
              <Input
                id="plan-id"
                name="id"
                value={planForm.id}
                onChange={(e) => setPlanForm({ ...planForm, id: e.target.value })}
                placeholder="ej. basic, pro, enterprise"
                required
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="plan-name" className="text-xs font-semibold text-slate-300 block mb-1">
                Nombre del Plan
              </label>
              <Input
                id="plan-name"
                name="name"
                value={planForm.name}
                onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="plan-badge" className="text-xs font-semibold text-slate-300 block mb-1">
                Etiqueta / Badge (opcional)
              </label>
              <Input
                id="plan-badge"
                name="badge"
                value={planForm.badge}
                onChange={(e) => setPlanForm({ ...planForm, badge: e.target.value })}
                placeholder="Popular, Recomendado..."
              />
            </div>
          </div>

          <div>
            <label htmlFor="plan-desc" className="text-xs font-semibold text-slate-300 block mb-1">
              Descripción
            </label>
            <Input
              id="plan-desc"
              name="description"
              value={planForm.description}
              onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
              required
            />
          </div>

          <fieldset>
            <legend className="text-xs font-semibold text-slate-300 mb-2">
              Periodicidad del Plan
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {BILLING_PERIOD_OPTIONS.map((opt) => {
                const selected = planForm.billing_period === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium cursor-pointer transition-colors text-center ${
                      selected
                        ? 'border-[var(--brand-primary)] bg-[#FFF1E5] text-[#E85D00]'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="billing_period"
                      value={opt.value}
                      checked={selected}
                      onChange={() => {
                        const numericPrice = Number(planForm.price) || 0;
                        const suggestedText =
                          numericPrice > 0
                            ? `${formatCurrency(numericPrice)}${opt.suffix}`
                            : `$0${opt.suffix}`;
                        setPlanForm({
                          ...planForm,
                          billing_period: opt.value,
                          price_text: suggestedText,
                        });
                      }}
                      className="accent-[var(--brand-primary)]"
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="plan-price" className="text-xs font-semibold text-slate-300 block mb-1">
                Precio del Periodo (COP)
              </label>
              <Input
                id="plan-price"
                name="price"
                type="number"
                min="0"
                step="100"
                value={planForm.price}
                onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="plan-price-text" className="text-xs font-semibold text-slate-300 block mb-1">
                Texto de Precio (App)
              </label>
              <Input
                id="plan-price-text"
                name="price_text"
                value={planForm.price_text}
                onChange={(e) => setPlanForm({ ...planForm, price_text: e.target.value })}
                placeholder="$29.900/mes"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="plan-limit" className="text-xs font-semibold text-slate-300 block mb-1">
                Límite de Clientes
              </label>
              <Input
                id="plan-limit"
                name="customer_limit"
                type="number"
                min="1"
                value={planForm.customer_limit}
                onChange={(e) => setPlanForm({ ...planForm, customer_limit: e.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="plan-order" className="text-xs font-semibold text-slate-300 block mb-1">
                Orden de Visualización
              </label>
              <Input
                id="plan-order"
                name="sort_order"
                type="number"
                min="0"
                value={planForm.sort_order}
                onChange={(e) => setPlanForm({ ...planForm, sort_order: e.target.value })}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              id="plan-active"
              name="is_active"
              type="checkbox"
              checked={planForm.is_active}
              onChange={(e) => setPlanForm({ ...planForm, is_active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-[var(--brand-primary)]"
            />
            <label htmlFor="plan-active" className="text-xs text-slate-200 cursor-pointer">
              Plan activo y disponible
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setPlanModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={savingPlan}>
              Guardar Plan
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CREATE APP_CONFIG */}
      <Modal
        isOpen={configModalOpen}
        onClose={() => setConfigModalOpen(false)}
        title="Agregar Parámetro de Plataforma"
      >
        <form onSubmit={handleCreateConfig} className="space-y-4">
          <div>
            <label htmlFor="cfg-key" className="text-xs font-semibold text-slate-300 block mb-1">
              Clave (key)
            </label>
            <Input
              id="cfg-key"
              name="key"
              value={newConfigForm.key}
              onChange={(e) => setNewConfigForm({ ...newConfigForm, key: e.target.value })}
              placeholder="ej. default_subscription_months"
              required
            />
          </div>
          <div>
            <label htmlFor="cfg-value" className="text-xs font-semibold text-slate-300 block mb-1">
              Valor
            </label>
            <Input
              id="cfg-value"
              name="value"
              value={newConfigForm.value}
              onChange={(e) => setNewConfigForm({ ...newConfigForm, value: e.target.value })}
              required
            />
          </div>
          <div>
            <label htmlFor="cfg-desc" className="text-xs font-semibold text-slate-300 block mb-1">
              Descripción
            </label>
            <Input
              id="cfg-desc"
              name="description"
              value={newConfigForm.description}
              onChange={(e) => setNewConfigForm({ ...newConfigForm, description: e.target.value })}
              placeholder="Para qué se utiliza este parámetro..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setConfigModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={savingConfig}>
              Guardar Parámetro
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: EDIT PAYMENT */}
      <Modal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title={`Editar Pago: ${editingPayment?.store?.store_name || ''}`}
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">Plan asignado:</span>
              <span className="font-bold text-white uppercase">{editingPayment?.plan_id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Valor parametrizado:</span>
              <span className="text-slate-200">
                {formatCurrency(editingPayment?.amount_expected ?? editingPayment?.expected_amount)}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="pay-amount" className="text-xs font-semibold text-slate-300 block mb-1">
              Monto Pagado Real (COP)
            </label>
            <Input
              id="pay-amount"
              name="amount_paid"
              type="number"
              min="0"
              step="100"
              value={paymentForm.amount_paid}
              onChange={(e) => setPaymentForm({ ...paymentForm, amount_paid: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pay-method" className="text-xs font-semibold text-slate-300 block mb-1">
                Método de Pago
              </label>
              <select
                id="pay-method"
                name="payment_method"
                value={paymentForm.payment_method}
                onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pay-date" className="text-xs font-semibold text-slate-300 block mb-1">
                Fecha de Pago
              </label>
              <Input
                id="pay-date"
                name="paid_at"
                type="date"
                value={paymentForm.paid_at}
                onChange={(e) => setPaymentForm({ ...paymentForm, paid_at: e.target.value })}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="pay-notes" className="text-xs font-semibold text-slate-300 block mb-1">
              Notas / Referencia
            </label>
            <Input
              id="pay-notes"
              name="notes"
              value={paymentForm.notes}
              onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
              placeholder="Descuento acordado, comprobante, etc."
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setPaymentModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={savingPayment}>
              Actualizar Pago
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
