import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Receipt,
  Plus,
  RefreshCw,
  Eye,
  CheckCircle2,
  Clock,
  Edit2,
  Sparkles,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Switch } from '@/components/ui/Switch';
import { useBillingManager } from '@/modules/zenda/hooks/useBillingManager';
import { BillingComprobanteModal } from '@/modules/zenda/components/billing/BillingComprobanteModal';
import { BillingRoutesDetailModal } from '@/modules/zenda/components/billing/BillingRoutesDetailModal';
import { getBillingCutoffContext } from '@/modules/zenda/lib/billingCutoff';
import { BillingManualInvoiceModal } from '@/modules/zenda/components/billing/BillingManualInvoiceModal';
import { BillingMigrationBanner } from '@/modules/zenda/components/billing/BillingMigrationBanner';
import {
  ESTADOS_FACTURACION_BADGES,
  BILLING_CONFIG_DEFAULTS,
} from '@/modules/zenda/lib/constants';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/utils';

export function OrganizacionFacturacionTab({ org, usuarios = [] }) {
  const {
    loading,
    actionLoading,
    needsMigration,
    fetchFacturasOrg,
    getBillingConfig,
    updateBillingConfig,
    generarFacturaManual,
    validarPago,
  } = useBillingManager();

  const [invoices, setInvoices] = useState([]);
  const [config, setConfig] = useState(null);
  const [selectedInvoiceForReview, setSelectedInvoiceForReview] = useState(null);
  const [selectedInvoiceDetail, setSelectedInvoiceDetail] = useState(null);
  const [routesModalOpen, setRoutesModalOpen] = useState(false);
  const { lastCutoff, nextCutoff } = getBillingCutoffContext();
  const [manualInvoiceModalOpen, setManualInvoiceModalOpen] = useState(false);

  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [savingRate, setSavingRate] = useState(false);
  const [rateForm, setRateForm] = useState({
    tienePrecioEspecial: false,
    precioPorRuta: '40000',
  });

  const vendedoresActivos = usuarios.filter((u) => u.rol === 'vendedor' && u.activo !== false);

  const loadData = useCallback(async () => {
    if (!org?.id) return;
    try {
      const [invRes, cfgRes] = await Promise.all([
        fetchFacturasOrg(org.id),
        getBillingConfig(org.id),
      ]);
      setInvoices(invRes.data || []);
      setConfig(cfgRes.data);
      if (cfgRes.data) {
        setRateForm({
          tienePrecioEspecial: Boolean(cfgRes.data.tiene_precio_especial),
          precioPorRuta: cfgRes.data.precio_por_ruta ? String(cfgRes.data.precio_por_ruta) : '40000',
        });
      }
    } catch (err) {
      console.warn('Error cargando datos de facturación de organización:', err);
    }
  }, [org?.id, fetchFacturasOrg, getBillingConfig]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerateManual = async (orgId, fechaCorte) => {
    await generarFacturaManual(orgId, fechaCorte);
    await loadData();
  };

  const handleValidateReceipt = async ({ invoiceId, esValido, notas, organizacionId }) => {
    await validarPago(invoiceId, esValido, notas, organizacionId);
    setSelectedInvoiceForReview(null);
    await loadData();
  };

  const handleSaveRate = async (e) => {
    e.preventDefault();
    setSavingRate(true);
    try {
      await updateBillingConfig(org.id, {
        tiene_precio_especial: rateForm.tienePrecioEspecial,
        precio_por_ruta: rateForm.tienePrecioEspecial && rateForm.precioPorRuta ? Number(rateForm.precioPorRuta) : null,
      });
      setRateModalOpen(false);
      await loadData();
    } catch (err) {
      console.error('Error guardando tarifa:', err);
    } finally {
      setSavingRate(false);
    }
  };

  const esEspecial = Boolean(config?.tiene_precio_especial);
  const precioPorRuta = (esEspecial && config?.precio_por_ruta) ? config.precio_por_ruta : BILLING_CONFIG_DEFAULTS.PRECIO_POR_RUTA;
  const diaFacturacion = config?.dia_facturacion || BILLING_CONFIG_DEFAULTS.DIA_FACTURACION;
  const proyeccionMensual = vendedoresActivos.length * precioPorRuta;

  const ultimaFactura = invoices.length > 0 ? invoices[0] : null;

  const consolidatedInvoices = useMemo(() => {
    const groups = new Map();
    for (const inv of invoices) {
      const key = `${inv.periodo_anio}-${inv.periodo_mes}`;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key).push(inv);
    }

    return Array.from(groups.values()).map((items) => {
      if (items.length === 1) {
        const single = items[0];
        const isPaid = ['pagado', 'pagada', 'aprobado', 'aprobada'].includes(
          (single.estado || '').toLowerCase()
        );
        return {
          ...single,
          items,
          total_abonado: isPaid ? Number(single.total) || 0 : 0,
          saldo_pendiente: isPaid ? 0 : Number(single.total) || 0,
          is_abonada: false,
        };
      }

      let totalSum = 0;
      let routesSum = 0;
      let paidSum = 0;
      let pendingSum = 0;
      let hasPaid = false;
      let hasUnpaid = false;

      for (const item of items) {
        const amt = Number(item.total) || 0;
        totalSum += amt;
        routesSum += Number(item.num_vendedores) || 0;
        const isPaid = ['pagado', 'pagada', 'aprobado', 'aprobada'].includes(
          (item.estado || '').toLowerCase()
        );
        if (isPaid) {
          hasPaid = true;
          paidSum += amt;
        } else {
          hasUnpaid = true;
          pendingSum += amt;
        }
      }

      const base = items[0];
      const computedEstado =
        hasPaid && hasUnpaid ? 'abonada' : hasPaid ? 'pagado' : base.estado;

      return {
        ...base,
        num_vendedores: routesSum,
        total: totalSum,
        estado: computedEstado,
        items,
        total_abonado: paidSum,
        saldo_pendiente: pendingSum,
        is_abonada: hasPaid && hasUnpaid,
        comprobante_url: items.find((i) => i.comprobante_url)?.comprobante_url || null,
      };
    });
  }, [invoices]);

  return (
    <div className="space-y-6">
      {needsMigration && <BillingMigrationBanner />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Régimen de Tarifa
              </span>
              <button
                type="button"
                onClick={() => setRateModalOpen(true)}
                className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1 hover:underline"
              >
                <Edit2 className="h-3 w-3" />
                <span>Ajustar</span>
              </button>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-white">
                {formatCurrency(precioPorRuta)}
              </span>
              <span className="text-xs text-slate-400 font-medium">/ ruta</span>
            </div>
            <div className="mt-2">
              {esEspecial ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  <Sparkles className="h-3 w-3" /> Tarifa Especial Personalizada
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                  Tarifa Estándar Global
                </span>
              )}
            </div>
          </div>
          <span className="text-[11px] text-slate-400 mt-2 block">
            {vendedoresActivos.length} ruta(s) activa(s) actualmente
          </span>
        </Card>

        <Card className="p-4">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Proyección Mensual
          </span>
          <span className="text-2xl font-black text-white mt-1 block">
            {formatCurrency(proyeccionMensual)}
          </span>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Corte fijado el día {diaFacturacion} de cada mes
          </span>
        </Card>

        <Card className="p-4">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Estado de Factura Reciente
          </span>
          {ultimaFactura ? (
            <div className="mt-1 space-y-1">
              <span className="text-base font-bold text-white block">
                {formatCurrency(ultimaFactura.total)}
              </span>
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    ESTADOS_FACTURACION_BADGES[ultimaFactura.estado]?.bg || 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      ESTADOS_FACTURACION_BADGES[ultimaFactura.estado]?.dot || 'bg-slate-400'
                    }`}
                  />
                  {ESTADOS_FACTURACION_BADGES[ultimaFactura.estado]?.label || ultimaFactura.estado}
                </span>
                <span className="text-[11px] text-slate-400">
                  Vence: {formatDate(ultimaFactura.fecha_vencimiento)}
                </span>
              </div>
            </div>
          ) : (
            <span className="text-xs text-slate-500 mt-2 block italic">
              Sin facturas generadas
            </span>
          )}
        </Card>

        <Card className="p-4 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Generar Corte Manual
            </span>
            <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
              Emite o actualiza de inmediato la factura correspondiente al ciclo de corte.
            </p>
          </div>
          <Button
            size="sm"
            variant="default"
            className="mt-3 font-bold text-xs"
            onClick={() => setManualInvoiceModalOpen(true)}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Generar Factura
          </Button>
        </Card>
      </div>

      <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="space-y-0.5">
          <p className="font-semibold text-white">
            Corte Día 28 (Mes Vencido) · Último corte: {formatDate(lastCutoff)} · Próximo corte: {formatDate(nextCutoff)}
          </p>
          <p className="text-[11px] text-slate-400">
            Las rutas creadas después del {formatDate(lastCutoff)} no entran en esta facturación; ingresan en el próximo corte ({formatDate(nextCutoff)}).
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="text-xs shrink-0"
          onClick={() => setRoutesModalOpen(true)}
        >
          <Eye className="h-3.5 w-3.5 mr-1.5" />
          Ver Detalle de Rutas ({vendedoresActivos.length})
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <CardTitle className="text-base font-bold text-white">
              Historial de Facturas Mensuales
            </CardTitle>
            <p className="text-xs text-slate-400 mt-0.5">
              Registro cronológico de cobros emitidos a {org.nombre}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="text-xs gap-1.5"
            onClick={loadData}
            loading={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Actualizar</span>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {loading && invoices.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-400" />
              <span className="text-xs">Cargando facturas...</span>
            </div>
          ) : invoices.length === 0 ? (
            <div className="py-12 text-center text-slate-400 bg-slate-950/30">
              <Receipt className="h-10 w-10 text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-300">Sin facturas emitidas</p>
              <p className="text-xs text-slate-500 mt-0.5 max-w-sm mx-auto">
                No se han generado facturas para esta organización. Puedes emitir la factura del mes en curso usando el botón "Generar Factura".
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300 min-w-[700px]">
                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Período</th>
                    <th className="py-3 px-4">Fecha Emisión</th>
                    <th className="py-3 px-4">Vencimiento</th>
                    <th className="py-3 px-4 text-center">Rutas Cobradas</th>
                    <th className="py-3 px-4 text-right">Total Factura</th>
                    <th className="py-3 px-4 text-center">Estado</th>
                    <th className="py-3 px-4">Detalle / Validación</th>
                    <th className="py-3 px-4 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {consolidatedInvoices.map((inv) => {
                    const badge =
                      inv.estado === 'abonada'
                        ? {
                            label: 'Abonada',
                            bg: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
                            dot: 'bg-cyan-400',
                          }
                        : ESTADOS_FACTURACION_BADGES[inv.estado] || {
                            label: inv.estado,
                            bg: 'bg-slate-800 text-slate-300 border-slate-700',
                            dot: 'bg-slate-400',
                          };

                    return (
                      <tr key={inv.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-bold text-white">
                          Mes {inv.periodo_mes} / {inv.periodo_anio}
                        </td>
                        <td className="py-3 px-4 text-slate-300 font-medium">
                          {formatDate(inv.fecha_emision)}
                        </td>
                        <td className="py-3 px-4 text-slate-300 font-medium">
                          {formatDate(inv.fecha_vencimiento)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                            {inv.num_vendedores}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-black text-white">
                          {formatCurrency(inv.total)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.bg}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {inv.estado === 'abonada' ? (
                            <div className="text-[11px]">
                              <span className="text-cyan-400 font-bold block">
                                Abonado: {formatCurrency(inv.total_abonado)}
                              </span>
                              <span className="text-amber-400 text-[10px] block">
                                Saldo pendiente: {formatCurrency(inv.saldo_pendiente)}
                              </span>
                            </div>
                          ) : inv.estado === 'pagado' ? (
                            <div className="text-[11px]">
                              <span className="text-emerald-400 font-bold flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" /> Validada por: {inv.validado_por || 'Soporte'}
                              </span>
                              {inv.fecha_validacion && (
                                <span className="text-slate-500 text-[10px] block">
                                  {formatDateTime(inv.fecha_validacion)}
                                </span>
                              )}
                            </div>
                          ) : inv.estado === 'confirmado_cliente' ? (
                            <div className="text-[11px]">
                              <span className="text-amber-400 font-bold flex items-center gap-1">
                                <Clock className="h-3 w-3" /> Comprobante reportado
                              </span>
                              {inv.fecha_confirmacion_cliente && (
                                <span className="text-slate-500 text-[10px] block">
                                  {formatDateTime(inv.fecha_confirmacion_cliente)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500 text-[11px] italic">
                              Pendiente de pago por el cliente
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="text-xs h-7 px-2.5 gap-1"
                              onClick={() => setSelectedInvoiceDetail(inv)}
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              <span>Detalle</span>
                            </Button>
                            {inv.comprobante_url && (
                              <Button
                                size="sm"
                                variant={inv.estado === 'confirmado_cliente' ? 'default' : 'outline'}
                                className={`text-xs h-7 px-2.5 gap-1 ${
                                  inv.estado === 'confirmado_cliente'
                                    ? 'bg-amber-600 hover:bg-amber-500 text-white font-bold border-amber-500/30'
                                    : ''
                                }`}
                                onClick={() => {
                                  setSelectedInvoiceForReview({
                                    ...inv,
                                    organizacion_nombre: org.nombre,
                                    admin_nombre: org.admin ? `${org.admin.nombre || ''} ${org.admin.apellido || ''}`.trim() : 'Admin',
                                    admin_telefono: org.admin?.telefono || org.telefono || '—',
                                    admin_email: org.admin?.email || org.email_contacto || '—',
                                  });
                                }}
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>{inv.estado === 'confirmado_cliente' ? 'Revisar & Aprobar' : 'Ver Comprobante'}</span>
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <BillingManualInvoiceModal
        isOpen={manualInvoiceModalOpen}
        onClose={() => setManualInvoiceModalOpen(false)}
        org={org}
        onGenerate={handleGenerateManual}
        loading={actionLoading}
      />

      <BillingComprobanteModal
        isOpen={Boolean(selectedInvoiceForReview)}
        onClose={() => setSelectedInvoiceForReview(null)}
        invoice={selectedInvoiceForReview}
        onValidate={handleValidateReceipt}
        actionLoading={actionLoading}
      />

      <BillingRoutesDetailModal
        isOpen={routesModalOpen}
        onClose={() => setRoutesModalOpen(false)}
        organizacionId={org.id}
        organizacionNombre={org.nombre}
        tarifaRuta={precioPorRuta}
      />

      <Modal
        isOpen={Boolean(selectedInvoiceDetail)}
        onClose={() => setSelectedInvoiceDetail(null)}
        title={
          selectedInvoiceDetail
            ? `Detalle de Factura · Mes ${selectedInvoiceDetail.periodo_mes} / ${selectedInvoiceDetail.periodo_anio}`
            : 'Detalle de Factura'
        }
        description={`Desglose de cobro y estado de pago para ${org.nombre}`}
        maxWidth="max-w-lg"
      >
        {selectedInvoiceDetail && (() => {
          const isPaid = ['pagado', 'pagada', 'aprobado', 'aprobada'].includes(
            (selectedInvoiceDetail.estado || '').toLowerCase()
          );
          const total = Number(selectedInvoiceDetail.total) || 0;
          const paidAmount =
            selectedInvoiceDetail.total_abonado ?? (isPaid ? total : 0);
          const pendingAmount =
            selectedInvoiceDetail.saldo_pendiente ?? (isPaid ? 0 : total);
          const unitPrice = Number(selectedInvoiceDetail.precio_unitario) || precioPorRuta;
          const routesCount = Number(selectedInvoiceDetail.num_vendedores) || 0;
          const subItems = selectedInvoiceDetail.items || [selectedInvoiceDetail];

          return (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="font-bold text-white text-sm">¿Por qué se cobró este valor?</div>
                <div className="flex justify-between text-slate-300">
                  <span>Rutas cobradas en el corte:</span>
                  <span className="font-bold text-white">{routesCount}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Tarifa por ruta:</span>
                  <span className="font-semibold text-white">{formatCurrency(unitPrice)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-800 text-sm">
                  <span className="font-bold text-white">Total Factura:</span>
                  <span className="font-black text-white">{formatCurrency(total)}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="font-bold text-white text-sm">Estado de Pago</div>
                <div className="flex justify-between text-slate-300">
                  <span>Monto abonado / pagado:</span>
                  <span className="font-bold text-emerald-400">
                    {formatCurrency(paidAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Saldo pendiente:</span>
                  <span className={`font-bold ${pendingAmount === 0 ? 'text-slate-400' : 'text-amber-400'}`}>
                    {formatCurrency(pendingAmount)}
                  </span>
                </div>
                {subItems.length > 1 && (
                  <div className="pt-2 border-t border-slate-800 space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-300 block">
                      Desglose de rutas pagadas vs pendientes ({subItems.length} registros):
                    </span>
                    {subItems.map((sub) => {
                      const subPaid = ['pagado', 'pagada', 'aprobado', 'aprobada'].includes(
                        (sub.estado || '').toLowerCase()
                      );
                      return (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-slate-800"
                        >
                          <span>
                            {sub.num_vendedores} {sub.num_vendedores === 1 ? 'ruta' : 'rutas'} ({formatCurrency(sub.total)})
                          </span>
                          <span
                            className={`font-bold ${
                              subPaid ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {subPaid ? 'Pagada' : 'Pendiente por pagar'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="flex justify-between text-slate-400">
                  <span>Fecha emisión / vencimiento:</span>
                  <span>
                    {formatDate(selectedInvoiceDetail.fecha_emision || selectedInvoiceDetail.created_at)} →{' '}
                    {formatDate(selectedInvoiceDetail.fecha_vencimiento)}
                  </span>
                </div>
                {selectedInvoiceDetail.referencia_pago && (
                  <div className="flex justify-between text-slate-400">
                    <span>Referencia:</span>
                    <span className="font-mono text-white">{selectedInvoiceDetail.referencia_pago}</span>
                  </div>
                )}
                {selectedInvoiceDetail.validado_por && (
                  <div className="flex justify-between text-slate-400">
                    <span>Validado por:</span>
                    <span className="text-emerald-400 font-semibold">{selectedInvoiceDetail.validado_por}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedInvoiceDetail(null);
                    setRoutesModalOpen(true);
                  }}
                >
                  Ver Rutas de la Organización
                </Button>
                <Button type="button" variant="primary" size="sm" onClick={() => setSelectedInvoiceDetail(null)}>
                  Cerrar
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      <Modal
        isOpen={rateModalOpen}
        onClose={() => setRateModalOpen(false)}
        title={`Régimen de Tarifa: ${org?.nombre}`}
        description="Elige si esta organización factura con la tarifa estándar global o con un precio especial pactado."
      >
        <form onSubmit={handleSaveRate} className="space-y-4">
          <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">
                  Tarifa Especial Personalizada
                </span>
                <span className="text-[11px] text-slate-400">
                  Activa para fijar un costo por ruta mensual distinto al general
                </span>
              </div>
              <Switch
                checked={rateForm.tienePrecioEspecial}
                onChange={(checked) =>
                  setRateForm({
                    ...rateForm,
                    tienePrecioEspecial: checked,
                    precioPorRuta: checked ? (rateForm.precioPorRuta || '35000') : '',
                  })
                }
              />
            </div>

            {rateForm.tienePrecioEspecial ? (
              <div className="pt-2 border-t border-slate-800 space-y-1">
                <label className="block text-xs font-semibold text-amber-300">
                  ⭐ Tarifa Especial por Ruta (COP / mes) *
                </label>
                <Input
                  type="number"
                  min="0"
                  step="1000"
                  value={rateForm.precioPorRuta}
                  onChange={(e) => setRateForm({ ...rateForm, precioPorRuta: e.target.value })}
                  placeholder="Ej: 35000"
                  required
                />
                <p className="text-[11px] text-amber-300/80">
                  Cada corte mensual se liquidará multiplicando las rutas activas por este valor específico.
                </p>
              </div>
            ) : (
              <div className="pt-2 border-t border-slate-800">
                <p className="text-xs text-slate-400">
                  <span className="font-semibold text-slate-200">Tarifa Global Estándar:</span> Se aplicará el valor configurado en el Centro de Parametrización ($40.000 COP o el valor global vigente).
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={() => setRateModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={savingRate}>
              Guardar Tarifa
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
