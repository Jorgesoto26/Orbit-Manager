import React, { useState, useEffect, useMemo } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  Share2,
  Plus,
  RefreshCw,
  Search,
  Copy,
  CheckCircle2,
  Clock,
  DollarSign,
  Users,
  AlertTriangle,
  Shuffle,
  Link2,
  Save,
  ExternalLink,
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { toast } from 'sonner';
import { REFERRALS_SQL, plainDateToStartOfDayIso, plainDateToEndOfDayIso } from './tenderitoHelpers';

const ACCOUNT_TYPES = ['Ahorros', 'Corriente', 'Nequi', 'Daviplata'];

function generateReferralCode(existingCodes = []) {
  const taken = new Set(existingCodes.map((c) => (c || '').trim().toUpperCase()));
  for (let i = 0; i < 50; i++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const code = `TND-${num}`;
    if (!taken.has(code)) return code;
  }
  return `TND-${Math.floor(1000 + Math.random() * 9000)}`;
}

export default function TenderitoReferidos() {
  const { supabaseClient } = useProject();
  const [referrers, setReferrers] = useState([]);
  const [records, setRecords] = useState([]);
  const [tablesMissing, setTablesMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [webBaseUrl, setWebBaseUrl] = useState(
    (import.meta.env.VITE_TENDERITO_WEB_URL || 'https://tenderito.online').trim()
  );
  const [savingBaseUrl, setSavingBaseUrl] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'paid'
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Create Referrer Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    document_number: '',
    phone: '',
    bank_account_type: 'Ahorros',
    bank_account_number: '',
    referral_code: generateReferralCode(),
  });

  const fetchData = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const [refRes, recRes, cfgRes] = await Promise.all([
        supabaseClient.from('referrers').select('*').order('created_at', { ascending: false }),
        supabaseClient
          .from('referral_records')
          .select('*, store:stores(store_name, phone)')
          .order('created_at', { ascending: false }),
        supabaseClient
          .from('app_config')
          .select('value')
          .eq('key', 'tenderito_web_url')
          .maybeSingle(),
      ]);

      if (!cfgRes.error && cfgRes.data?.value) {
        setWebBaseUrl(cfgRes.data.value.trim());
      }

      if (refRes.error || recRes.error) {
        const err = refRes.error || recRes.error;
        const msg = (err.message || '').toLowerCase();
        if (err.code === '42P01' || msg.includes('referrers') || msg.includes('referral_records')) {
          setTablesMissing(true);
          setReferrers([]);
          setRecords([]);
          return;
        }
        throw err;
      }

      setTablesMissing(false);
      setReferrers(refRes.data || []);
      setRecords(recRes.data || []);
    } catch (err) {
      toast.error('Error cargando referidos', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [supabaseClient]);

  const filteredRecords = useMemo(() => {
    const fromIso = dateFrom ? plainDateToStartOfDayIso(dateFrom) : null;
    const toIso = dateTo ? plainDateToEndOfDayIso(dateTo) : null;

    return records.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (fromIso && r.created_at < fromIso) return false;
      if (toIso && r.created_at > toIso) return false;
      return true;
    });
  }, [records, statusFilter, dateFrom, dateTo]);

  const recordsByReferrer = useMemo(() => {
    const map = {};
    for (const r of filteredRecords) {
      if (!map[r.referrer_id]) map[r.referrer_id] = [];
      map[r.referrer_id].push(r);
    }
    return map;
  }, [filteredRecords]);

  const stats = useMemo(() => {
    let pendingCount = 0;
    let pendingAmount = 0;
    let paidCount = 0;
    let paidAmount = 0;

    for (const r of filteredRecords) {
      const amt = Number(r.commission_amount) || 0;
      if (r.status === 'paid') {
        paidCount += 1;
        paidAmount += amt;
      } else {
        pendingCount += 1;
        pendingAmount += amt;
      }
    }

    return {
      referrersCount: referrers.length,
      pendingCount,
      pendingAmount,
      paidCount,
      paidAmount,
    };
  }, [referrers, filteredRecords]);

  const filteredReferrers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return referrers.filter((ref) => {
      if (term) {
        const match =
          (ref.full_name || '').toLowerCase().includes(term) ||
          (ref.document_number || '').toLowerCase().includes(term) ||
          (ref.phone || '').toLowerCase().includes(term) ||
          (ref.referral_code || '').toLowerCase().includes(term);
        if (!match) return false;
      }
      if (statusFilter !== 'all' || dateFrom || dateTo) {
        const refRecs = recordsByReferrer[ref.id] || [];
        if (refRecs.length === 0) return false;
      }
      return true;
    });
  }, [referrers, searchTerm, statusFilter, dateFrom, dateTo, recordsByReferrer]);

  const handleCreateReferrer = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { error } = await supabaseClient.from('referrers').insert({
        full_name: form.full_name.trim(),
        document_number: form.document_number.trim(),
        phone: form.phone.trim(),
        bank_account_type: form.bank_account_type,
        bank_account_number: form.bank_account_number.trim(),
        referral_code: form.referral_code.trim().toUpperCase(),
      });
      if (error) throw error;
      toast.success(`Referidor "${form.full_name}" registrado con código ${form.referral_code}`);
      setModalOpen(false);
      setForm({
        full_name: '',
        document_number: '',
        phone: '',
        bank_account_type: 'Ahorros',
        bank_account_number: '',
        referral_code: generateReferralCode(referrers.map((r) => r.referral_code)),
      });
      fetchData();
    } catch (err) {
      toast.error('Error registrando referidor', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaidForReferrer = async (referrer, pendingList) => {
    if (!pendingList.length) return;
    const total = pendingList.reduce((acc, r) => acc + (Number(r.commission_amount) || 0), 0);
    if (
      !window.confirm(
        `¿Confirmas pagar ${pendingList.length} referido(s) pendiente(s) a ${referrer.full_name} por ${formatCurrency(total)}?`
      )
    ) {
      return;
    }

    try {
      const ids = pendingList.map((r) => r.id);
      const { error } = await supabaseClient
        .from('referral_records')
        .update({ status: 'paid', paid_at: new Date().toISOString() })
        .in('id', ids);
      if (error) throw error;
      toast.success(`Pago registrado para ${referrer.full_name}`);
      fetchData();
    } catch (err) {
      toast.error('Error actualizando pagos', { description: err.message });
    }
  };

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copiado`);
    } catch {
      toast.error('No se pudo copiar');
    }
  };

  const buildReferralLink = (code) => {
    const cleanBase = (webBaseUrl || '').trim().replace(/\/+$/, '');
    return `${cleanBase}/register?ref=${encodeURIComponent((code || '').trim().toUpperCase())}`;
  };

  const handleSaveWebBaseUrl = async () => {
    const clean = webBaseUrl.trim().replace(/\/+$/, '');
    if (!clean) {
      toast.error('Ingresa una URL válida para Tenderito Web');
      return;
    }
    setSavingBaseUrl(true);
    try {
      const { error } = await supabaseClient.from('app_config').upsert({
        key: 'tenderito_web_url',
        value: clean,
        description: 'URL base de Tenderito Web para generar links de registro de referidos',
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      setWebBaseUrl(clean);
      toast.success('URL base de referidos guardada');
    } catch (err) {
      toast.error('Error guardando URL base', { description: err.message });
    } finally {
      setSavingBaseUrl(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Share2 className="h-6 w-6 text-[var(--brand-primary)]" />
            Programa de Referidos
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Registro de referidores, códigos aleatorios, tiendas referidas y liquidación de pagos por fecha
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                referral_code: generateReferralCode(referrers.map((r) => r.referral_code)),
              }));
              setModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Nuevo Referidor
          </Button>
          <Button variant="outline" size="sm" onClick={fetchData} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {tablesMissing ? (
        <Card className="border-amber-500/40 bg-amber-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Faltan las tablas `referrers` y `referral_records` en Tenderito
            </CardTitle>
            <CardDescription className="text-amber-200/80">
              Ejecuta este SQL en el SQL Editor de tu Supabase de Tenderito para habilitar el módulo de referidos.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <pre className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-52">
              {REFERRALS_SQL}
            </pre>
            <div className="flex items-center gap-2">
              <Button variant="primary" size="sm" onClick={() => copyText(REFERRALS_SQL, 'SQL de referidos')}>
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
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-1">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                  Referidores Registrados
                </span>
                <CardTitle className="text-2xl font-black text-white">{stats.referrersCount}</CardTitle>
              </CardHeader>
              <CardContent className="text-[11px] text-slate-400">
                Usuarios con código de referido activo
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                  Pendientes de Pago
                </span>
                <CardTitle className="text-2xl font-black text-amber-500">
                  {stats.pendingCount}{' '}
                  <span className="text-sm font-bold text-slate-400">
                    ({formatCurrency(stats.pendingAmount)})
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-[11px] text-slate-400">
                Tiendas referidas por liquidar
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <DollarSign className="h-3.5 w-3.5 text-emerald-500" />
                  Total Pagado
                </span>
                <CardTitle className="text-2xl font-black text-emerald-500">
                  {stats.paidCount}{' '}
                  <span className="text-sm font-bold text-slate-400">
                    ({formatCurrency(stats.paidAmount)})
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-[11px] text-slate-400">
                Comisiones liquidadas
              </CardContent>
            </Card>
          </div>

          {/* URL Base de Registro */}
          <Card>
            <CardContent className="p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <label htmlFor="tenderito-web-url" className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                  URL Base de Tenderito Web (para los links de referido)
                </label>
                <p className="text-[11px] text-slate-400">
                  Los links apuntan a <code className="font-mono">/register?ref=CODIGO</code>
                </p>
              </div>
              <div className="flex items-center gap-2 sm:w-96">
                <Input
                  id="tenderito-web-url"
                  value={webBaseUrl}
                  onChange={(e) => setWebBaseUrl(e.target.value)}
                  placeholder="https://tenderito.online"
                  className="h-9 text-xs font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 shrink-0"
                  onClick={handleSaveWebBaseUrl}
                  loading={savingBaseUrl}
                  title="Guardar URL base en app_config"
                >
                  <Save className="h-3.5 w-3.5 mr-1" />
                  Guardar
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Filters */}
          <Card>
            <CardContent className="p-4 flex flex-col lg:flex-row lg:items-end gap-3">
              <div className="flex-1">
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">Buscar</label>
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder="Nombre, cédula, teléfono o código TND-..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9 h-9 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">Estado</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-xl border border-slate-800 bg-slate-900 px-3 text-xs text-white"
                >
                  <option value="all">Todos</option>
                  <option value="pending">Pendientes de pago</option>
                  <option value="paid">Pagados</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">Desde</label>
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">Hasta</label>
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </CardContent>
          </Card>

          {/* Referrers List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredReferrers.length === 0 ? (
              <Card className="md:col-span-2 p-8 text-center text-xs text-slate-400">
                No hay referidores registrados que coincidan con el filtro.
              </Card>
            ) : (
              filteredReferrers.map((ref) => {
                const refRecs = recordsByReferrer[ref.id] || [];
                const pendingList = refRecs.filter((r) => r.status === 'pending');
                const pendingTotal = pendingList.reduce(
                  (acc, r) => acc + (Number(r.commission_amount) || 0),
                  0
                );

                return (
                  <Card key={ref.id} className="flex flex-col justify-between">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <CardTitle className="text-base">{ref.full_name}</CardTitle>
                          <p className="text-xs text-slate-400 mt-0.5">
                            CC: {ref.document_number} • Tel: {ref.phone}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(ref.referral_code, 'Código')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF1E5] text-[#E85D00] border border-[#FFD7B8] text-xs font-mono font-bold cursor-pointer"
                          title="Copiar código de referido"
                        >
                          <span>{ref.referral_code}</span>
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
                        <span className="text-slate-400">
                          Cuenta <strong className="text-white">{ref.bank_account_type}</strong>:
                        </span>
                        <span className="font-mono font-semibold text-white">
                          {ref.bank_account_number}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Link2 className="h-3 w-3 text-[var(--brand-primary)]" />
                            Link de registro para referidos
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copyText(buildReferralLink(ref.referral_code), 'Link de referido')}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF1E5] text-[#E85D00] border border-[#FFD7B8] text-[11px] font-semibold cursor-pointer"
                            >
                              <Copy className="h-3 w-3" />
                              Copiar Link
                            </button>
                            <a
                              href={buildReferralLink(ref.referral_code)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-800 text-[11px] text-slate-400 hover:text-white"
                              title="Abrir link de registro"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                        <p className="font-mono text-[11px] text-slate-300 truncate">
                          {buildReferralLink(ref.referral_code)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">
                          Tiendas referidas (en filtro):{' '}
                          <strong className="text-white">{refRecs.length}</strong>
                        </span>
                        {pendingList.length > 0 ? (
                          <Badge variant="warning" className="text-[10px]">
                            {pendingList.length} pendiente(s) · {formatCurrency(pendingTotal)}
                          </Badge>
                        ) : (
                          <Badge variant="success" className="text-[10px]">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Al día
                          </Badge>
                        )}
                      </div>

                      {pendingList.length > 0 && (
                        <div className="pt-2 border-t border-slate-800 flex justify-end">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => handleMarkPaidForReferrer(ref, pendingList)}
                          >
                            <DollarSign className="h-3.5 w-3.5 mr-1" />
                            Pagar Pendientes ({formatCurrency(pendingTotal)})
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </>
      )}

      {/* Modal: Nuevo Referidor */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar Nuevo Referidor"
        description="Genera un código aleatorio único para asociar las tiendas que refiera"
      >
        <form onSubmit={handleCreateReferrer} className="space-y-4">
          <div>
            <label htmlFor="ref-name" className="text-xs font-semibold text-slate-300 block mb-1">
              Nombre Completo
            </label>
            <Input
              id="ref-name"
              name="full_name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ref-doc" className="text-xs font-semibold text-slate-300 block mb-1">
                Cédula
              </label>
              <Input
                id="ref-doc"
                name="document_number"
                value={form.document_number}
                onChange={(e) => setForm({ ...form, document_number: e.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="ref-phone" className="text-xs font-semibold text-slate-300 block mb-1">
                Teléfono
              </label>
              <Input
                id="ref-phone"
                name="phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ref-bank-type" className="text-xs font-semibold text-slate-300 block mb-1">
                Tipo de Cuenta
              </label>
              <select
                id="ref-bank-type"
                name="bank_account_type"
                value={form.bank_account_type}
                onChange={(e) => setForm({ ...form, bank_account_type: e.target.value })}
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ref-bank-num" className="text-xs font-semibold text-slate-300 block mb-1">
                Número de Cuenta Bancaria
              </label>
              <Input
                id="ref-bank-num"
                name="bank_account_number"
                value={form.bank_account_number}
                onChange={(e) => setForm({ ...form, bank_account_number: e.target.value })}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="ref-code" className="text-xs font-semibold text-slate-300 block mb-1">
              Código de Referido (Generado Aleatoriamente)
            </label>
            <div className="flex items-center gap-2">
              <Input
                id="ref-code"
                name="referral_code"
                value={form.referral_code}
                onChange={(e) => setForm({ ...form, referral_code: e.target.value.toUpperCase() })}
                className="font-mono font-bold"
                required
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 shrink-0"
                onClick={() =>
                  setForm({
                    ...form,
                    referral_code: generateReferralCode(referrers.map((r) => r.referral_code)),
                  })
                }
                title="Generar otro código"
              >
                <Shuffle className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                <Link2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                Link de Referido (Registro Web)
              </span>
              <button
                type="button"
                onClick={() => copyText(buildReferralLink(form.referral_code), 'Link de referido')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E85D00] hover:underline cursor-pointer"
              >
                <Copy className="h-3 w-3" />
                Copiar Link
              </button>
            </div>
            <p className="font-mono text-[11px] text-slate-300 break-all">
              {buildReferralLink(form.referral_code)}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Registrar Referidor
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
