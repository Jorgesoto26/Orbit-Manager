import React, { useState, useEffect, useCallback } from 'react';
import {
  Sliders,
  Plus,
  Percent,
  Calendar,
  ArrowDownCircle,
  ArrowUpCircle,
  Globe,
  Building2,
  Edit2,
  Receipt,
  Save,
  CreditCard,
  DollarSign,
  Trash2,
  RefreshCw,
  Search,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  getConceptos,
  createConcepto,
  updateConcepto,
  toggleConceptoActivo,
} from '@/modules/zenda/services/parametrizacionService';
import {
  getGlobalBillingConfig,
  updateGlobalBillingConfig,
  getBillingBankAccounts,
  createBillingBankAccount,
  updateBillingBankAccount,
  deleteBillingBankAccount,
} from '@/modules/zenda/services/billingManagerService';
import { BillingMigrationBanner } from '@/modules/zenda/components/billing/BillingMigrationBanner';
import {
  SUPPORTED_CURRENCIES,
  fetchCopExchangeRates,
  convertFromCop,
  formatCurrencyAmount,
} from '@/modules/zenda/services/currencyService';
import { useSupport } from '@/modules/zenda/context/SupportContext';
import { useProjectAuth } from '@/context/ProjectAuthContext';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

const TABS = [
  { id: 'todos', label: 'Todos los Conceptos', icon: Sliders },
  { id: 'gasto', label: 'Conceptos de Gasto', icon: ArrowDownCircle },
  { id: 'ingreso', label: 'Conceptos de Ingreso', icon: ArrowUpCircle },
  { id: 'plazo', label: 'Plazos / Cuotas', icon: Calendar },
  { id: 'interes', label: 'Tasas de Interés', icon: Percent },
  { id: 'facturacion', label: 'Tarifas y Facturación Global', icon: Receipt },
];

