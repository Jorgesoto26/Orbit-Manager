import React, { useEffect, useState } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  Phone,
  Tag,
  Landmark,
  Copy,
  Check,
  Save,
  Plus,
  Pencil,
  Trash2,
  X,
  RefreshCw,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

const DEFAULT_PLANS = [
  { id: 'def-1', name: 'Semanal', scope_label: '1 Ciudad', duration_days: 7, price_cop: 45000, description: 'Ideal para promociones rápidas de 7 días.', is_active: true },
  { id: 'def-2', name: 'Quincenal', scope_label: '1 Ciudad', duration_days: 15, price_cop: 80000, description: 'Presencia continua por 15 días.', is_active: true },
  { id: 'def-3', name: 'Mensual (Recomendado)', scope_label: '1 Ciudad', duration_days: 30, price_cop: 140000, description: 'Mayor recordación durante 30 días.', is_active: true },
  { id: 'def-4', name: 'Mensual Nacional', scope_label: 'Todas las ciudades', duration_days: 30, price_cop: 360000, description: 'Visibilidad en toda Colombia por 30 días.', is_active: true },
];

export default function AlDiaParametrizacion() {
  const { supabaseClient } = useProject();
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Configuración comercial
  const [settings, setSettings] = useState({
    ads_whatsapp_phone: '573128470944',
    ads_whatsapp_message: 'Hola, vengo desde la app Al Día Colombia y quiero información para pautar.',
    support_phone: '3128470944',
    support_email: 'gogicolombia@gmail.com',
  });

  // Tarifario
  const [plans, setPlans] = useState(DEFAULT_PLANS);
  const [plansInDb, setPlansInDb] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [planForm, setPlanForm] = useState({
    name: '',
    scope_label: '1 Ciudad',
    duration_days: 30,
    price_cop: 140000,
    description: '',
  });

  // Cuentas bancarias / Medios de pago
  const [accounts, setAccounts] = useState([]);
  const [editingAccId, setEditingAccId] = useState(null);
  const [accForm, setAccForm] = useState({
    bank: '',
    account_type: 'Ahorros',
    account_number: '',
    holder_name: '',
    holder_doc: '',
  });

  const [copiedKey, setCopiedKey] = useState('');

  const loadAll = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const [settingsRes, plansRes] = await Promise.all([
        supabaseClient.from('app_commercial_settings').select('*').eq('id', 'default').maybeSingle(),
        supabaseClient.from('sponsored_ad_plans').select('*').order('sort_order', { ascending: true }),
      ]);

      if (!settingsRes.error && settingsRes.data) {
        setSettings({
          ads_whatsapp_phone: settingsRes.data.ads_whatsapp_phone || '573128470944',
          ads_whatsapp_message:
            settingsRes.data.ads_whatsapp_message ||
            'Hola, vengo desde la app Al Día Colombia y quiero información para pautar.',
          support_phone: settingsRes.data.support_phone || '',
          support_email: settingsRes.data.support_email || '',
        });
        setAccounts(
          Array.isArray(settingsRes.data.payment_accounts) ? settingsRes.data.payment_accounts : []
        );
      }

      if (!plansRes.error && Array.isArray(plansRes.data)) {
        setPlansInDb(true);
        if (plansRes.data.length > 0) {
          setPlans(plansRes.data);
        }
      }
    } catch (err) {
      toast.error('Error cargando parametrización: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [supabaseClient]);

  const copyText = async (key, text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`${label} copiado al portapapeles`);
      setTimeout(() => setCopiedKey(''), 2500);
    } catch {
      toast.error('No se pudo copiar');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!supabaseClient) return;
    setSavingSettings(true);
    try {
      const { error } = await supabaseClient.from('app_commercial_settings').upsert({
        id: 'default',
        ads_whatsapp_phone: settings.ads_whatsapp_phone.trim(),
        ads_whatsapp_message: settings.ads_whatsapp_message.trim(),
        support_phone: settings.support_phone.trim(),
        support_email: settings.support_email.trim(),
        payment_accounts: accounts,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      toast.success('Teléfonos y configuración guardados');
    } catch (err) {
      toast.error('Error al guardar (verifica la migración 20261216000003): ' + err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const persistAccounts = async (nextAccounts) => {
    setAccounts(nextAccounts);
    if (!supabaseClient) return;
    try {
      const { error } = await supabaseClient.from('app_commercial_settings').upsert({
        id: 'default',
        ads_whatsapp_phone: settings.ads_whatsapp_phone.trim(),
        ads_whatsapp_message: settings.ads_whatsapp_message.trim(),
        support_phone: settings.support_phone.trim(),
        support_email: settings.support_email.trim(),
        payment_accounts: nextAccounts,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    } catch (err) {
      toast.error('Error guardando cuentas: ' + err.message);
    }
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!accForm.bank.trim() || !accForm.account_number.trim() || !accForm.holder_name.trim()) {
      toast.error('Banco, número de cuenta y titular son obligatorios.');
      return;
    }
    if (editingAccId) {
      const next = accounts.map(a =>
        a.id === editingAccId ? { ...a, ...accForm } : a
      );
      await persistAccounts(next);
      toast.success('Cuenta actualizada');
    } else {
      const newAcc = {
        id: `acc-${Date.now()}`,
        bank: accForm.bank.trim(),
        account_type: accForm.account_type.trim() || 'Ahorros',
        account_number: accForm.account_number.trim(),
        holder_name: accForm.holder_name.trim(),
        holder_doc: accForm.holder_doc.trim(),
        active: true,
      };
      await persistAccounts([...accounts, newAcc]);
      toast.success('Cuenta agregada');
    }
    setEditingAccId(null);
    setAccForm({ bank: '', account_type: 'Ahorros', account_number: '', holder_name: '', holder_doc: '' });
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    if (!supabaseClient || !plansInDb) {
      toast.error('Ejecuta la migración sponsored_ad_plans en Supabase primero.');
      return;
    }
    if (!planForm.name.trim()) {
      toast.error('El nombre del plan es obligatorio.');
      return;
    }
    try {
      const payload = {
        name: planForm.name.trim(),
        scope_label: planForm.scope_label.trim() || '1 Ciudad',
        duration_days: Number(planForm.duration_days) || 30,
        price_cop: Number(planForm.price_cop) || 0,
        description: planForm.description.trim() || null,
        updated_at: new Date().toISOString(),
      };
      if (editingPlanId) {
        const { error } = await supabaseClient
          .from('sponsored_ad_plans')
          .update(payload)
          .eq('id', editingPlanId);
        if (error) throw error;
        toast.success('Plan actualizado');
      } else {
        const { error } = await supabaseClient
          .from('sponsored_ad_plans')
          .insert({ ...payload, is_active: true, sort_order: (plans.length + 1) * 10 });
        if (error) throw error;
        toast.success('Plan agregado');
      }
      setEditingPlanId(null);
      setPlanForm({ name: '', scope_label: '1 Ciudad', duration_days: 30, price_cop: 140000, description: '' });
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeletePlan = async (id) => {
    if (!plansInDb) return;
    try {
      const { error } = await supabaseClient.from('sponsored_ad_plans').delete().eq('id', id);
      if (error) throw error;
      toast.success('Plan eliminado');
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const buildPlansText = () => {
    const activePlans = plans.filter(p => p.is_active !== false);
    const planLines = activePlans
      .map(
        p =>
          `• *${p.name}* (${p.duration_days} días · ${p.scope_label}): *${formatCurrency(p.price_cop)}*${
            p.description ? `\n  _${p.description}_` : ''
          }`
      )
      .join('\n');

    return `🚗 *PAUTA PUBLICITARIA EN AL DÍA COLOMBIA*\nLlega todos los días a miles de conductores que consultan Pico y Placa, cámaras de fotodetección, retenes y combustibles.\n\n📋 *PLANES Y TARIFAS VIGENTES:*\n${planLines}\n\n🎨 *FORMATOS DISPONIBLES (elige 1 de los 2):*\n1️⃣ *Banner Gráfico Completo:* Imagen horizontal de *1024 × 320 px* (PNG/JPG) con tu diseño y texto incluido.\n2️⃣ *Tarjeta con Logo + Texto:* Envíanos estos datos *por separado* (la app arma la tarjeta automáticamente):\n   • *Solo tu logo limpio* en imagen cuadrada (*200 × 200 px*, sin textos ni marcos adicionales).\n   • *Título corto* en texto (máx. 45 caracteres).\n   • *Descripción* en texto (máx. 95 caracteres).\n\n📲 *Datos adicionales para publicar:* ciudad(es), enlace de WhatsApp/web y mensaje predeterminado.`;
  };

  const buildAccountsText = () => {
    const activeAccs = accounts.filter(a => a.active !== false);
    if (activeAccs.length === 0) return 'No hay cuentas activas registradas.';
    const lines = activeAccs
      .map(
        a =>
          `🏦 *${a.bank}* (${a.account_type})\n   Número / Llave: *${a.account_number}*\n   Titular: ${a.holder_name}${
            a.holder_doc ? `\n   C.C./NIT: ${a.holder_doc}` : ''
          }`
      )
      .join('\n\n');
    return `💳 *MEDIOS DE PAGO · AL DÍA COLOMBIA*\n\n${lines}\n\n📩 Por favor envíanos el comprobante por este medio para activar tu pauta de inmediato.`;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Parametrización Comercial · Al Día Colombia</h1>
          <p className="text-sm text-slate-400">
            Administra teléfonos de pauta, tarifario y cuentas bancarias para compartir fácilmente con tus clientes.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() =>
              copyText('all', `${buildPlansText()}\n\n${buildAccountsText()}`, 'Propuesta y cuentas')
            }
            className="gap-2"
          >
            {copiedKey === 'all' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            Copiar todo (Tarifas + Pagos)
          </Button>
          <Button variant="secondary" onClick={loadAll} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* 1. Teléfonos de contacto */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Phone className="h-4 w-4 text-blue-400" />
            Teléfonos y Contacto de Pauta (Sincronizado con la App)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">
                  WhatsApp para Pautar (con indicativo 57) *
                </label>
                <input
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                  placeholder="573128470944"
                  value={settings.ads_whatsapp_phone}
                  onChange={e => setSettings(p => ({ ...p, ads_whatsapp_phone: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Teléfono visible de soporte</label>
                <input
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                  placeholder="3128470944"
                  value={settings.support_phone}
                  onChange={e => setSettings(p => ({ ...p, support_phone: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Correo de contacto</label>
                <input
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                  placeholder="gogicolombia@gmail.com"
                  value={settings.support_email}
                  onChange={e => setSettings(p => ({ ...p, support_email: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1">
                Mensaje predeterminado al tocar "Anuncia tu negocio aquí" en la app
              </label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                value={settings.ads_whatsapp_message}
                onChange={e => setSettings(p => ({ ...p, ads_whatsapp_message: e.target.value }))}
              />
            </div>

            <Button type="submit" disabled={savingSettings} className="gap-2">
              <Save className="h-4 w-4" />
              {savingSettings ? 'Guardando...' : 'Guardar Teléfonos y Contacto'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 2. Cuentas bancarias / Medios de pago */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Landmark className="h-4 w-4 text-amber-400" />
            Cuentas Bancarias y Medios de Pago
          </CardTitle>
          <Button
            type="button"
            variant="secondary"
            onClick={() => copyText('accounts', buildAccountsText(), 'Medios de pago')}
            className="gap-2"
          >
            {copiedKey === 'accounts' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedKey === 'accounts' ? '¡Copiado!' : 'Copiar cuentas para compartir'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {accounts.length === 0 ? (
            <p className="text-sm text-slate-400">No hay cuentas configuradas.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {accounts.map(acc => (
                <div
                  key={acc.id}
                  className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-100">{acc.bank}</span>
                      <Badge variant="outline">{acc.account_type}</Badge>
                    </div>
                    <p className="text-sm font-mono text-emerald-400">{acc.account_number}</p>
                    <p className="text-xs text-slate-400">
                      {acc.holder_name} {acc.holder_doc ? `• ${acc.holder_doc}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        copyText(
                          acc.id,
                          `${acc.bank} (${acc.account_type})\nNúmero: ${acc.account_number}\nTitular: ${acc.holder_name}${
                            acc.holder_doc ? `\nDoc: ${acc.holder_doc}` : ''
                          }`,
                          acc.bank
                        )
                      }
                      title="Copiar esta cuenta"
                    >
                      {copiedKey === acc.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditingAccId(acc.id);
                        setAccForm({
                          bank: acc.bank || '',
                          account_type: acc.account_type || 'Ahorros',
                          account_number: acc.account_number || '',
                          holder_name: acc.holder_name || '',
                          holder_doc: acc.holder_doc || '',
                        });
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => persistAccounts(accounts.filter(a => a.id !== acc.id))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSaveAccount}
            className="grid grid-cols-1 md:grid-cols-6 gap-2.5 pt-3 border-t border-slate-800 items-end"
          >
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Banco / App *</label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                placeholder="Bancolombia / Nequi"
                value={accForm.bank}
                onChange={e => setAccForm(p => ({ ...p, bank: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Tipo</label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                placeholder="Ahorros / Llave"
                value={accForm.account_type}
                onChange={e => setAccForm(p => ({ ...p, account_type: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Número / Llave *</label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                placeholder="000-000000-00"
                value={accForm.account_number}
                onChange={e => setAccForm(p => ({ ...p, account_number: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Titular *</label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                placeholder="Nombre completo / Empresa"
                value={accForm.holder_name}
                onChange={e => setAccForm(p => ({ ...p, holder_name: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">C.C. / NIT (opcional)</label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                placeholder="1053..."
                value={accForm.holder_doc}
                onChange={e => setAccForm(p => ({ ...p, holder_doc: e.target.value }))}
              />
            </div>
            <div className="flex gap-1.5">
              <Button type="submit" size="sm" className="w-full gap-1">
                <Plus className="h-3.5 w-3.5" />
                {editingAccId ? 'Guardar' : 'Agregar'}
              </Button>
              {editingAccId && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingAccId(null);
                    setAccForm({ bank: '', account_type: 'Ahorros', account_number: '', holder_name: '', holder_doc: '' });
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 3. Tarifario parametrizable */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Tag className="h-4 w-4 text-emerald-400" />
            Tarifario de Pauta
          </CardTitle>
          <Button
            type="button"
            onClick={() => copyText('plans', buildPlansText(), 'Propuesta y tarifario')}
            className="gap-2"
          >
            {copiedKey === 'plans' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedKey === 'plans' ? '¡Copiado!' : 'Copiar tarifario para cliente'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400 uppercase">
                  <th className="py-2 pr-3">Plan</th>
                  <th className="py-2 pr-3">Cobertura</th>
                  <th className="py-2 pr-3">Duración</th>
                  <th className="py-2 pr-3">Precio (COP)</th>
                  <th className="py-2 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {plans.map(p => (
                  <tr key={p.id || p.name} className="border-b border-slate-800/60">
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold text-slate-100">{p.name}</span>
                      {p.description ? (
                        <p className="text-xs text-slate-400">{p.description}</p>
                      ) : null}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">{p.scope_label}</td>
                    <td className="py-2.5 pr-3 text-slate-300">{p.duration_days} días</td>
                    <td className="py-2.5 pr-3 font-semibold text-emerald-400">
                      {formatCurrency(p.price_cop)}
                    </td>
                    <td className="py-2.5 text-right">
                      {plansInDb && !String(p.id).startsWith('def-') && (
                        <div className="inline-flex gap-1.5">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setEditingPlanId(p.id);
                              setPlanForm({
                                name: p.name || '',
                                scope_label: p.scope_label || '1 Ciudad',
                                duration_days: p.duration_days || 30,
                                price_cop: p.price_cop || 0,
                                description: p.description || '',
                              });
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDeletePlan(p.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleSavePlan}
            className="grid grid-cols-1 md:grid-cols-6 gap-2.5 pt-2 border-t border-slate-800 items-end"
          >
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Nombre plan</label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                placeholder="Ej. Mensual"
                value={planForm.name}
                onChange={e => setPlanForm(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Cobertura</label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                placeholder="1 Ciudad / Nacional"
                value={planForm.scope_label}
                onChange={e => setPlanForm(prev => ({ ...prev, scope_label: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Días</label>
              <input
                type="number"
                min={1}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                value={planForm.duration_days}
                onChange={e => setPlanForm(prev => ({ ...prev, duration_days: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Precio COP</label>
              <input
                type="number"
                min={0}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                value={planForm.price_cop}
                onChange={e => setPlanForm(prev => ({ ...prev, price_cop: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Descripción corta</label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                placeholder="Opcional"
                value={planForm.description}
                onChange={e => setPlanForm(prev => ({ ...prev, description: e.target.value }))}
              />
            </div>
            <div className="flex gap-1.5">
              <Button type="submit" size="sm" className="w-full">
                {editingPlanId ? 'Guardar' : 'Agregar'}
              </Button>
              {editingPlanId && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingPlanId(null);
                    setPlanForm({ name: '', scope_label: '1 Ciudad', duration_days: 30, price_cop: 140000, description: '' });
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
