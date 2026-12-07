import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { getFacturasByOrganizacion } from '@/modules/zenda/services/billingManagerService';
import { ESTADOS_FACTURACION_BADGES } from '@/modules/zenda/lib/constants';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/utils';
import {
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Receipt,
} from 'lucide-react';

export function BillingHistoryModal({
  isOpen,
  onClose,
  org,
  onReviewReceipt,
}) {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen || !org) {
      setInvoices([]);
      return;
    }

    let isMounted = true;
    setLoading(true);

    getFacturasByOrganizacion(org.organizacion_id || org.id)
      .then((res) => {
        if (isMounted) {
          setInvoices(res.data || []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, org]);

  if (!isOpen || !org) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Historial de Facturación"
      description={`Facturas emitidas y estado de pagos para ${org.organizacion_nombre || org.nombre}`}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
            <span className="text-xs">Cargando facturas...</span>
          </div>
        ) : invoices.length === 0 ? (
          <div className="py-12 text-center text-slate-400 bg-slate-950/50 rounded-xl border border-dashed border-slate-800">
            <Receipt className="h-10 w-10 text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-300">Sin facturas registradas</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Esta organización aún no tiene facturas mensuales generadas en el sistema.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs text-slate-300 min-w-[650px]">
              <thead className="bg-slate-950/70 border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px] font-semibold">
                <tr>
                  <th className="py-3 px-4">Período / Emisión</th>
                  <th className="py-3 px-4">Vencimiento</th>
                  <th className="py-3 px-4 text-center">Rutas</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-center">Estado</th>
                  <th className="py-3 px-4">Validación / Soporte</th>
                  <th className="py-3 px-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {invoices.map((inv) => {
                  const badge = ESTADOS_FACTURACION_BADGES[inv.estado] || {
                    label: inv.estado,
                    bg: 'bg-slate-800 text-slate-300 border-slate-700',
                    dot: 'bg-slate-400',
                  };

                  return (
                    <tr key={inv.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-white">
                          Mes {inv.periodo_mes} / {inv.periodo_anio}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          Emisión: {formatDate(inv.fecha_emision)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-300 font-medium">
                        {formatDate(inv.fecha_vencimiento)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                          {inv.num_vendedores}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-white">
                        {formatCurrency(inv.total)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.bg}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {inv.estado === 'pagado' ? (
                          <div className="text-[11px]">
                            <span className="text-emerald-400 font-semibold flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Validado
                            </span>
                            <span className="text-slate-400 text-[10px] block">
                              Por: {inv.validado_por || 'Soporte'}
                            </span>
                            {inv.fecha_validacion && (
                              <span className="text-slate-500 text-[10px] block">
                                {formatDateTime(inv.fecha_validacion)}
                              </span>
                            )}
                          </div>
                        ) : inv.estado === 'confirmado_cliente' ? (
                          <div className="text-[11px]">
                            <span className="text-amber-400 font-semibold flex items-center gap-1">
                              <Clock className="h-3 w-3" /> Reportado por admin
                            </span>
                            {inv.fecha_confirmacion_cliente && (
                              <span className="text-slate-500 text-[10px] block">
                                {formatDateTime(inv.fecha_confirmacion_cliente)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-500 text-[11px] italic">
                            Sin comprobante reportado
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {inv.comprobante_url ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-7 px-2.5 gap-1"
                            onClick={() => {
                              onReviewReceipt({
                                ...inv,
                                organizacion_nombre: org.organizacion_nombre || org.nombre,
                              });
                            }}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Ver Comprobante</span>
                          </Button>
                        ) : (
                          <span className="text-slate-600 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-800">
          <Button variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