export default function ZendaParametrizacion() {
  const { selectedOrgId } = useSupport();
  const { supportProfile } = useProjectAuth();
  const rolSoporte = supportProfile?.rol_soporte || 'superadmin';
  const isSuperAdmin = rolSoporte === 'superadmin';

  const [conceptos, setConceptos] = useState([]);
  const [allConceptos, setAllConceptos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('todos');
  const [searchConceptos, setSearchConceptos] = useState('');
  const [sortOrder, setSortOrder] = useState('asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingConcepto, setEditingConcepto] = useState(null);
  const [formData, setFormData] = useState({
    tipo: 'gasto',
    nombre: '',
    valor: '',
    orden: 0,
    esGlobal: true,
  });
  const [saving, setSaving] = useState(false);

  const [billingConfig, setBillingConfig] = useState({
    precio_por_ruta_defecto: 40000,
    dia_facturacion: 28,
    dias_alerta_previo: 10,
    dias_gracia_lectura: 10,
    dias_bloqueo_total: 18,
    banco: 'Bancolombia',
    tipo_cuenta: 'Ahorros',
    numero_cuenta: '123-456789-00',
    titular_cuenta: 'REACTIVA S.A.S',
    nit_titular: '901.XXX.XXX-X',
  });
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingSaving, setBillingSaving] = useState(false);
  const [billingNeedsMigration, setBillingNeedsMigration] = useState(false);

  const [bankAccounts, setBankAccounts] = useState([]);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [editingBank, setEditingBank] = useState(null);
  const [savingBank, setSavingBank] = useState(false);
  const [exchangeRates, setExchangeRates] = useState({ rates: { COP: 1 }, updatedAt: null });
  const [loadingRates, setLoadingRates] = useState(false);
  const [bankForm, setBankForm] = useState({
    banco: '',
    tipo_cuenta: 'Ahorros',
    numero_cuenta: '',
    titular_cuenta: '',
    nit_titular: '',
    moneda: 'COP',
    orden: 0,
    activo: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getConceptos({
        organizacionId: selectedOrgId,
        tipo: activeTab,
      });
      setConceptos(data);
    } catch (err) {
      toast.error('Error cargando catálogo de conceptos', { description: err.message });
    } finally {
      setLoading(false);
    }
  }, [selectedOrgId, activeTab]);

  const loadExchangeRates = useCallback(async (force = false) => {
    setLoadingRates(true);
    try {
      const res = await fetchCopExchangeRates(force);
      setExchangeRates(res);
    } catch {
      // handled silently
    } finally {
      setLoadingRates(false);
    }
  }, []);

  const loadBillingConfig = useCallback(async () => {
    setBillingLoading(true);
    try {
      const [res, banksRes] = await Promise.all([
        getGlobalBillingConfig(),
        getBillingBankAccounts().catch(() => ({ data: [], needsMigration: false })),
      ]);
      if (res.needsMigration || banksRes.needsMigration) {
        setBillingNeedsMigration(true);
      }
      if (res.data) {
        setBillingConfig(res.data);
      }
      if (Array.isArray(banksRes.data)) {
        setBankAccounts(banksRes.data);
      }
    } catch (err) {
      toast.error('Error al cargar parámetros globales de facturación', { description: err.message });
    } finally {
      setBillingLoading(false);
    }
  }, []);

  const handleOpenCreateBank = () => {
    setEditingBank(null);
    setBankForm({
      banco: '',
      tipo_cuenta: 'Ahorros',
      numero_cuenta: '',
      titular_cuenta: '',
      nit_titular: '',
      moneda: 'COP',
      orden: bankAccounts.length,
      activo: true,
    });
    setBankModalOpen(true);
  };

  const handleOpenEditBank = (acc) => {
    setEditingBank(acc);
    setBankForm({
      banco: acc.banco || '',
      tipo_cuenta: acc.tipo_cuenta || 'Ahorros',
      numero_cuenta: acc.numero_cuenta || '',
      titular_cuenta: acc.titular_cuenta || '',
      nit_titular: acc.nit_titular || '',
      moneda: acc.moneda || 'COP',
      orden: acc.orden ?? 0,
      activo: acc.activo !== false,
    });
    setBankModalOpen(true);
  };

  const handleSaveBank = async (e) => {
    e?.preventDefault?.();
    if (!isSuperAdmin) {
      toast.error('Permiso denegado', {
        description: 'Solo Superadministradores pueden administrar cuentas bancarias.',
      });
      return;
    }
    if (!bankForm.banco.trim() || !bankForm.numero_cuenta.trim() || !bankForm.titular_cuenta.trim()) {
      toast.error('Banco, número de cuenta y titular son obligatorios');
      return;
    }
    setSavingBank(true);
    try {
      if (editingBank) {
        await updateBillingBankAccount(editingBank.id, bankForm);
        toast.success('Cuenta bancaria actualizada');
      } else {
        await createBillingBankAccount(bankForm);
        toast.success('Cuenta bancaria creada');
      }
      setBankModalOpen(false);
      loadBillingConfig();
    } catch (err) {
      toast.error('Error al guardar cuenta bancaria', { description: err.message });
    } finally {
      setSavingBank(false);
    }
  };

  const handleToggleBank = async (acc) => {
    if (!isSuperAdmin) return;
    try {
      await updateBillingBankAccount(acc.id, { activo: !acc.activo });
      toast.success(`Cuenta ${!acc.activo ? 'activada' : 'desactivada'}`);
      loadBillingConfig();
    } catch (err) {
      toast.error('Error al cambiar estado de la cuenta', { description: err.message });
    }
  };

  const handleDeleteBank = async (acc) => {
    if (!isSuperAdmin) return;
    try {
      await deleteBillingBankAccount(acc.id);
      toast.success('Cuenta bancaria eliminada');
      loadBillingConfig();
    } catch (err) {
      toast.error('Error al eliminar cuenta bancaria', { description: err.message });
    }
  };

  useEffect(() => {
    if (activeTab === 'facturacion') {
      loadBillingConfig();
      loadExchangeRates();
    } else {
      loadData();
    }
  }, [activeTab, loadData, loadBillingConfig, loadExchangeRates]);

  const handleSaveBilling = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!isSuperAdmin) {
      toast.error('Permiso denegado', {
        description: `Tu cuenta tiene rol "${rolSoporte}". Solo Superadministradores de Soporte Central pueden modificar los parámetros globales de facturación.`,
      });
      return;
    }

    setBillingSaving(true);
    try {
      await updateGlobalBillingConfig({
        precioPorRuta: billingConfig.precio_por_ruta_defecto,
        diaFacturacion: billingConfig.dia_facturacion,
        diasAlertaPrevio: billingConfig.dias_alerta_previo,
        diasGraciaLectura: billingConfig.dias_gracia_lectura,
        diasBloqueoTotal: billingConfig.dias_bloqueo_total,
        banco: billingConfig.banco,
        tipoCuenta: billingConfig.tipo_cuenta,
        numeroCuenta: billingConfig.numero_cuenta,
        titularCuenta: billingConfig.titular_cuenta,
        nitTitular: billingConfig.nit_titular,
      });
      toast.success('Parámetros globales de facturación actualizados correctamente');
      loadBillingConfig();
    } catch (err) {
      toast.error('Error al guardar configuración global', { description: err.message });
    } finally {
      setBillingSaving(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingConcepto(null);
    setFormData({
      tipo: activeTab !== 'todos' ? activeTab : 'gasto',
      nombre: '',
      valor: '',
      orden: 0,
      esGlobal: !selectedOrgId,
    });
    getConceptos({ organizacionId: selectedOrgId, tipo: 'todos' })
      .then(setAllConceptos)
      .catch(() => setAllConceptos(conceptos));
    setModalOpen(true);
  };

  const handleOpenEdit = (concepto) => {
    setEditingConcepto(concepto);
    setFormData({
      tipo: concepto.tipo,
      nombre: concepto.nombre || concepto.valor || '',
      valor: concepto.valor || '',
      orden: concepto.orden || 0,
      esGlobal: !concepto.organizacion_id,
    });
    getConceptos({ organizacionId: selectedOrgId, tipo: 'todos' })
      .then(setAllConceptos)
      .catch(() => setAllConceptos(conceptos));
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nombre.trim()) {
      toast.error('El nombre del parámetro es obligatorio');
      return;
    }

    setSaving(true);
    try {
      const orgIdToAssign = formData.esGlobal ? null : selectedOrgId;

      if (editingConcepto) {
        await updateConcepto(editingConcepto.id, {
          nombre: formData.nombre.trim(),
          valor: formData.nombre.trim(),
          orden: parseInt(formData.orden, 10) || 0,
          organizacion_id: orgIdToAssign,
        });
        toast.success('Parámetro actualizado correctamente');
      } else {
        await createConcepto({
          tipo: formData.tipo,
          nombre: formData.nombre.trim(),
          valor: formData.nombre.trim(),
          orden: parseInt(formData.orden, 10) || 0,
          organizacionId: orgIdToAssign,
        });
        toast.success('Parámetro creado exitosamente');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error('Error al guardar parámetro', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (concepto) => {
    const nuevo = concepto.activo === false;
    try {
      await toggleConceptoActivo(concepto.id, nuevo);
      toast.success(`Parámetro ${nuevo ? 'activado' : 'desactivado'} con éxito`);
      loadData();
    } catch (err) {
      toast.error('Error al cambiar estado', { description: err.message });
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Centro de Parametrización
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Administración centralizada de conceptos de movimientos, plazos de crédito e intereses
          </p>
        </div>
        {activeTab !== 'facturacion' && (
          <Button onClick={handleOpenCreate} className="gap-2 w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            <span>Nuevo Parámetro</span>
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2 border-b border-slate-800 pb-3 overflow-x-auto no-scrollbar whitespace-nowrap">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 border ${
                isActive
                  ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)] shadow-sm'
                  : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800 hover:text-white border-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'facturacion' ? (
        <div className="space-y-6">
          {billingNeedsMigration && <BillingMigrationBanner />}

          <div className="bg-gradient-to-r from-blue-500/10 to-indigo-500/10 border border-blue-500/30 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-blue-400" />
                <h3 className="text-base font-bold text-white">
                  Parámetros Globales de Cobro & Facturación
                </h3>
                <Badge variant="outline" className="bg-blue-500/15 text-blue-300 border-blue-500/30 text-[10px]">
                  Vigencia Global
                </Badge>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                Esta tarifa base se aplica a todas las organizaciones creadas en la plataforma.
                Las organizaciones que tengan configurada una <span className="font-semibold text-white">tarifa especial personalizada</span> facturarán con su propio valor pactado.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={loadBillingConfig}
                loading={billingLoading}
                className="text-xs"
              >
                Recargar
              </Button>
              <Button
                type="button"
                onClick={handleSaveBilling}
                loading={billingSaving}
                className="gap-2 text-xs"
              >
                <Save className="h-4 w-4" />
                <span>Guardar Parámetros</span>
              </Button>
            </div>
          </div>

          <form onSubmit={handleSaveBilling} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-emerald-400" />
                  <div>
                    <CardTitle className="text-base font-bold text-white">
                      Tarifa Estándar y Ciclo de Cobro
                    </CardTitle>
                    <p className="text-xs text-slate-400">
                      Reglas temporales para generación y bloqueo de servicio
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1">
                    Precio Base por Ruta Activa / Mes (COP) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">$</span>
                    <Input
                      type="number"
                      min="0"
                      step="1000"
                      required
                      value={billingConfig.precio_por_ruta_defecto}
                      onChange={(e) =>
                        setBillingConfig({ ...billingConfig, precio_por_ruta_defecto: e.target.value })
                      }
                      className="pl-7 font-bold text-white"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Actualmente: <span className="font-bold text-blue-400">{formatCurrency(billingConfig.precio_por_ruta_defecto || 0)} COP</span> mensuales por cada vendedor activo.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Día de Corte Mensual *
                    </label>
                    <Input
                      type="number"
                      min="1"
                      max="28"
                      required
                      value={billingConfig.dia_facturacion}
                      onChange={(e) =>
                        setBillingConfig({ ...billingConfig, dia_facturacion: e.target.value })
                      }
                    />
                    <p className="text-[10px] text-slate-500 mt-0.5">Día del mes (1 al 28)</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Días de Alerta Previa
                    </label>
                    <Input
                      type="number"
                      min="0"
                      max="30"
                      required
                      value={billingConfig.dias_alerta_previo}
                      onChange={(e) =>
                        setBillingConfig({ ...billingConfig, dias_alerta_previo: e.target.value })
                      }
                    />
                    <p className="text-[10px] text-slate-500 mt-0.5">Días previos al corte (ej. 10)</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Días de Gracia (Solo Lectura)
                    </label>
                    <Input
                      type="number"
                      min="0"
                      max="60"
                      required
                      value={billingConfig.dias_gracia_lectura}
                      onChange={(e) =>
                        setBillingConfig({ ...billingConfig, dias_gracia_lectura: e.target.value })
                      }
                    />
                    <p className="text-[10px] text-slate-500 mt-0.5">Posteriores al vencimiento</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Días para Suspensión Total
                    </label>
                    <Input
                      type="number"
                      min="0"
                      max="90"
                      required
                      value={billingConfig.dias_bloqueo_total}
                      onChange={(e) =>
                        setBillingConfig({ ...billingConfig, dias_bloqueo_total: e.target.value })
                      }
                    />
                    <p className="text-[10px] text-slate-500 mt-0.5">Bloqueo de acceso completo</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3 border-b border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-blue-400" />
                    <div>
                      <CardTitle className="text-base font-bold text-white">
                        Cuentas Bancarias de Recaudo
                      </CardTitle>
                      <p className="text-xs text-slate-400">
                        Cuentas disponibles en Zendapp para que el cliente elija dónde transferir
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleOpenCreateBank}
                    disabled={!isSuperAdmin}
                    className="gap-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar Cuenta
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                {bankAccounts.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
                    No hay cuentas bancarias parametrizadas todavía. Haz clic en <strong className="text-white">Agregar Cuenta</strong> para crear una.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {bankAccounts.map((acc) => {
                      const currencyCode = (acc.moneda || 'COP').toUpperCase();
                      const convertedRoutePrice = convertFromCop(
                        billingConfig.precio_por_ruta_defecto || 40000,
                        currencyCode,
                        exchangeRates.rates
                      );
                      return (
                        <div
                          key={acc.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
                        >
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-white">{acc.banco}</span>
                              <Badge variant={acc.activo ? 'success' : 'secondary'}>
                                {acc.tipo_cuenta}
                              </Badge>
                              <Badge variant="outline" className="bg-blue-500/15 text-blue-300 border-blue-500/30 font-mono">
                                {currencyCode}
                              </Badge>
                              {!acc.activo && <Badge variant="secondary">Inactiva</Badge>}
                            </div>
                            <p className="text-sm font-mono font-semibold text-blue-400">
                              {acc.numero_cuenta}
                            </p>
                            <p className="text-xs text-slate-400">
                              {acc.titular_cuenta}
                              {acc.nit_titular ? ` · NIT/Doc: ${acc.nit_titular}` : ''}
                            </p>
                            {currencyCode !== 'COP' && convertedRoutePrice !== null && (
                              <p className="text-[11px] text-emerald-400 font-semibold pt-0.5">
                                Precio base/ruta ({formatCurrency(billingConfig.precio_por_ruta_defecto || 0)} COP) ≈{' '}
                                {formatCurrencyAmount(convertedRoutePrice, currencyCode)} {currencyCode}
                              </p>
                            )}
                          </div>

                          {isSuperAdmin && (
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleToggleBank(acc)}
                                className="text-xs"
                              >
                                {acc.activo ? 'Desactivar' : 'Activar'}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenEditBank(acc)}
                                title="Editar cuenta"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleDeleteBank(acc)}
                                className="text-red-400 hover:text-red-300 border-red-500/30 hover:bg-red-500/15"
                                title="Eliminar cuenta"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-800 flex justify-end">
                  <Button
                    type="submit"
                    loading={billingSaving}
                    className="w-full sm:w-auto font-semibold text-xs gap-2"
                  >
                    <Save className="h-4 w-4" />
                    <span>Guardar Tarifas y Ciclos</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <Input
                  placeholder="Buscar parámetro por nombre, categoría u organización..."
                  value={searchConceptos}
                  onChange={(e) => setSearchConceptos(e.target.value)}
                  className="pl-9"
                />
              </div>
              <span className="text-xs text-slate-400 whitespace-nowrap">
                {
                  conceptos.filter((c) => {
                    if (!searchConceptos.trim()) return true;
                    const q = searchConceptos.toLowerCase();
                    return (
                      (c.nombre || '').toLowerCase().includes(q) ||
                      (c.valor || '').toLowerCase().includes(q) ||
                      (c.tipo || '').toLowerCase().includes(q) ||
                      (c.organizacion?.nombre || 'global').toLowerCase().includes(q)
                    );
                  }).length
                }{' '}
                resultados
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              {loading ? (
                <div className="py-16 text-center text-sm text-slate-400">
                  Cargando catálogo de parámetros...
                </div>
              ) : (() => {
                const filteredConceptos = conceptos
                  .filter((c) => {
                    if (!searchConceptos.trim()) return true;
                    const q = searchConceptos.toLowerCase();
                    return (
                      (c.nombre || '').toLowerCase().includes(q) ||
                      (c.valor || '').toLowerCase().includes(q) ||
                      (c.tipo || '').toLowerCase().includes(q) ||
                      (c.organizacion?.nombre || 'global').toLowerCase().includes(q)
                    );
                  })
                  .sort((a, b) => {
                    const cmp = (a.nombre || a.valor || '').localeCompare(
                      b.nombre || b.valor || '',
                      'es',
                      { sensitivity: 'base' }
                    );
                    return sortOrder === 'asc' ? cmp : -cmp;
                  });

                if (filteredConceptos.length === 0) {
                  return (
                    <div className="py-16 text-center text-sm text-slate-400">
                      No hay parámetros que coincidan con la búsqueda.
                    </div>
                  );
                }

                return (
                  <table className="w-full text-left text-sm min-w-[700px]">
                    <thead className="bg-slate-950/60 border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      <tr>
                        <th className="px-6 py-3.5">
                          <button
                            type="button"
                            onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white uppercase tracking-wider cursor-pointer transition-colors"
                            title={`Ordenar ${sortOrder === 'asc' ? 'descendente (Z-A)' : 'ascendente (A-Z)'}`}
                          >
                            <span>Parámetro / Concepto</span>
                            {sortOrder === 'asc' ? (
                              <ArrowUp className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                            )}
                          </button>
                        </th>
                        <th className="px-6 py-3.5">Categoría</th>
                        <th className="px-6 py-3.5">Ámbito</th>
                        <th className="px-6 py-3.5">Estado</th>
                        <th className="px-6 py-3.5 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {filteredConceptos.map((c) => {
                        const isGlobal = !c.organizacion_id;
                        const isActivo = c.activo !== false;
                        return (
                          <tr key={c.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="px-6 py-4">
                              <div className="font-semibold text-white">
                                {c.nombre || c.valor}
                              </div>
                              <div className="text-xs text-slate-500">ID: {c.id}</div>
                            </td>

                            <td className="px-6 py-4">
                              <Badge variant="outline" className="text-xs capitalize font-medium">
                                {c.tipo}
                              </Badge>
                            </td>

                            <td className="px-6 py-4">
                              {isGlobal ? (
                                <span className="inline-flex items-center gap-1.5 text-xs text-slate-200 font-medium">
                                  <Globe className="h-3.5 w-3.5 text-blue-400" />
                                  <span>Global (Plataforma)</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs text-slate-200 font-medium">
                                  <Building2 className="h-3.5 w-3.5 text-amber-400" />
                                  <span>{c.organizacion?.nombre || 'Organización'}</span>
                                </span>
                              )}
                            </td>

                            <td className="px-6 py-4">
                              <Badge
                                variant={isActivo ? 'success' : 'secondary'}
                                className="text-xs font-semibold"
                              >
                                {isActivo ? 'Activo' : 'Desactivado'}
                              </Badge>
                            </td>

                            <td className="px-6 py-4 text-right space-x-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                onClick={() => handleOpenEdit(c)}
                              >
                                <Edit2 className="h-3.5 w-3.5 mr-1" />
                                <span>Editar</span>
                              </Button>

                              <Button
                                size="sm"
                                variant="ghost"
                                className={`h-8 text-xs ${
                                  isActivo
                                    ? 'text-amber-400 hover:text-amber-300 hover:bg-amber-500/15'
                                    : 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/15'
                                }`}
                                onClick={() => handleToggle(c)}
                              >
                                {isActivo ? 'Desactivar' : 'Activar'}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                );
              })()}
            </CardContent>
          </Card>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingConcepto ? 'Editar Parámetro' : 'Nuevo Parámetro en Catálogo'}
        description="Define conceptos de gastos, plazos comerciales o tasas de interés disponibles en Zenda."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Categoría del Parámetro *
            </label>
            <select
              value={formData.tipo}
              disabled={!!editingConcepto}
              onChange={(e) => setFormData({ ...formData, tipo: e.target.value })}
              className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)] disabled:opacity-50"
            >
              <option value="gasto">Gasto Operativo</option>
              <option value="ingreso">Ingreso de Caja</option>
              <option value="retiro">Retiro de Caja</option>
              <option value="plazo">Plazo / Frecuencia de Crédito</option>
              <option value="interes">Tasa de Interés</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Nombre Visible en la App *
            </label>
            <Input
              required
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              placeholder="Ej. Combustible, 24 días, 20% mensual"
            />
            {(() => {
              const q = formData.nombre.trim().toLowerCase();
              if (q.length < 2) return null;
              const source = allConceptos.length > 0 ? allConceptos : conceptos;
              const matches = source.filter((c) => {
                if (editingConcepto && c.id === editingConcepto.id) return false;
                const name = (c.nombre || c.valor || '').toLowerCase();
                return name.includes(q);
              });
              if (matches.length === 0) return null;
              const exactMatch = matches.some(
                (c) =>
                  (c.nombre || c.valor || '').trim().toLowerCase() === q &&
                  c.tipo === formData.tipo
              );
              return (
                <div
                  className={`mt-2 p-2.5 rounded-xl border text-xs space-y-1.5 ${
                    exactMatch
                      ? 'bg-red-500/10 border-red-500/30'
                      : 'bg-amber-500/10 border-amber-500/30'
                  }`}
                >
                  <div
                    className={`flex items-center gap-1.5 font-semibold ${
                      exactMatch ? 'text-red-300' : 'text-amber-300'
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {exactMatch
                        ? 'Ya existe un parámetro idéntico en esta categoría'
                        : `Coincidencias existentes (${matches.length})`}
                    </span>
                  </div>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {matches.slice(0, 6).map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 text-[11px] text-slate-200 bg-slate-950/50 px-2 py-1 rounded-lg border border-slate-800/80"
                      >
                        <span className="font-medium truncate">{m.nombre || m.valor}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge variant="outline" className="text-[10px] capitalize py-0">
                            {m.tipo}
                          </Badge>
                          <span className="text-[10px] text-slate-400">
                            {m.organizacion_id ? m.organizacion?.nombre || 'Org' : 'Global'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-white">Parámetro Global</p>
                <p className="text-[11px] text-slate-400">
                  Si está marcado, estará disponible para todas las organizaciones de la plataforma.
                </p>
              </div>
              <input
                type="checkbox"
                checked={formData.esGlobal}
                onChange={(e) => setFormData({ ...formData, esGlobal: e.target.checked })}
                className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-[var(--brand-primary)]"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              {editingConcepto ? 'Guardar Cambios' : 'Crear Parámetro'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={bankModalOpen}
        onClose={() => setBankModalOpen(false)}
        title={editingBank ? 'Editar Cuenta Bancaria' : 'Nueva Cuenta Bancaria'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveBank} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Entidad Bancaria / Billetera *
              </label>
              <Input
                required
                value={bankForm.banco}
                onChange={(e) => setBankForm({ ...bankForm, banco: e.target.value })}
                placeholder="Ej. Bancolombia, Nequi, Daviplata"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Tipo de Cuenta *
              </label>
              <select
                value={bankForm.tipo_cuenta}
                onChange={(e) => setBankForm({ ...bankForm, tipo_cuenta: e.target.value })}
                className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
              >
                <option value="Ahorros">Ahorros</option>
                <option value="Corriente">Corriente</option>
                <option value="Billetera Digital">Billetera Digital</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Número de Cuenta / Celular *
            </label>
            <Input
              required
              value={bankForm.numero_cuenta}
              onChange={(e) => setBankForm({ ...bankForm, numero_cuenta: e.target.value })}
              placeholder="Ej. 123-456789-00"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Divisa / Moneda de la Cuenta *
            </label>
            <select
              value={bankForm.moneda}
              onChange={(e) => setBankForm({ ...bankForm, moneda: e.target.value })}
              className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name} ({c.symbol})
                </option>
              ))}
            </select>

            {bankForm.moneda !== 'COP' && (
              <div className="mt-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs space-y-1">
                <div className="flex items-center justify-between text-emerald-300 font-semibold">
                  <span>Conversión en Tiempo Real</span>
                  <button
                    type="button"
                    onClick={() => loadExchangeRates(true)}
                    disabled={loadingRates}
                    className="text-[10px] text-emerald-400 hover:text-emerald-200 flex items-center gap-1"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingRates ? 'animate-spin' : ''}`} />
                    <span>Actualizar tasa</span>
                  </button>
                </div>
                <p className="text-slate-200">
                  Precio Base/Ruta ({formatCurrency(billingConfig.precio_por_ruta_defecto || 0)} COP) ={' '}
                  <strong className="text-emerald-300">
                    {formatCurrencyAmount(
                      convertFromCop(
                        billingConfig.precio_por_ruta_defecto || 40000,
                        bankForm.moneda,
                        exchangeRates.rates
                      ),
                      bankForm.moneda
                    )}{' '}
                    {bankForm.moneda}
                  </strong>
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Titular de la Cuenta *
              </label>
              <Input
                required
                value={bankForm.titular_cuenta}
                onChange={(e) => setBankForm({ ...bankForm, titular_cuenta: e.target.value })}
                placeholder="Nombre o Razón Social"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                NIT / Documento Titular
              </label>
              <Input
                value={bankForm.nit_titular}
                onChange={(e) => setBankForm({ ...bankForm, nit_titular: e.target.value })}
                placeholder="Ej. 901.XXX.XXX-X"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Orden de visualización
              </label>
              <Input
                type="number"
                value={bankForm.orden}
                onChange={(e) => setBankForm({ ...bankForm, orden: e.target.value })}
              />
            </div>

            <div className="flex items-center gap-2 pt-4">
              <input
                type="checkbox"
                checked={bankForm.activo}
                onChange={(e) => setBankForm({ ...bankForm, activo: e.target.checked })}
                className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-[var(--brand-primary)]"
              />
              <span className="text-xs font-semibold text-slate-200">Cuenta Activa</span>
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={() => setBankModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={savingBank}>
              {editingBank ? 'Guardar Cambios' : 'Crear Cuenta'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
