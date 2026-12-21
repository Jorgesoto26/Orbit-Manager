import React, { useState, useEffect, useCallback } from 'react';
import {
  RefreshCw,
  User,
  Phone,
  Clock,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useBillingManager } from '@/modules/zenda/hooks/useBillingManager';
import { BillingComprobanteModal } from '@/modules/zenda/components/billing/BillingComprobanteModal';
import { BillingRoutesDetailModal } from '@/modules/zenda/components/billing/BillingRoutesDetailModal';
import { BillingMigrationBanner } from '@/modules/zenda/components/billing/BillingMigrationBanner';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export default function BillingApprovalsView() {
  const {
    loading,
    actionLoading,
    needsMigration,
    fetchPendingApprovals,
    validarPago,
  } = useBillingManager();

  const [invoices, setInvoices] = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [routesModalOrg, setRoutesModalOrg] = useState(null);

  const loadData = useCallback(async () => {
    const res = await fetchPendingApprovals();
    if (res?.data) {
      setInvoices(res.data);
    }
  }, [fetchPendingApprovals]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleValidate = async ({ invoiceId, esValido, notas, organizacionId }) => {
    try {
      await validarPago(invoiceId, esValido, notas, organizacionId);
      setSelectedInvoice(null);
      await loadData();
    } catch {
      // Error handled in hook
    }
  };

  const totalPendiente = invoices.reduce((acc, curr) => acc + Number(curr.total || 0), 0);

  return (
    <div className="space-y-6">
      {needsMigration && <BillingMigrationBanner />}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <span>Bandeja de Validación de Comprobantes</span>
            <span className="bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-bold px-2.5 py-0.5 rounded-full">
              {invoices.length} {invoices.length === 1 ? 'pendiente' : 'pendientes'}
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Revisa las transferencias reportadas por los administradores de Zendapp y reactiva el servicio al instante.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {invoices.length > 0 && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-2 text-right hidden md:block">
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                Total por conciliar
              </span>
              <span className="text-base font-black text-white">
                {formatCurrency(totalPendiente)}
              </span>
            </div>
          )}

          <Button
            size="sm"
            variant="outline"
            onClick={loadData}
            loading={loading}
            className="text-xs gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Actualizar</span>
          </Button>
        </div>
      </div>

      {loading && invoices.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="p-5 animate-pulse space-y-4">
              <div className="h-5 bg-slate-800 rounded-md w-3/4" />
              <div className="h-3 bg-slate-800 rounded-md w-1/2" />
              <div className="h-16 bg-slate-800/70 rounded-xl" />
              <div className="h-9 bg-slate-800 rounded-xl" />
            </Card>
          ))}
        </div>
      ) : invoices.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="h-14 w-14 rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 mx-auto flex items-center justify-center mb-4">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h3 className="text-base font-bold text-white">
            ¡Bandeja al día!
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
            No hay comprobantes pendientes de validación en este momento. Todas las transferencias reportadas han sido conciliadas.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {invoices.map((inv) => (
            <Card
              key={inv.invoice_id}
              className="p-5 hover:border-slate-700 transition-all flex flex-col justify-between border-t-4 border-t-amber-500 group"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <h3 className="font-bold text-white text-base truncate group-hover:text-blue-400 transition-colors">
                      {inv.organizacion_nombre}
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      Período: Mes {inv.periodo_mes} / {inv.periodo_anio || new Date().getFullYear()}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-semibold bg-blue-500/15 text-blue-300 px-2.5 py-0.5 rounded-full border border-blue-500/30">
                    {inv.num_vendedores} {inv.num_vendedores === 1 ? 'ruta' : 'rutas'}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-slate-300 mb-4 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  <div className="flex items-center gap-2">
                    <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="font-semibold text-white truncate">{inv.admin_nombre}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-400">
                    <Phone className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    <span>{inv.admin_telefono}</span>
                  </div>
                  {inv.referencia_pago && (
                    <div className="text-[11px] pt-1 border-t border-slate-800 font-mono text-blue-400 font-semibold truncate">
                      Ref: {inv.referencia_pago}
                    </div>
                  )}
                </div>

                <div className="bg-slate-950 border border-slate-800 text-white rounded-xl p-3.5 mb-4">
                  <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">
                    Total a Validar en Banco
                  </div>
                  <div className="text-2xl font-black text-white tracking-tight mt-0.5">
                    {formatCurrency(inv.total)}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>Reportado {formatDateTime(inv.fecha_confirmacion_cliente)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full text-xs h-9"
                  onClick={() => setRoutesModalOrg(inv)}
                >
                  Ver Detalle de Rutas ({inv.num_vendedores})
                </Button>
                <Button
                  variant="default"
                  className="w-full font-bold text-xs h-10"
                  onClick={() => setSelectedInvoice(inv)}
                >
                  Revisar Soporte y Validar
                  <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <BillingComprobanteModal
        isOpen={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        invoice={selectedInvoice}
        onValidate={handleValidate}
        actionLoading={actionLoading}
      />

      <BillingRoutesDetailModal
        isOpen={Boolean(routesModalOrg)}
        onClose={() => setRoutesModalOrg(null)}
        organizacionId={routesModalOrg?.organizacion_id}
        organizacionNombre={routesModalOrg?.organizacion_nombre}
        tarifaRuta={routesModalOrg?.precio_unitario || 40000}
      />
    </div>
  );
}
