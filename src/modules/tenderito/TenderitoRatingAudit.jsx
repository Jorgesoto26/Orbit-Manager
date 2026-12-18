import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import {
  ShieldCheck,
  Search,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  Store,
  Sparkles,
  Phone,
  FileText,
  TrendingUp,
  Calculator,
  Download,
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { toast } from 'sonner';
import {
  auditCustomerPaymentHabit,
  buildWhatsAppRatingMessage,
  buildWhatsAppUrl,
  generateRatingCardPngBlob,
} from './tenderitoRatingEngine';

export default function TenderitoRatingAudit() {
  const { supabaseClient } = useProject();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDoc = searchParams.get('doc') || '';

  const [docInput, setDocInput] = useState(initialDoc);
  const [loading, setLoading] = useState(false);
  const [sharingWa, setSharingWa] = useState(false);
  const [customer, setCustomer] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [notFoundDoc, setNotFoundDoc] = useState(null);
  const [simAmountInput, setSimAmountInput] = useState('');

  const runAuditByDocument = async (rawDoc) => {
    const cleanInput = String(rawDoc || '').trim();
    if (!cleanInput) {
      toast.warning('Ingresa un número de cédula o documento');
      return;
    }
    if (!supabaseClient) return;

    setLoading(true);
    setNotFoundDoc(null);
    setSimAmountInput('');

    try {
      const digitsOnly = cleanInput.replace(/[^0-9A-Za-z]/g, '');

      let { data: custRows, error: custErr } = await supabaseClient
        .from('customers')
        .select('*')
        .eq('document_number', cleanInput)
        .limit(5);

      if (custErr) throw custErr;

      if ((!custRows || custRows.length === 0) && digitsOnly && digitsOnly !== cleanInput) {
        const res2 = await supabaseClient
          .from('customers')
          .select('*')
          .ilike('document_number', `%${digitsOnly}%`)
          .limit(5);
        if (res2.error) throw res2.error;
        custRows = res2.data || [];
      }

      if (!custRows || custRows.length === 0) {
        setCustomer(null);
        setHistoryData(null);
        setNotFoundDoc(cleanInput);
        return;
      }

      const primaryCustomer = custRows[0];
      setCustomer(primaryCustomer);

      const { data: rpcData, error: rpcErr } = await supabaseClient.rpc('get_customer_history', {
        p_customer_id: primaryCustomer.id,
      });

      if (!rpcErr && rpcData) {
        setHistoryData({
          stores: rpcData.stores || [],
          credits: rpcData.credits || [],
          payments: rpcData.payments || [],
        });
      } else {
        const customerIds = custRows.map((c) => c.id);
        const [csRes, credRes, payRes] = await Promise.all([
          supabaseClient
            .from('customer_stores')
            .select('*, stores(id, store_name)')
            .in('customer_id', customerIds),
          supabaseClient
            .from('credits')
            .select('*')
            .in('customer_id', customerIds)
            .order('created_at', { ascending: false }),
          supabaseClient
            .from('payments')
            .select('*')
            .in('customer_id', customerIds)
            .order('payment_date', { ascending: false }),
        ]);

        let csRows = csRes.data || [];
        // Si el join falla por RLS/relación, consultar customer_stores y stores por separado
        if (csRes.error) {
          const plainCs = await supabaseClient
            .from('customer_stores')
            .select('*')
            .in('customer_id', customerIds);
          csRows = plainCs.data || [];
        }

        const missingNameIds = csRows
          .filter((cs) => !cs.stores?.store_name && cs.store_id)
          .map((cs) => cs.store_id);
        const storeNameById = new Map();
        if (missingNameIds.length > 0) {
          const { data: stRows } = await supabaseClient
            .from('stores')
            .select('id, store_name')
            .in('id', [...new Set(missingNameIds)]);
          (stRows || []).forEach((st) => storeNameById.set(st.id, st.store_name));
        }

        const dedupStores = new Map();
        csRows.forEach((cs) => {
          const key = String(cs.store_id);
          const name = cs.stores?.store_name || storeNameById.get(cs.store_id) || 'Tienda';
          if (!dedupStores.has(key)) {
            dedupStores.set(key, {
              store_id: cs.store_id,
              store_name: name,
              current_balance: Number(cs.current_balance || 0),
              credit_limit: Number(cs.credit_limit || 0),
              alias: cs.alias,
            });
          }
        });

        setHistoryData({
          stores: Array.from(dedupStores.values()),
          credits: credRes.data || [],
          payments: payRes.data || [],
        });
      }
    } catch (err) {
      toast.error('Error consultando historial del cliente', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialDoc && supabaseClient) {
      setDocInput(initialDoc);
      runAuditByDocument(initialDoc);
    }
  }, [initialDoc, supabaseClient]);

  const handleSubmitSearch = (e) => {
    e.preventDefault();
    const trimmed = docInput.trim();
    if (!trimmed) return;
    setSearchParams({ doc: trimmed });
    runAuditByDocument(trimmed);
  };

  const audit = useMemo(() => {
    if (!historyData) return null;
    return auditCustomerPaymentHabit(
      historyData.stores,
      historyData.credits,
      historyData.payments,
    );
  }, [historyData]);

  const simulatedAudit = useMemo(() => {
    if (!historyData || !audit) return null;
    const simVal = Number(String(simAmountInput).replace(/[^0-9]/g, ''));
    if (!simVal || simVal <= 0) return null;

    let remainingSim = simVal;
    const todayIso = new Date().toISOString();
    const simPayments = [...(historyData.payments || [])];
    const simStores = (historyData.stores || []).map((s) => ({ ...s }));

    const ledgersSorted = [...(audit.storeLedgers || [])].sort((a, b) => {
      const aHasOverdue = a.items.some((i) => i.auditStatus === 'overdue') ? 1 : 0;
      const bHasOverdue = b.items.some((i) => i.auditStatus === 'overdue') ? 1 : 0;
      return bHasOverdue - aHasOverdue;
    });

    ledgersSorted.forEach((ledger) => {
      if (remainingSim <= 0) return;
      const storeObj = simStores.find((s) => String(s.store_id) === String(ledger.store_id));
      const ledgerOpen = ledger.items.reduce((sum, i) => sum + (i.isPaid ? 0 : i.remaining), 0);
      const openInStore = Math.max(ledgerOpen, Number(storeObj?.current_balance || 0));
      if (openInStore <= 0) return;

      const applied = Math.min(openInStore, remainingSim);
      remainingSim -= applied;

      simPayments.push({
        id: `sim-${ledger.store_id}`,
        store_id: ledger.store_id === '__default__' ? null : ledger.store_id,
        amount: applied,
        payment_date: todayIso,
        created_at: todayIso,
        status: 'completed',
      });

      if (storeObj) {
        storeObj.current_balance = Math.max(0, Number(storeObj.current_balance || 0) - applied);
      }
    });

    return auditCustomerPaymentHabit(simStores, historyData.credits, simPayments);
  }, [historyData, audit, simAmountInput]);

  const triggerDownloadBlob = (blob, fileName) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadGraphic = async () => {
    if (!customer || !audit) return;
    try {
      const blob = await generateRatingCardPngBlob(customer, audit);
      if (!blob) throw new Error('No se pudo generar la imagen');
      triggerDownloadBlob(blob, `rating-${customer.document_number || 'cliente'}.png`);
      toast.success('Gráfico descargado');
    } catch (err) {
      toast.error('No se pudo generar el gráfico', { description: err.message });
    }
  };

  const handleShareWhatsApp = async () => {
    if (!customer || !audit) return;
    if (!customer.phone) {
      toast.error('Este cliente no tiene teléfono registrado');
      return;
    }

    const message = buildWhatsAppRatingMessage(customer, audit);
    const waUrl = buildWhatsAppUrl(customer.phone, message);
    if (!waUrl) {
      toast.error('El número de teléfono del cliente no es válido');
      return;
    }

    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

    // En computador: abrir WhatsApp en nueva pestaña SINCRÓNICAMENTE antes de cualquier await
    // para evitar que el navegador bloquee la ventana emergente.
    if (!isMobileDevice) {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }

    setSharingWa(true);
    try {
      const blob = await generateRatingCardPngBlob(customer, audit);

      // En celular con Web Share API para archivos, compartir imagen + texto directo
      if (
        isMobileDevice &&
        blob &&
        typeof navigator !== 'undefined' &&
        navigator.share &&
        navigator.canShare
      ) {
        const file = new File([blob], `rating-${customer.document_number || 'cliente'}.png`, {
          type: 'image/png',
        });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: 'Reporte de calificación Tenderito',
              text: message,
            });
            return;
          } catch (shareErr) {
            if (shareErr?.name === 'AbortError') return;
          }
        }
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      }

      // Copiar la imagen al portapapeles (o descargarla si el navegador no permite portapapeles)
      let copiedImage = false;
      if (blob && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          copiedImage = true;
        } catch (_clipErr) {
          copiedImage = false;
        }
      }

      if (!copiedImage && blob) {
        triggerDownloadBlob(blob, `rating-${customer.document_number || 'cliente'}.png`);
      }

      if (copiedImage) {
        toast.success('¡WhatsApp abierto e imagen copiada!', {
          description:
            'Se abrió WhatsApp en una nueva pestaña con el resumen listo. Presiona Ctrl+V (o Cmd+V) en el chat para pegar el gráfico.',
          duration: 7000,
        });
      } else {
        toast.info('WhatsApp abierto y gráfico descargado', {
          description:
            'Se abrió WhatsApp en una nueva pestaña con el resumen listo. Adjunta la imagen descargada en el chat.',
          duration: 7000,
        });
      }
    } catch (err) {
      toast.error('Error al preparar el gráfico', { description: err.message });
    } finally {
      setSharingWa(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Encabezado y Buscador por Cédula */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-orange-400" />
            Explicación de Calificación del Cliente
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Digita la cédula del cliente para ver en palabras claras por qué tiene su puntaje y enviárselo con su gráfico por WhatsApp.
          </p>
        </div>

        <form onSubmit={handleSubmitSearch} className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Digita la cédula del cliente..."
              value={docInput}
              onChange={(e) => setDocInput(e.target.value)}
              className="pl-9 w-64 h-10 text-xs font-mono"
            />
          </div>
          <Button type="submit" loading={loading} className="h-10 bg-orange-600 hover:bg-orange-500">
            Consultar
          </Button>
        </form>
      </div>

      {/* Estado vacío inicial */}
      {!customer && !notFoundDoc && !loading && (
        <Card className="border-slate-800/80 bg-slate-900/40">
          <CardContent className="py-12 text-center space-y-2">
            <ShieldCheck className="h-10 w-10 text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-300">
              Ingresa la cédula de un cliente para ver su reporte completo
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Verás de forma sencilla cómo se calculó cada punto, qué fiados están pendientes y podrás enviarle el gráfico y la explicación directo a su WhatsApp.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Cliente no encontrado */}
      {notFoundDoc && !loading && (
        <Card className="border-rose-500/30 bg-rose-950/20">
          <CardContent className="py-8 text-center space-y-2">
            <XCircle className="h-9 w-9 text-rose-400 mx-auto" />
            <p className="text-sm font-bold text-rose-200">
              No se encontró ningún cliente con el documento "{notFoundDoc}"
            </p>
            <p className="text-xs text-slate-400">
              Verifica que la cédula esté bien escrita e intenta nuevamente.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Reporte Completo */}
      {customer && audit && !loading && (
        <div className="space-y-6">
          {/* 1. Tarjeta Resumen + WhatsApp Directo */}
          <Card className="border-slate-800 bg-slate-900/70">
            <CardContent className="p-5 sm:p-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl font-black text-white">{customer.name}</h2>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${audit.tierStyle.badgeClass}`}>
                      {audit.label}
                    </span>
                    {audit.isRecentHistoryRule && (
                      <Badge variant="secondary" className="text-[10px]">
                        Cliente nuevo en evaluación
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                    <span className="flex items-center gap-1.5 font-mono">
                      <FileText className="h-3.5 w-3.5 text-slate-500" />
                      {customer.document_type || 'CC'} {customer.document_number}
                    </span>
                    <span className="flex items-center gap-1.5 font-mono">
                      <Phone className="h-3.5 w-3.5 text-slate-500" />
                      {customer.phone || 'Sin teléfono'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Store className="h-3.5 w-3.5 text-slate-500" />
                      {audit.metrics.storesCount} tienda{audit.metrics.storesCount === 1 ? '' : 's'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 pt-1">{audit.description}</p>
                </div>

                {/* Score + Botones WhatsApp y Descarga */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl px-5 py-3 min-w-[155px] text-center">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Puntaje Actual
                    </div>
                    <div className={`text-3xl font-black mt-0.5 ${audit.tierStyle.accentText}`}>
                      {audit.score !== null ? `${audit.score}` : '—'}
                      <span className="text-sm font-bold text-slate-500"> / 100</span>
                    </div>
                    {audit.score !== null && (
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-2">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${audit.score}%`,
                            backgroundColor: audit.tierStyle.barColor,
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <Button
                      onClick={handleShareWhatsApp}
                      loading={sharingWa}
                      disabled={!customer.phone}
                      className="h-11 px-4 bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white font-bold flex items-center gap-2 shadow-lg disabled:opacity-40">
                      <WhatsAppIcon className="h-4 w-4 fill-current" />
                      Enviar gráfico y explicación por WhatsApp
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleDownloadGraphic}
                      className="h-8 text-[11px] text-slate-300 flex items-center justify-center gap-1.5">
                      <Download className="h-3.5 w-3.5" />
                      Descargar imagen del gráfico
                    </Button>
                  </div>
                </div>
              </div>

              {/* Aviso de límite por atraso grave */}
              {audit.safetyCap.applied && (
                <div className="mt-4 p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 flex items-start gap-2.5 text-xs text-rose-200">
                  <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Nota limitada por atraso importante:</span>{' '}
                    {audit.safetyCap.reason} (Sin ese límite habría sumado{' '}
                    <span className="font-mono font-bold">{audit.uncappedScore}/100</span>).
                  </div>
                </div>
              )}

              {/* KPIs rápidos */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-800/80">
                <div className="bg-slate-950/50 rounded-lg p-3 border border-slate-800/60">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Total Fiado</div>
                  <div className="text-sm font-black text-white mt-0.5">
                    {formatCurrency(audit.metrics.totalCreditsAmount)}
                  </div>
                  <div className="text-[11px] text-slate-500">{audit.metrics.creditsCount} fiados</div>
                </div>

                <div className="bg-slate-950/50 rounded-lg p-3 border border-slate-800/60">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Total Abonado</div>
                  <div className="text-sm font-black text-emerald-400 mt-0.5">
                    {formatCurrency(audit.metrics.totalPaymentsAmount)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {audit.metrics.paymentsCount} abonos ({audit.metrics.paymentPercentage}%)
                  </div>
                </div>

                <div className="bg-slate-950/50 rounded-lg p-3 border border-slate-800/60">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Saldo Pendiente</div>
                  <div className="text-sm font-black text-amber-300 mt-0.5">
                    {formatCurrency(audit.metrics.totalBalance)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {audit.metrics.storesPaidCount}/{audit.metrics.storesCount} tiendas en $0
                  </div>
                </div>

                <div className="bg-slate-950/50 rounded-lg p-3 border border-slate-800/60">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Atrasos Activos</div>
                  <div
                    className={`text-sm font-black mt-0.5 ${audit.metrics.overdueCount > 0 ? 'text-rose-400' : 'text-emerald-400'
                      }`}>
                    {audit.metrics.overdueCount > 0
                      ? `${audit.metrics.overdueCount} vencido${audit.metrics.overdueCount === 1 ? '' : 's'}`
                      : audit.metrics.maxOpenDaysNoDue > 15
                        ? `Sin fecha (${audit.metrics.maxOpenDaysNoDue}d)`
                        : 'Al día'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {audit.metrics.overdueCount > 0
                      ? `${formatCurrency(audit.metrics.overdueBalance)} · máx ${audit.metrics.maxOverdueDays} días`
                      : audit.metrics.maxOpenDaysNoDue > 15
                        ? 'Deuda abierta sin límite de pago'
                        : 'Sin atrasos'}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. Desglose claro en 4 preguntas sencillas */}
          {audit.breakdown && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  key: 'currentMora',
                  title: '1. ¿Estás al día con tus pagos?',
                  data: audit.breakdown.currentMora,
                  color: '#ef4444',
                },
                {
                  key: 'historicalPunctuality',
                  title: '2. ¿Has pagado a tiempo tus fiados anteriores?',
                  data: audit.breakdown.historicalPunctuality,
                  color: '#0ea5e9',
                },
                {
                  key: 'paymentRhythm',
                  title: '3. ¿Qué tan seguido abonas?',
                  data: audit.breakdown.paymentRhythm,
                  color: '#10b981',
                },
                {
                  key: 'exigibleCoverage',
                  title: '4. ¿Cuánto has pagado de tus deudas?',
                  data: audit.breakdown.exigibleCoverage,
                  color: '#f59e0b',
                },
              ].map((pillar) => {
                const pct = Math.round((pillar.data.pts / pillar.data.max) * 100);
                return (
                  <Card key={pillar.key} className="border-slate-800 bg-slate-900/60">
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-white">{pillar.title}</span>
                        <span className="text-xs font-mono font-black text-slate-200">
                          {pillar.data.pts} / {pillar.data.max} pts
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: pillar.color }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {pillar.data.explanation}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {/* 3. Consejos + Simulador de Abono */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border-slate-800 bg-slate-900/60">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-white uppercase tracking-wider">
                  <Sparkles className="h-4 w-4 text-orange-400" />
                  ¿Qué se le recomienda al cliente?
                </div>
                <ul className="space-y-2">
                  {audit.recommendations.map((rec, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-slate-300 flex items-start gap-2 bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60">
                      <TrendingUp className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card className="border-slate-800 bg-slate-900/60">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-white uppercase tracking-wider">
                    <Calculator className="h-4 w-4 text-cyan-400" />
                    Simulador: ¿Si abona hoy?
                  </div>
                  {audit.metrics.overdueBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => setSimAmountInput(String(Math.round(audit.metrics.overdueBalance)))}
                      className="text-[11px] font-bold text-cyan-400 hover:underline">
                      Pagar lo vencido ({formatCurrency(audit.metrics.overdueBalance)})
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Monto de prueba (ej: 50000)"
                    value={simAmountInput}
                    onChange={(e) => setSimAmountInput(e.target.value.replace(/[^0-9]/g, ''))}
                    className="h-9 text-xs font-mono"
                  />
                  {audit.metrics.totalBalance > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSimAmountInput(String(Math.round(audit.metrics.totalBalance)))}
                      className="h-9 text-xs shrink-0">
                      Pagar todo
                    </Button>
                  )}
                </div>

                {simulatedAudit ? (
                  <div className="p-3 rounded-lg bg-slate-950/70 border border-cyan-500/30 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-slate-400">
                        Si abona hoy{' '}
                        <span className="text-white font-bold">
                          {formatCurrency(Number(simAmountInput))}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-cyan-300 mt-0.5">
                        Subiría a: {simulatedAudit.label}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`text-xl font-black ${simulatedAudit.tierStyle.accentText}`}>
                        {simulatedAudit.score}/100
                      </span>
                      {audit.score !== null && simulatedAudit.score !== null && (
                        <div className="text-[11px] font-mono text-emerald-400">
                          {simulatedAudit.score - audit.score >= 0 ? '+' : ''}
                          {simulatedAudit.score - audit.score} pts
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Prueba un monto aquí para decirle al cliente a cuánto subiría su puntaje si abona hoy.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 4. Detalle de fiados y abonos por tienda */}
          <div className="space-y-4">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Store className="h-4 w-4 text-orange-400" />
              Detalle de fiados y abonos por tienda ({audit.storeLedgers.length})
            </h3>

            {audit.storeLedgers.map((ledger) => (
              <Card key={ledger.store_id} className="border-slate-800 bg-slate-900/50">
                <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-950/40">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{ledger.store_name}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {ledger.items.length} fiados · {ledger.paymentsCount} abonos
                    </Badge>
                  </div>
                  <div className="text-xs font-mono">
                    Debe en esta tienda:{' '}
                    <span
                      className={`font-bold ${ledger.current_balance > 0 ? 'text-amber-300' : 'text-emerald-400'
                        }`}>
                      {formatCurrency(ledger.current_balance)}
                    </span>
                  </div>
                </div>

                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-slate-950/50 border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                      <tr>
                        <th className="px-4 py-2.5">Fecha Fiado</th>
                        <th className="px-4 py-2.5">Qué fió</th>
                        <th className="px-4 py-2.5">Valor</th>
                        <th className="px-4 py-2.5">Fecha Límite</th>
                        <th className="px-4 py-2.5">Falta por Pagar</th>
                        <th className="px-4 py-2.5">Se Pagó el</th>
                        <th className="px-4 py-2.5">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {ledger.items.map((item, idx) => (
                        <tr key={item.id || idx} className="hover:bg-slate-800/30">
                          <td className="px-4 py-2.5 whitespace-nowrap text-slate-400">
                            {formatDate(item.created_at)}
                          </td>
                          <td className="px-4 py-2.5 font-medium text-white max-w-[200px] truncate">
                            {item.description}
                          </td>
                          <td className="px-4 py-2.5 font-mono">
                            {formatCurrency(item.amount)}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap text-slate-400">
                            {item.due_date ? (
                              formatDate(item.due_date)
                            ) : (
                              <span className="text-slate-500">Sin fecha límite</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono">
                            <span className={item.remaining > 0 ? 'text-amber-300 font-bold' : 'text-slate-500'}>
                              {formatCurrency(item.remaining)}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap text-slate-400">
                            {item.settledMs
                              ? formatDate(new Date(item.settledMs).toISOString())
                              : '—'}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            {item.auditStatus === 'paid_on_time' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {item.auditLabel}
                              </span>
                            )}
                            {item.auditStatus === 'paid_late' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400">
                                <Clock className="h-3.5 w-3.5" />
                                {item.auditLabel}
                              </span>
                            )}
                            {item.auditStatus === 'current' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-400">
                                <Clock className="h-3.5 w-3.5" />
                                {item.auditLabel}
                              </span>
                            )}
                            {item.auditStatus === 'stale' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
                                <Clock className="h-3.5 w-3.5" />
                                {item.auditLabel}
                              </span>
                            )}
                            {item.auditStatus === 'overdue' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                {item.auditLabel}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
