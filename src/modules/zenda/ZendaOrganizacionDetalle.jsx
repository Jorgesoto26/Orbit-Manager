import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Shield,
  Edit2,
  Clock,
  Receipt,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Switch';
import { OrganizacionFacturacionTab } from '@/modules/zenda/components/billing/OrganizacionFacturacionTab';
import {
  getOrganizacionById,
  updateOrganizacion,
  assignAdminToOrganizacion,
} from '@/modules/zenda/services/organizacionesService';
import { getAdministradores } from '@/modules/zenda/services/administradoresService';
import { getUsuarios } from '@/modules/zenda/services/usuariosService';
import { getAuditoriaLogs } from '@/modules/zenda/services/auditoriaService';
import { useSupport } from '@/modules/zenda/context/SupportContext';
import { useProjectAuth } from '@/context/ProjectAuthContext';
import { ESTADO_BADGES } from '@/modules/zenda/lib/constants';
import { formatDate, formatDateTime } from '@/lib/utils';
import { toast } from 'sonner';

export default function ZendaOrganizacionDetalle() {
  const { id } = useParams();
  const { setSelectedOrgId, selectedOrgId } = useSupport();
  const { supportProfile } = useProjectAuth();
  const isSuperAdmin = !supportProfile?.rol_soporte || supportProfile?.rol_soporte === 'superadmin';

  const [org, setOrg] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(urlTab || 'general');

  useEffect(() => {
    if (urlTab && urlTab !== activeTab) {
      setActiveTab(urlTab);
    }
  }, [urlTab, activeTab]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };
  const [availableAdmins, setAvailableAdmins] = useState([]);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedAdminId, setSelectedAdminId] = useState('');
  const [assigningAdmin, setAssigningAdmin] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editData, setEditData] = useState({});
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [orgData, usersData, logsData, adminsData] = await Promise.all([
        getOrganizacionById(id),
        getUsuarios({ organizacionId: id }),
        getAuditoriaLogs({ organizacionId: id, limit: 20 }),
        getAdministradores().catch(() => []),
      ]);
      setOrg(orgData);
      setUsuarios(usersData || []);
      setAuditLogs(logsData || []);
      setAvailableAdmins(adminsData || []);

      if (orgData) {
        setEditData({
          nombre: orgData.nombre || '',
          nit: orgData.nit || '',
          telefono: orgData.telefono || '',
          direccion: orgData.direccion || '',
          email_contacto: orgData.email_contacto || '',
          modo_apertura_caja: orgData.modo_apertura_caja || 'admin_masivo',
          admin_id: orgData.admin_id || '',
          tiene_precio_especial: Boolean(orgData.tiene_precio_especial),
          precio_por_ruta: orgData.precio_por_ruta || '',
        });
      }
    } catch (err) {
      toast.error('Error al cargar datos de la organización', { description: err.message });
    } finally {
      setLoading(false);
    }
  }, [id]);

  const handleConfirmAssignAdmin = async (e) => {
    e.preventDefault();
    if (!selectedAdminId) {
      toast.error('Debe seleccionar un administrador');
      return;
    }

    setAssigningAdmin(true);
    try {
      await assignAdminToOrganizacion({
        organizacionId: id,
        adminId: selectedAdminId,
      });
      toast.success('Administrador asignado correctamente');
      setAssignModalOpen(false);
      loadData();
    } catch (err) {
      toast.error('Error al asignar administrador', { description: err.message });
    } finally {
      setAssigningAdmin(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOrganizacion(id, editData);
      toast.success('Organización actualizada con éxito');
      setEditModalOpen(false);
      loadData();
    } catch (err) {
      toast.error('Error al actualizar organización', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-20 text-center text-sm text-slate-400">Cargando organización...</div>;
  }

  if (!org) {
    return (
      <div className="py-20 text-center">
        <h3 className="text-lg font-bold text-white">Organización no encontrada</h3>
        <Link to="/zenda/organizaciones" className="text-sm text-blue-400 mt-2 inline-block">
          Volver a lista de organizaciones
        </Link>
      </div>
    );
  }

  const estadoKey = org.estado || 'activa';
  const badgeConfig = ESTADO_BADGES[estadoKey] || ESTADO_BADGES.activa;
  const isSelected = selectedOrgId === org.id;

  const vendedores = usuarios.filter((u) => u.rol === 'vendedor');
  const admins = usuarios.filter((u) => u.rol === 'admin');

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/zenda/organizaciones"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-700 transition-colors shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-white truncate tracking-tight">
                {org.nombre}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeConfig.bg}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${badgeConfig.dot}`} />
                {badgeConfig.label}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
              ID: <span className="font-mono text-slate-300">{org.id.slice(0, 8)}...</span> · Creada el{' '}
              {formatDate(org.created_at)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 pl-11 sm:pl-0">
          <Button
            variant={isSelected ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedOrgId(isSelected ? null : org.id)}
            className="text-xs"
          >
            {isSelected ? 'Filtro Activo' : 'Supervisar Esta Org'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditModalOpen(true)}
            className="gap-1.5 text-xs"
          >
            <Edit2 className="h-3.5 w-3.5" />
            <span>Editar</span>
          </Button>
        </div>
      </div>

      <div className="flex border-b border-slate-800 gap-4 sm:gap-6 overflow-x-auto no-scrollbar whitespace-nowrap">
        <button
          type="button"
          onClick={() => handleTabChange('general')}
          className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors shrink-0 ${
            activeTab === 'general'
              ? 'border-[var(--brand-primary)] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Información General & Identidad
        </button>
        <button
          type="button"
          onClick={() => handleTabChange('equipo')}
          className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors shrink-0 ${
            activeTab === 'equipo'
              ? 'border-[var(--brand-primary)] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Administrador & Equipo ({usuarios.length})
        </button>
        <button
          type="button"
          onClick={() => handleTabChange('facturacion')}
          className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-1.5 shrink-0 ${
            activeTab === 'facturacion'
              ? 'border-[var(--brand-primary)] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Receipt className="h-4 w-4" />
          <span>Facturación & Pagos</span>
        </button>
        <button
          type="button"
          onClick={() => handleTabChange('auditoria')}
          className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors shrink-0 ${
            activeTab === 'auditoria'
              ? 'border-[var(--brand-primary)] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Historial de Auditoría ({auditLogs.length})
        </button>
      </div>

      {activeTab === 'general' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="md:col-span-2 space-y-4 p-6">
            <h3 className="text-base font-bold text-white border-b border-slate-800 pb-3">
              Datos Principales de la Organización
            </h3>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-xs text-slate-400 block font-medium">Razón Social / Nombre</span>
                <span className="font-semibold text-white">{org.nombre}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block font-medium">NIT / Identificación</span>
                <span className="font-semibold text-slate-200">{org.nit || 'No registrado'}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block font-medium">Teléfono de Contacto</span>
                <span className="font-semibold text-slate-200">{org.telefono || 'No registrado'}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block font-medium">Correo de Soporte / Contacto</span>
                <span className="font-semibold text-slate-200">{org.email_contacto || 'No registrado'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-xs text-slate-400 block font-medium">Dirección</span>
                <span className="font-semibold text-slate-200">{org.direccion || 'No registrada'}</span>
              </div>
            </div>

            <h4 className="text-sm font-bold text-white border-b border-slate-800 pb-2 pt-4">
              Configuraciones Operativas de Caja
            </h4>

            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-3">
              <Clock className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-white">
                  Modalidad de Apertura de Caja:{' '}
                  <span className="text-blue-400">
                    {org.modo_apertura_caja === 'vendedor_dia'
                      ? 'Auto-apertura por Vendedor al Cambiar Día'
                      : 'Apertura Masiva por Administrador'}
                  </span>
                </p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {org.modo_apertura_caja === 'vendedor_dia'
                    ? 'Los vendedores abren turno automáticamente si la fecha actual es posterior al último cierre.'
                    : 'El administrador debe abrir explícitamente los turnos diarios desde el panel móvil.'}
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
              <Shield className="h-4 w-4 text-blue-400" />
              <span>Administrador Principal</span>
            </h3>

            {org.admin ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300 font-bold flex items-center justify-center text-sm">
                    {org.admin.nombre?.[0] || 'A'}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">
                      {org.admin.nombre} {org.admin.apellido || ''}
                    </p>
                    <p className="text-xs text-slate-400">{org.admin.email}</p>
                  </div>
                </div>

                <div className="text-xs text-slate-300 space-y-1.5 pt-2 border-t border-slate-800">
                  <p>
                    <strong className="text-slate-400">Estado:</strong>{' '}
                    {org.admin.activo !== false ? (
                      <span className="text-emerald-400 font-semibold">Habilitado</span>
                    ) : (
                      <span className="text-red-400 font-semibold">Inhabilitado</span>
                    )}
                  </p>
                  <p>
                    <strong className="text-slate-400">Teléfono:</strong>{' '}
                    {org.admin.telefono || 'No registrado'}
                  </p>
                </div>

                {isSuperAdmin && (
                  <div className="pt-2 border-t border-slate-800 flex justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 gap-1.5"
                      onClick={() => {
                        setSelectedAdminId(org.admin?.id || '');
                        setAssignModalOpen(true);
                      }}
                    >
                      <Edit2 className="h-3 w-3 text-slate-400" />
                      <span>Reasignar Administrador</span>
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6 space-y-3">
                <p className="text-xs text-slate-400">
                  Esta organización no tiene un administrador principal asignado.
                </p>
                {isSuperAdmin && (
                  <Button
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={() => {
                      setSelectedAdminId('');
                      setAssignModalOpen(true);
                    }}
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>Asignar Administrador Existente</span>
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'equipo' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <CardTitle className="text-base font-bold text-white">
                Usuarios Asociados a la Organización
              </CardTitle>
              <p className="text-xs text-slate-400 mt-0.5">
                {admins.length} administradores y {vendedores.length} vendedores registrados
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {usuarios.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No hay usuarios vinculados a esta organización todavía.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {usuarios.map((u) => (
                  <div key={u.id} className="p-4 flex items-center justify-between hover:bg-slate-800/40">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-slate-800 text-slate-200 flex items-center justify-center font-bold text-xs uppercase border border-slate-700">
                        {u.nombre?.[0] || 'U'}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {u.nombre} {u.apellido || ''}
                        </p>
                        <p className="text-xs text-slate-400">
                          {u.email} · Rol:{' '}
                          <span className="font-semibold text-slate-200 capitalize">
                            {u.rol}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <Badge
                        variant={u.activo !== false ? 'success' : 'destructive'}
                        className="text-[10px]"
                      >
                        {u.activo !== false ? 'Habilitado' : 'Inhabilitado'}
                      </Badge>
                      <p className="text-slate-400 text-[11px] mt-1">
                        Máx Caja: ${u.dinero_max_caja || 0}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'facturacion' && (
        <OrganizacionFacturacionTab org={org} usuarios={usuarios} />
      )}

      {activeTab === 'auditoria' && (
        <Card>
          <CardHeader className="pb-3 border-b border-slate-800">
            <CardTitle className="text-base font-bold text-white">
              Registro Histórico de Acciones Administrativas
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No hay registros de auditoría para esta organización.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {auditLogs.map((log) => (
                  <div key={log.id} className="p-4 flex items-start justify-between text-xs">
                    <div>
                      <p className="font-semibold text-white text-sm capitalize">
                        {log.modulo} — {log.accion}
                      </p>
                      <p className="text-slate-400 mt-1">{log.motivo || 'Sin observaciones'}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Operador: {log.usuario?.nombre || 'Soporte Central'}
                      </p>
                    </div>
                    <span className="text-slate-400 text-[11px] font-mono">
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Editar Organización"
        description="Modifica los datos generales y parámetros de la organización."
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Nombre de la Organización *
            </label>
            <Input
              required
              value={editData.nombre || ''}
              onChange={(e) => setEditData({ ...editData, nombre: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                NIT / Identificación
              </label>
              <Input
                value={editData.nit || ''}
                onChange={(e) => setEditData({ ...editData, nit: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Teléfono de Contacto
              </label>
              <Input
                value={editData.telefono || ''}
                onChange={(e) => setEditData({ ...editData, telefono: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Dirección Principal
            </label>
            <Input
              value={editData.direccion || ''}
              onChange={(e) => setEditData({ ...editData, direccion: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Correo Electrónico de Contacto
            </label>
            <Input
              type="email"
              value={editData.email_contacto || ''}
              onChange={(e) => setEditData({ ...editData, email_contacto: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Modalidad de Apertura de Caja
            </label>
            <select
              value={editData.modo_apertura_caja || 'admin_masivo'}
              onChange={(e) =>
                setEditData({ ...editData, modo_apertura_caja: e.target.value })
              }
              className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            >
              <option value="admin_masivo">Apertura Masiva por Administrador</option>
              <option value="vendedor_dia">Auto-apertura por Vendedor al Cambiar Día</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Administrador Principal
            </label>
            <select
              value={editData.admin_id || ''}
              onChange={(e) => setEditData({ ...editData, admin_id: e.target.value || null })}
              className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            >
              <option value="">-- Sin administrador asignado --</option>
              {availableAdmins.map((adm) => {
                const isCurrent = adm.id === org?.admin_id;
                const isFree = !adm.organizacion_id;
                return (
                  <option key={adm.id} value={adm.id}>
                    {adm.nombre} {adm.apellido || ''} {isCurrent ? '(Actual)' : isFree ? '(Sin organización / Disponible)' : `(Asignado a: ${adm.organizacion?.nombre || 'otra org'})`}
                  </option>
                );
              })}
            </select>
            <p className="text-[11px] text-slate-400 mt-1">
              Permite asociar a un administrador existente en la plataforma.
            </p>
          </div>

          <div className="p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">
                  Tarifa de Facturación por Ruta
                </span>
                <span className="text-[11px] text-slate-400">
                  ¿Habilitar tarifa especial diferenciada para esta organización?
                </span>
              </div>
              <Switch
                checked={Boolean(editData.tiene_precio_especial)}
                onChange={(checked) =>
                  setEditData({
                    ...editData,
                    tiene_precio_especial: checked,
                    precio_por_ruta: checked ? (editData.precio_por_ruta || '35000') : '',
                  })
                }
              />
            </div>

            {editData.tiene_precio_especial ? (
              <div className="pt-2 border-t border-slate-800 space-y-1">
                <label className="block text-xs font-semibold text-amber-300">
                  ⭐ Tarifa Especial por Ruta (COP / mes) *
                </label>
                <Input
                  type="number"
                  min="0"
                  step="1000"
                  value={editData.precio_por_ruta || ''}
                  onChange={(e) => setEditData({ ...editData, precio_por_ruta: e.target.value })}
                  placeholder="Ej: 35000"
                  required
                />
                <p className="text-[11px] text-amber-300/80">
                  Las facturas y cortes mensuales de esta organización se calcularán con esta tarifa personalizada.
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 italic">
                Aplica la tarifa estándar global del sistema (parametrizada actualmente en $40.000 COP / ruta mensual).
              </p>
            )}
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={() => setEditModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              Guardar Cambios
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={assignModalOpen}
        onClose={() => {
          setAssignModalOpen(false);
          setSelectedAdminId('');
        }}
        title="Asignar Administrador Principal"
        description={`Selecciona un administrador existente para vincularlo a la organización "${org?.nombre}".`}
      >
        <form onSubmit={handleConfirmAssignAdmin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Seleccionar Administrador *
            </label>
            <select
              required
              value={selectedAdminId}
              onChange={(e) => setSelectedAdminId(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            >
              <option value="">-- Selecciona un administrador existente --</option>
              {availableAdmins.map((adm) => {
                const isCurrent = adm.id === org?.admin_id;
                const isFree = !adm.organizacion_id;
                return (
                  <option key={adm.id} value={adm.id}>
                    {adm.nombre} {adm.apellido || ''} {isCurrent ? '(Actual)' : isFree ? '(Sin organización / Disponible)' : `(Asignado a: ${adm.organizacion?.nombre || 'otra org'})`}
                  </option>
                );
              })}
            </select>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Los administradores sin organización serán vinculados de inmediato a esta empresa.
            </p>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAssignModalOpen(false);
                setSelectedAdminId('');
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={assigningAdmin}>
              Confirmar Asignación
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
