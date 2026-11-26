import React, { useState, useEffect, useMemo } from 'react';
import { useProject } from '@/context/ProjectContext';
import { useProjectAuth } from '@/context/ProjectAuthContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Store, Search, RefreshCw, Edit, Phone, Calendar, DollarSign } from 'lucide-react';
import { formatDate, formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import {
  getTodayPlainDate,
  addMonthsToPlainDate,
  toPlainDateInput,
  plainDateToStartOfDayIso,
  plainDateToEndOfDayIso,
} from './tenderitoHelpers';

const PAYMENT_METHODS = [
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'nequi', label: 'Nequi' },
  { value: 'daviplata', label: 'Daviplata' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'otro', label: 'Otro' },
];

export default function TenderitoTenderos() {
  const { supabaseClient } = useProject();
  const { user } = useProjectAuth();
  const [stores, setStores] = useState([]);
  const [plans, setPlans] = useState([]);
  const [defaultMonths, setDefaultMonths] = useState(1);
  const [paymentsByStore, setPaymentsByStore] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingStore, setEditingStore] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [amountManuallyEdited, setAmountManuallyEdited] = useState(false);
  const [formData, setFormData] = useState({
    store_name: '',
    phone: '',
    subscription_plan: 'free',
    subscription_status: 'active',
    duration_type: '1_month',
    start_date: getTodayPlainDate(),
    end_date: '',
    amount_paid: '0',
    register_payment: true,
    payment_method: 'transferencia',
    notes: '',
  });

  const fetchStores = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const [storesRes, plansRes, cfgRes, payRes] = await Promise.all([
        supabaseClient
          .from('stores')
          .select('*, owner:profiles(merchant_name, phone)')
          .order('created_at', { ascending: false }),
        supabaseClient
          .from('subscription_plans')
          .select('*')
          .order('sort_order', { ascending: true }),
        supabaseClient
          .from('app_config')
          .select('key, value')
          .eq('key', 'default_subscription_months')
          .maybeSingle(),
        supabaseClient
          .from('subscription_payments')
          .select('store_id, amount_paid'),
      ]);

      if (storesRes.error) {
        const { data: fallback, error: fbErr } = await supabaseClient
          .from('stores')
          .select('*')
          .order('created_at', { ascending: false });
        if (fbErr) throw fbErr;
        setStores(fallback || []);
      } else {
        setStores(storesRes.data || []);
      }

      if (!plansRes.error && plansRes.data) {
        setPlans(plansRes.data);
      }

      if (!cfgRes.error && cfgRes.data?.value) {
        const parsed = parseInt(cfgRes.data.value, 10);
        setDefaultMonths(parsed === 3 ? 3 : 1);
      } else {
        setDefaultMonths(1);
      }

      if (!payRes.error && payRes.data) {
        const totals = {};
        for (const p of payRes.data) {
          totals[p.store_id] = (totals[p.store_id] || 0) + (Number(p.amount_paid) || 0);
        }
        setPaymentsByStore(totals);
      }
    } catch (err) {
      toast.error('Error cargando tenderos', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, [supabaseClient]);

  const plansMap = useMemo(() => {
    const map = {};
    for (const p of plans) {
      map[p.id] = p;
    }
    return map;
  }, [plans]);

  const computeExpectedPrice = (planId, durationType) => {
    if (planId === 'free') return 0;
    const plan = plansMap[planId];
    const basePrice = Number(plan?.price) || 0;
    if (durationType === '3_months') return basePrice * 3;
    return basePrice;
  };

  const computeEndDate = (planId, durationType, startDate, currentEndDate) => {
    if (planId === 'free') return '';
    if (durationType === '1_month') return addMonthsToPlainDate(startDate, 1);
    if (durationType === '3_months') return addMonthsToPlainDate(startDate, 3);
    return currentEndDate || addMonthsToPlainDate(startDate, 1);
  };

  const openEditModal = (store) => {
    setEditingStore(store);
    const today = getTodayPlainDate();
    const initialPlan = store.subscription_plan || 'free';
    const defaultDurationType = defaultMonths === 3 ? '3_months' : '1_month';
    const existingEnd = toPlainDateInput(store.subscription_end_date);
    const calculatedEnd =
      initialPlan === 'free'
        ? ''
        : existingEnd || computeEndDate(initialPlan, defaultDurationType, today, '');
    const expectedPrice = computeExpectedPrice(initialPlan, defaultDurationType);

    setAmountManuallyEdited(false);
    setFormData({
      store_name: store.store_name || '',
      phone: store.phone || '',
      subscription_plan: initialPlan,
      subscription_status: store.subscription_status || 'active',
      duration_type: defaultDurationType,
      start_date: today,
      end_date: calculatedEnd,
      amount_paid: String(expectedPrice),
      register_payment: initialPlan !== 'free',
      payment_method: 'transferencia',
      notes: '',
    });
    setModalOpen(true);
  };

  const updatePlanOrDuration = (nextPlan, nextDuration, nextStartDate = formData.start_date) => {
    const nextEnd = computeEndDate(nextPlan, nextDuration, nextStartDate, formData.end_date);
    const nextExpected = computeExpectedPrice(nextPlan, nextDuration);
    setFormData((prev) => ({
      ...prev,
      subscription_plan: nextPlan,
      duration_type: nextDuration,
      start_date: nextStartDate,
      end_date: nextEnd,
      amount_paid: amountManuallyEdited ? prev.amount_paid : String(nextExpected),
      register_payment: nextPlan !== 'free' ? prev.register_payment : false,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editingStore) return;

    if (formData.subscription_plan !== 'free' && !formData.end_date) {
      toast.error('Debes seleccionar una fecha de vencimiento');
      return;
    }

    setSaving(true);
    try {
      const startIso = plainDateToStartOfDayIso(formData.start_date);
      const endIso =
        formData.subscription_plan === 'free'
          ? null
          : plainDateToEndOfDayIso(formData.end_date);

      const storeUpdate = {
        store_name: formData.store_name.trim(),
        phone: formData.phone.trim() || null,
        subscription_plan: formData.subscription_plan,
        subscription_status: formData.subscription_status,
        subscription_start_date: startIso,
        subscription_end_date: endIso,
      };

      const { error } = await supabaseClient
        .from('stores')
        .update(storeUpdate)
        .eq('id', editingStore.id);

      if (error) throw error;

      // Sync profile plan if owner_id exists
      if (editingStore.owner_id) {
        await supabaseClient
          .from('profiles')
          .update({
            subscription_plan: formData.subscription_plan,
            subscription_status: formData.subscription_status,
            subscription_start_date: startIso,
            subscription_end_date: endIso,
          })
          .eq('id', editingStore.owner_id);
      }

      // Record payment if enabled
      if (formData.register_payment && formData.subscription_plan !== 'free') {
        const expectedAmount = computeExpectedPrice(
          formData.subscription_plan,
          formData.duration_type
        );
        const paidAmount = Math.max(0, Number(formData.amount_paid) || 0);
        const durationMonths =
          formData.duration_type === '3_months'
            ? 3
            : formData.duration_type === '1_month'
            ? 1
            : null;

        const { error: payError } = await supabaseClient.from('subscription_payments').insert({
          store_id: editingStore.id,
          owner_id: editingStore.owner_id || null,
          plan_id: formData.subscription_plan,
          duration_type: formData.duration_type,
          duration_months: durationMonths,
          period_start: startIso,
          period_end: endIso,
          expected_amount: expectedAmount,
          amount_paid: paidAmount,
          payment_method: formData.payment_method,
          notes: formData.notes.trim() || null,
          paid_at: new Date().toISOString(),
          created_by: user?.id || null,
        });

        if (payError) {
          toast.warning('Suscripción actualizada, pero no se pudo registrar el pago', {
            description: payError.message,
          });
        } else {
          toast.success('Suscripción actualizada y pago registrado');
        }
      } else {
        toast.success('Tienda y suscripción actualizadas');
      }

      setModalOpen(false);
      fetchStores();
    } catch (err) {
      toast.error('Error actualizando tienda', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const filtered = stores.filter((s) => {
    const t = searchTerm.toLowerCase();
    return (
      (s.store_name || '').toLowerCase().includes(t) ||
      (s.phone || '').toLowerCase().includes(t) ||
      (s.owner?.merchant_name || '').toLowerCase().includes(t)
    );
  });

  const expectedForModal = computeExpectedPrice(
    formData.subscription_plan,
    formData.duration_type
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Store className="h-6 w-6 text-emerald-400" />
            Tenderos & Tiendas
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">{stores.length} comercios registrados</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Buscar tienda, tendero, tel..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 w-56 h-9 text-xs"
            />
          </div>
          <Button variant="outline" size="sm" onClick={fetchStores} loading={loading} className="h-9">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((store) => {
          const totalPaid = paymentsByStore[store.id] || 0;
          return (
            <Card key={store.id} className="flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="text-base truncate">{store.store_name}</CardTitle>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {store.owner?.merchant_name || 'Propietario'}
                    </p>
                  </div>
                  <Badge
                    variant={
                      store.subscription_plan === 'pro'
                        ? 'success'
                        : store.subscription_plan === 'basic'
                        ? 'default'
                        : 'secondary'
                    }
                    className="text-[10px] uppercase"
                  >
                    {store.subscription_plan || 'free'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="space-y-1 text-slate-400">
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" />
                    <span className="text-slate-200">{store.phone || store.owner?.phone || 'Sin teléfono'}</span>
                  </p>
                  <p>
                    Estado plan:{' '}
                    <span className={store.subscription_status === 'active' ? 'text-emerald-400' : 'text-amber-400'}>
                      {store.subscription_status || 'active'}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Vence:{' '}
                    <span className="text-slate-200">
                      {store.subscription_end_date ? formatDate(store.subscription_end_date) : 'Vitalicio / Sin fecha'}
                    </span>
                  </p>
                  {totalPaid > 0 && (
                    <p className="flex items-center gap-1.5">
                      <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
                      Total pagado:{' '}
                      <span className="text-emerald-400 font-bold">{formatCurrency(totalPaid)}</span>
                    </p>
                  )}
                  <p>Registro: <span className="text-slate-300">{formatDate(store.created_at)}</span></p>
                </div>

                <div className="flex justify-end pt-2 border-t border-slate-800">
                  <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => openEditModal(store)}>
                    <Edit className="h-3.5 w-3.5" />
                    Gestionar Plan
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Gestionar Tienda: ${editingStore?.store_name}`}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="store-name" className="text-xs font-semibold text-slate-300 block mb-1">
                Nombre de la Tienda
              </label>
              <Input
                id="store-name"
                name="store_name"
                value={formData.store_name}
                onChange={(e) => setFormData({ ...formData, store_name: e.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="store-phone" className="text-xs font-semibold text-slate-300 block mb-1">
                Teléfono
              </label>
              <Input
                id="store-phone"
                name="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="store-plan" className="text-xs font-semibold text-slate-300 block mb-1">
                Plan Suscripción
              </label>
              <select
                id="store-plan"
                name="subscription_plan"
                value={formData.subscription_plan}
                onChange={(e) => updatePlanOrDuration(e.target.value, formData.duration_type)}
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
              >
                {plans.length > 0 ? (
                  plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatCurrency(p.price)}/mes)
                    </option>
                  ))
                ) : (
                  <>
                    <option value="free">Free</option>
                    <option value="basic">Basic</option>
                    <option value="pro">Pro</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label htmlFor="store-status" className="text-xs font-semibold text-slate-300 block mb-1">
                Estado
              </label>
              <select
                id="store-status"
                name="subscription_status"
                value={formData.subscription_status}
                onChange={(e) => setFormData({ ...formData, subscription_status: e.target.value })}
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
              >
                <option value="active">Activo</option>
                <option value="expired">Vencido</option>
                <option value="grace_period">En Gracia</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
          </div>

          {formData.subscription_plan !== 'free' && (
            <div className="space-y-4 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
              <fieldset>
                <legend className="text-xs font-semibold text-slate-300 mb-2">
                  Duración de la Suscripción
                </legend>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: '1_month', label: '1 Mes' },
                    { value: '3_months', label: '3 Meses' },
                    { value: 'custom_date', label: 'Fecha específica' },
                  ].map((opt) => {
                    const selected = formData.duration_type === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                          selected
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="duration_type"
                          value={opt.value}
                          checked={selected}
                          onChange={() =>
                            updatePlanOrDuration(formData.subscription_plan, opt.value)
                          }
                          className="accent-emerald-500"
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sub-start" className="text-xs font-semibold text-slate-300 block mb-1">
                    Fecha de Inicio
                  </label>
                  <Input
                    id="sub-start"
                    name="start_date"
                    type="date"
                    value={formData.start_date}
                    onChange={(e) =>
                      updatePlanOrDuration(
                        formData.subscription_plan,
                        formData.duration_type,
                        e.target.value
                      )
                    }
                    required
                  />
                </div>
                <div>
                  <label htmlFor="sub-end" className="text-xs font-semibold text-slate-300 block mb-1">
                    Fecha de Vencimiento
                  </label>
                  <Input
                    id="sub-end"
                    name="end_date"
                    type="date"
                    value={formData.end_date}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        duration_type: 'custom_date',
                        end_date: e.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80 space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    id="register-payment"
                    name="register_payment"
                    type="checkbox"
                    checked={formData.register_payment}
                    onChange={(e) =>
                      setFormData({ ...formData, register_payment: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-emerald-500"
                  />
                  <label htmlFor="register_payment" className="text-xs font-medium text-slate-200 cursor-pointer">
                    Registrar pago en historial de ingresos
                  </label>
                </div>

                {formData.register_payment && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label htmlFor="amount-paid" className="text-xs font-semibold text-slate-300">
                            Monto que pagó (COP)
                          </label>
                          {amountManuallyEdited && (
                            <button
                              type="button"
                              onClick={() => {
                                setAmountManuallyEdited(false);
                                setFormData((prev) => ({
                                  ...prev,
                                  amount_paid: String(expectedForModal),
                                }));
                              }}
                              className="text-[10px] text-indigo-400 hover:underline"
                            >
                              Usar parametrizado ({formatCurrency(expectedForModal)})
                            </button>
                          )}
                        </div>
                        <Input
                          id="amount-paid"
                          name="amount_paid"
                          type="number"
                          min="0"
                          step="100"
                          value={formData.amount_paid}
                          onChange={(e) => {
                            setAmountManuallyEdited(true);
                            setFormData({ ...formData, amount_paid: e.target.value });
                          }}
                          required
                        />
                        <span className="text-[10px] text-slate-400 mt-1 block">
                          Valor parametrizado: {formatCurrency(expectedForModal)} (editable si hubo descuento o acuerdo)
                        </span>
                      </div>

                      <div>
                        <label htmlFor="payment-method" className="text-xs font-semibold text-slate-300 block mb-1">
                          Método de Pago
                        </label>
                        <select
                          id="payment-method"
                          name="payment_method"
                          value={formData.payment_method}
                          onChange={(e) =>
                            setFormData({ ...formData, payment_method: e.target.value })
                          }
                          className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
                        >
                          {PAYMENT_METHODS.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="payment-notes" className="text-xs font-semibold text-slate-300 block mb-1">
                        Notas del Pago (opcional)
                      </label>
                      <Input
                        id="payment-notes"
                        name="notes"
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        placeholder="Ej. Pago por Nequi, descuento 10%, comprobante #..."
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Guardar Cambios
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
