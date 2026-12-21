import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileCheck2,
  Building2,
  Receipt,
  Calendar,
} from 'lucide-react';
import { getBillingCutoffContext } from '@/modules/zenda/lib/billingCutoff';
import { formatDate } from '@/lib/utils';
import BillingApprovalsView from '@/modules/zenda/pages/billing/BillingApprovalsView';
import BillingOrganizationsView from '@/modules/zenda/pages/billing/BillingOrganizationsView';
import { getPendingApprovals } from '@/modules/zenda/services/billingManagerService';

export default function ZendaFacturacion() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'aprobaciones';
  const [pendingCount, setPendingCount] = useState(0);
  const { lastCutoff, nextCutoff } = getBillingCutoffContext();

  useEffect(() => {
    let isMounted = true;
    getPendingApprovals()
      .then((res) => {
        if (isMounted && res?.data) {
          setPendingCount(res.data.length);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [currentTab]);

  const handleTabChange = (tab) => {
    setSearchParams({ tab });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="border-b border-slate-800 pb-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[var(--brand-primary)] text-white flex items-center justify-center shadow-md">
                <Receipt className="h-5 w-5" />
              </div>
              <span>Facturación de Organizaciones</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Monitoreo de suscripciones mensuales ($40.000 COP / ruta activa) y validación de transferencias bancarias.
            </p>
          </div>
        </div>

        <div className="mb-4 p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Calendar className="h-4 w-4 text-[var(--brand-primary)] shrink-0" />
            <span>
              <strong>Regla de Corte (Día 28 · Mes Vencido):</strong> Último corte cerrado el{' '}
              <strong className="text-white">{formatDate(lastCutoff)}</strong>.
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Rutas creadas después del {formatDate(lastCutoff)} entran en el próximo corte ({formatDate(nextCutoff)}).
          </span>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 border-b border-slate-800 overflow-x-auto no-scrollbar whitespace-nowrap">
          <button
            type="button"
            onClick={() => handleTabChange('aprobaciones')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              currentTab === 'aprobaciones'
                ? 'border-[var(--brand-primary)] text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCheck2 className="h-4 w-4 shrink-0" />
            <span>Validación de Comprobantes</span>
            {pendingCount > 0 && (
              <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('organizaciones')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              currentTab === 'organizaciones'
                ? 'border-[var(--brand-primary)] text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Building2 className="h-4 w-4 shrink-0" />
            <span>Estado de Organizaciones</span>
          </button>
        </div>
      </div>

      <div>
        {currentTab === 'aprobaciones' ? (
          <BillingApprovalsView />
        ) : (
          <BillingOrganizationsView />
        )}
      </div>
    </div>
  );
}
