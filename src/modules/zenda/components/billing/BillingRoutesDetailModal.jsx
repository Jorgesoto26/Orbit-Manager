import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { getOrganizationRoutesBreakdown } from '@/modules/zenda/services/billingManagerService';
import { getBillingCutoffContext, classifyRoutesByCutoff } from '@/modules/zenda/lib/billingCutoff';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Users, Calendar, CheckCircle2, Clock } from 'lucide-react';

export function BillingRoutesDetailModal({
  isOpen,
  onClose,
  organizacionId,
  organizacionNombre,
  tarifaRuta = 40000,
}) {
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !organizacionId) return;
    let active = true;
    setLoading(true);
    getOrganizationRoutesBreakdown(organizacionId)
      .then((data) => {
        if (active) setRoutes(data || []);
      })
      .catch(() => {
        if (active) setRoutes([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, organizacionId]);

  const { lastCutoff, nextCutoff } = useMemo(() => getBillingCutoffContext(), []);
  const { billableRoutes, nextCycleRoutes } = useMemo(
    () => classifyRoutesByCutoff(routes, lastCutoff),
    [routes, lastCutoff]
  );

  const activeBillableCount = billableRoutes.filter((r) => r.activo !== false).length;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Detalle de Rutas: ${organizacionNombre || 'Organización'}`}
      description={`Corte día 28 (mes vencido) · Último corte: ${formatDate(lastCutoff)} · Próximo corte: ${formatDate(nextCutoff)}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-[11px] text-slate-400 block">Rutas en Corte Actual</span>
            <span className="text-xl font-black text-emerald-400">
              {activeBillableCount} <span className="text-xs font-normal text-slate-400">activas</span>
            </span>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              Creadas hasta {formatDate(lastCutoff)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-[11px] text-slate-400 block">Rutas Próximo Corte</span>
            <span className="text-xl font-black text-amber-400">{nextCycleRoutes.length}</span>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              Entran el {formatDate(nextCutoff)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-[11px] text-slate-400 block">Valor Corte Actual</span>
            <span className="text-xl font-black text-white">
              {formatCurrency(activeBillableCount * tarifaRuta)}
            </span>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              Tarifa: {formatCurrency(tarifaRuta)} / ruta
            </span>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Cargando rutas y vendedores...
          </div>
        ) : routes.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Esta organización no tiene rutas o vendedores registrados.
          </div>
        ) : (
          <div className="rounded-xl border border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                <tr>
                  <th className="px-3.5 py-2.5">Ruta / Vendedor</th>
                  <th className="px-3.5 py-2.5">Creación</th>
                  <th className="px-3.5 py-2.5">Estado</th>
                  <th className="px-3.5 py-2.5 text-right">Periodo Facturación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {routes.map((r) => {
                  const createdAt = r.created_at ? new Date(r.created_at) : null;
                  const isNextCycle = createdAt && createdAt > lastCutoff;
                  const fullName = `${r.nombre || ''} ${r.apellido || ''}`.trim() || r.email || 'Ruta';
                  return (
                    <tr key={r.id} className="hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold text-white flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{fullName}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {r.email || r.telefono || 'Sin contacto'}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-slate-500" />
                          {formatDate(r.created_at)}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Badge variant={r.activo !== false ? 'success' : 'secondary'} className="text-[10px]">
                          {r.activo !== false ? 'Activa' : 'Inactiva'}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        {isNextCycle ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400">
                            <Clock className="h-3.5 w-3.5" />
                            Próximo corte ({formatDate(nextCutoff)})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Corte actual
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  );
}
