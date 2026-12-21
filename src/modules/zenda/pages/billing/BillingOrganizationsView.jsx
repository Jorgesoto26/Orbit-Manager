import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Search,
  RefreshCw,
  Plus,
  Eye,
  History,
  ChevronRight,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useBillingManager } from '@/modules/zenda/hooks/useBillingManager';
import { BillingComprobanteModal } from '@/modules/zenda/components/billing/BillingComprobanteModal';
import { BillingManualInvoiceModal } from '@/modules/zenda/components/billing/BillingManualInvoiceModal';
import { BillingHistoryModal } from '@/modules/zenda/components/billing/BillingHistoryModal';
import { BillingRoutesDetailModal } from '@/modules/zenda/components/billing/BillingRoutesDetailModal';
import { BillingMigrationBanner } from '@/modules/zenda/components/billing/BillingMigrationBanner';
import { ESTADOS_MOROSIDAD_BADGES } from '@/modules/zenda/lib/constants';
import { formatCurrency, formatDate } from '@/lib/utils';

export default function BillingOrganizationsView() {
  const {
    loading,
    actionLoading,
    needsMigration,
    fetchOrganizationsBilling,
    generarFacturaManual,
    validarPago,
  } = useBillingManager();

  const [orgs, setOrgs] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  const [selectedOrgForInvoice, setSelectedOrgForInvoice] = useState(null);
  const [selectedOrgForHistory, setSelectedOrgForHistory] = useState(null);
  const [selectedInvoiceForReview, setSelectedInvoiceForReview] = useState(null);
  const [selectedOrgForRoutes, setSelectedOrgForRoutes] = useState(null);

  const loadData = useCallback(async () => {
    const res = await fetchOrganizationsBilling();
    if (res?.data) {
      setOrgs(res.data);
    }
  }, [fetchOrganizationsBilling]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const total = orgs.length;
    let alDia = 0;
    let enRevision = 0;
    let enMora = 0;
    let suspendidas = 0;
    let proyeccionTotal = 0;

    orgs.forEach((o) => {
      const st = o.billing_status;
      if (st === 'al_dia') alDia++;
      else if (st === 'en_revision') enRevision++;
      else if (st === 'gracia_lectura' || st === 'mora_critica' || st === 'alerta_previa') enMora++;
      else if (st === 'suspendido') suspendidas++;

      proyeccionTotal += (o.rutas_activas || 0) * (o.tarifa_ruta || 40000);
    });

    return { total, alDia, enRevision, enMora, suspendidas, proyeccionTotal };
  }, [orgs]);

  const filteredOrgs = useMemo(() => {
    return orgs.filter((org) => {
      if (statusFilter === 'al_dia' && org.billing_status !== 'al_dia') return false;
      if (statusFilter === 'en_revision' && org.billing_status !== 'en_revision') return false;
      if (
        statusFilter === 'en_mora' &&
        !['gracia_lectura', 'mora_critica', 'alerta_previa'].includes(org.billing_status)
      ) {
        return false;
      }
      if (statusFilter === 'suspendido' && org.billing_status !== 'suspendido') return false;

      if (!search.trim()) return true;
      const term = search.toLowerCase();
      const name = (org.organizacion_nombre || '').toLowerCase();
      const admin = (org.admin_nombre || '').toLowerCase();
      const tel = (org.admin_telefono || '').toLowerCase();
      const email = (org.admin_email || '').toLowerCase();

      return (
        name.includes(term) ||
        admin.includes(term) ||
        tel.includes(term) ||
        email.includes(term)
      );
    });
  }, [orgs, statusFilter, search]);

  const handleManualInvoiceGenerate = async (orgId, fechaCorte) => {
    await generarFacturaManual(orgId, fechaCorte);
    await loadData();
  };

  const handleValidateReceipt = async ({ invoiceId, esValido, notas, organizacionId }) => {
    await validarPago(invoiceId, esValido, notas, organizacionId);
    setSelectedInvoiceForReview(null);
    await loadData();
  };

  return (
    <div className="space-y-6">
      {needsMigration && <BillingMigrationBanner />}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="p-4">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Organizaciones
          </span>
          <span className="text-2xl font-black text-white mt-1 block">
            {stats.total}
          </span>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-500">
          <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
            Al Día
          </span>
          <span className="text-2xl font-black text-emerald-300 mt-1 block">
            {stats.alDia}
          </span>
        </Card>

        <Card className="p-4 border-l-4 border-l-amber-500">
          <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">
            Por Validar
          </span>
          <span className="text-2xl font-black text-amber-300 mt-1 block">
            {stats.enRevision}
          </span>
        </Card>

        <Card className="p-4 border-l-4 border-l-orange-500">
          <span className="text-[10px] font-bold text-orange-400 uppercase tracking-wider block">
            En Mora / Gracia
          </span>
          <span className="text-2xl font-black text-orange-300 mt-1 block">
            {stats.enMora}
          </span>
        </Card>

        <Card className="p-4 border-l-4 border-l-red-500">
          <span className="text-[10px] font-bold text-red-400 uppercase tracking-wider block">
            Suspendidas
          </span>
          <span className="text-2xl font-black text-red-300 mt-1 block">
            {stats.suspendidas}
          </span>
        </Card>

        <Card className="p-4 bg-slate-950/80 border-slate-700 col-span-2 md:col-span-1 lg:col-span-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Proyección Mensual
          </span>
          <span className="text-lg font-black text-white mt-1 block truncate">
            {formatCurrency(stats.proyeccionTotal)}
          </span>
        </Card>
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Buscar organización, admin o celular..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-800 bg-slate-950/70 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[var(--brand-primary)]"
            />
          </div>

          <div className="flex items-center gap-2">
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

        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 text-xs select-none">
          {[
            { id: 'todos', label: 'Todas', count: stats.total },
            { id: 'en_revision', label: 'Por Validar', count: stats.enRevision },
            { id: 'al_dia', label: 'Al Día', count: stats.alDia },
            { id: 'en_mora', label: 'En Mora / Gracia', count: stats.enMora },
            { id: 'suspendido', label: 'Suspendidas', count: stats.suspendidas },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all shrink-0 flex items-center gap-1.5 ${
                  active
                    ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    active ? 'bg-black/25 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300 min-w-[650px]">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px] font-semibold">
              <tr>
                <th className="py-3.5 px-4">Organización</th>
                <th className="py-3.5 px-4">Administrador</th>
                <th className="py-3.5 px-4 text-center">Rutas Activas</th>
                <th className="py-3.5 px-4">Estado Cobro</th>
                <th className="py-3.5 px-4">Última Factura</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading && orgs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-400" />
                    <span>Cargando estado de facturación...</span>
                  </td>
                </tr>
              ) : filteredOrgs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Building2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="font-semibold text-slate-300 text-sm">No se encontraron organizaciones</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Prueba ajustando los filtros o el texto de búsqueda.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredOrgs.map((org) => {
                  const badgeInfo = ESTADOS_MOROSIDAD_BADGES[org.billing_status] || {
                    label: org.billing_status,
                    bg: 'bg-slate-800 text-slate-300 border-slate-700',
                    dot: 'bg-slate-400',
                  };

                  return (
                    <tr key={org.organizacion_id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <Link
                          to={`/zenda/organizaciones/${org.organizacion_id}`}
                          className="font-bold text-white hover:text-blue-400 transition-colors block text-sm"
                        >
                          {org.organizacion_nombre}
                        </Link>
                        <span className="text-[10px] text-slate-500">
                          Creada: {formatDate(org.fecha_registro)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-200">{org.admin_nombre}</div>
                        <div className="text-[11px] text-slate-400">{org.admin_telefono}</div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                            {org.rutas_activas || 0} {org.rutas_activas === 1 ? 'ruta' : 'rutas'}
                            <span className="text-[10px] font-normal text-blue-300/80">
                              ({formatCurrency((org.rutas_activas || 0) * (org.tarifa_ruta || 40000))})
                            </span>
                          </span>
                          {org.tiene_precio_especial ? (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30"
                              title="Organización con tarifa especial personalizada"
                            >
                              ⭐ Especial: {formatCurrency(org.tarifa_ruta)}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500">
                              Estándar: {formatCurrency(org.tarifa_ruta || 40000)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeInfo.bg}`}
                          title={badgeInfo.description}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${badgeInfo.dot}`} />
                          {badgeInfo.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {org.factura_id ? (
                          <div>
                            <span className="font-bold text-white text-xs block">
                              {formatCurrency(org.factura_total)}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Corte: {formatDate(org.fecha_corte)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-500 italic text-[11px]">
                            Sin facturas generadas
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {org.billing_status === 'en_revision' && (
                            <Button
                              size="sm"
                              variant="default"
                              className="text-xs h-7 px-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold gap-1 border-amber-500/30"
                              onClick={() => {
                                setSelectedInvoiceForReview({
                                  invoice_id: org.factura_id,
                                  id: org.factura_id,
                                  organizacion_id: org.organizacion_id,
                                  organizacion_nombre: org.organizacion_nombre,
                                  admin_nombre: org.admin_nombre,
                                  admin_telefono: org.admin_telefono,
                                  admin_email: org.admin_email,
                                  total: org.factura_total,
                                  num_vendedores: org.rutas_activas,
                                  comprobante_url: org.comprobante_url,
                                });
                              }}
                              title="Revisar soporte de pago"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Validar</span>
                            </Button>
                          )}

                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-7 px-2 gap-1"
                            onClick={() => setSelectedOrgForInvoice(org)}
                            title="Generar factura para esta organización"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Factura</span>
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-xs h-7 px-2 text-slate-400 hover:text-blue-400"
                            onClick={() => setSelectedOrgForRoutes(org)}
                            title="Ver detalle de rutas y corte"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-xs h-7 px-2 text-slate-400 hover:text-blue-400"
                            onClick={() => setSelectedOrgForHistory(org)}
                            title="Ver historial de facturas"
                          >
                            <History className="h-3.5 w-3.5" />
                          </Button>

                          <Link
                            to={`/zenda/organizaciones/${org.organizacion_id}?tab=facturacion`}
                            className="p-1 text-slate-400 hover:text-white transition-colors"
                            title="Ver detalle completo"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <BillingManualInvoiceModal
        isOpen={Boolean(selectedOrgForInvoice)}
        onClose={() => setSelectedOrgForInvoice(null)}
        org={selectedOrgForInvoice}
        onGenerate={handleManualInvoiceGenerate}
        loading={actionLoading}
      />

      <BillingHistoryModal
        isOpen={Boolean(selectedOrgForHistory)}
        onClose={() => setSelectedOrgForHistory(null)}
        org={selectedOrgForHistory}
        onReviewReceipt={(inv) => setSelectedInvoiceForReview(inv)}
      />

      <BillingRoutesDetailModal
        isOpen={Boolean(selectedOrgForRoutes)}
        onClose={() => setSelectedOrgForRoutes(null)}
        organizacionId={selectedOrgForRoutes?.organizacion_id}
        organizacionNombre={selectedOrgForRoutes?.organizacion_nombre}
        tarifaRuta={selectedOrgForRoutes?.tarifa_ruta || 40000}
      />

      <BillingComprobanteModal
        isOpen={Boolean(selectedInvoiceForReview)}
        onClose={() => setSelectedInvoiceForReview(null)}
        invoice={selectedInvoiceForReview}
        onValidate={handleValidateReceipt}
        actionLoading={actionLoading}
      />
    </div>
  );
}
