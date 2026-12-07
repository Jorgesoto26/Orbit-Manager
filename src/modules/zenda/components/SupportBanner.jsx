import React from 'react';
import { Building2, X } from 'lucide-react';
import { useSupport } from '@/modules/zenda/context/SupportContext';

export function SupportBanner() {
  const { selectedOrg, clearSelectedOrg, isOrgSelected } = useSupport();

  if (!isOrgSelected || !selectedOrg) return null;

  return (
    <div className="mb-5 rounded-xl bg-gradient-to-r from-[#EE272D]/20 via-[#C9A86A]/15 to-[#EE272D]/10 border border-[#EE272D]/35 px-4 py-2.5 flex items-center justify-between text-xs font-medium shadow-md">
      <div className="flex items-center gap-2 min-w-0 pr-2">
        <Building2 className="h-4 w-4 text-[#EE272D] shrink-0" />
        <span className="truncate text-slate-200">
          Supervisión:{' '}
          <strong className="font-semibold text-white tracking-wide">
            {selectedOrg.nombre}
          </strong>{' '}
          {selectedOrg.nit && (
            <span className="text-slate-400 hidden sm:inline">(NIT: {selectedOrg.nit})</span>
          )}
        </span>
        <span className="hidden md:inline text-slate-400 ml-2">
          — Consultas y parámetros filtrados para esta empresa.
        </span>
      </div>
      <button
        type="button"
        onClick={clearSelectedOrg}
        className="flex items-center gap-1 bg-slate-800/80 hover:bg-slate-700 px-2.5 py-1 rounded-lg text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0 text-[11px] font-semibold border border-slate-700"
        title="Quitar filtro de organización"
      >
        <span>Ver todas</span>
        <X className="h-3.5 w-3.5 shrink-0" />
      </button>
    </div>
  );
}
