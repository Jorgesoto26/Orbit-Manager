import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Building2,
  Edit2,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Switch } from '@/components/ui/Switch';
import {
  getAdministradores,
  createAdministrador,
  updateAdministrador,
  toggleAdministradorEstado,
} from '@/modules/zenda/services/administradoresService';
import {
  getOrganizaciones,
  assignAdminToOrganizacion,
} from '@/modules/zenda/services/organizacionesService';
import { useSupport } from '@/modules/zenda/context/SupportContext';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

export default function ZendaAdministradores() {
  const { selectedOrgId } = useSupport();
  const [administradores, setAdministradores] = useState([]);
  const [organizaciones, setOrganizaciones] = useState([]);
  const [filteredAdmins, setFilteredAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    email: '',
    password: '',
    organizacionId: selectedOrgId || '',
    dineroMaxCaja: '1000000',
    dineroMaxVenta: '500000',
    dineroMaxGasto: '200000',
    maxCuotas: '60',
    permiteBorrarVenta: true,
    permiteModificarPagos: true,
  });
  const [creating, setCreating] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [saving, setSaving] = useState(false);

  const [assignOrgModalOpen, setAssignOrgModalOpen] = useState(false);
  const [selectedAdminForOrg, setSelectedAdminForOrg] = useState(null);
  const [selectedTargetOrgId, setSelectedTargetOrgId] = useState('');
  const [assigningOrg, setAssigningOrg] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [adminsData, orgsData] = await Promise.all([
        getAdministradores(selectedOrgId),
        getOrganizaciones(),
      ]);
      setAdministradores(adminsData);
      setOrganizaciones(orgsData);
    } catch (err) {
      toast.error('Error cargando administradores', { description: err.message });
    } finally {
      setLoading(false);
    }
  }, [selectedOrgId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    let list = [...administradores];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (a) =>
          a.nombre?.toLowerCase().includes(q) ||
          a.apellido?.toLowerCase().includes(q) ||
          a.email?.toLowerCase().includes(q) ||
          a.organizacion?.nombre?.toLowerCase().includes(q)
      );
    }
    setFilteredAdmins(list);
  }, [administradores, search]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email.trim() || !formData.password.trim() || !formData.nombre.trim()) {
      toast.error('Nombre, correo y contraseña son obligatorios');
      return;
    }
    if (!formData.organizacionId) {
      toast.error('Debe seleccionar una organización para el administrador');
      return;
    }
    if (formData.password.length < 5) {
      toast.error('La contraseña debe tener al menos 5 caracteres');
      return;
    }

    setCreating(true);
    try {
      await createAdministrador(formData);
      toast.success('Administrador creado con éxito');
      setCreateModalOpen(false);
      setFormData({
        nombre: '',
        apellido: '',
        email: '',
        password: '',
        organizacionId: selectedOrgId || '',
        dineroMaxCaja: '1000000',
        dineroMaxVenta: '500000',
        dineroMaxGasto: '200000',
        maxCuotas: '60',
        permiteBorrarVenta: true,
        permiteModificarPagos: true,
      });
      loadData();
    } catch (err) {
      toast.error('Error al crear administrador', { description: err.message });
    } finally {
      setCreating(false);
    }
  };

  const handleEditClick = (admin) => {
    setEditingAdmin(admin);
    setEditFormData({
      nombre: admin.nombre || '',
      apellido: admin.apellido || '',
      organizacion_id: admin.organizacion_id || '',
      dinero_max_caja: admin.dinero_max_caja || 0,
      dinero_max_venta: admin.dinero_max_venta || 0,
      dinero_max_gasto: admin.dinero_max_gasto || 0,
      max_cuotas: admin.max_cuotas || 60,
      permite_borrar_venta: !!admin.permite_borrar_venta,
      permite_modificar_pagos: !!admin.permite_modificar_pagos,
    });
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingAdmin) return;

    setSaving(true);
    try {
      await updateAdministrador(editingAdmin.id, editFormData);
      toast.success('Permisos actualizados con éxito');
      setEditModalOpen(false);
      loadData();
    } catch (err) {
      toast.error('Error al actualizar permisos', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleOpenAssignOrg = (admin) => {
    setSelectedAdminForOrg(admin);
    setSelectedTargetOrgId(selectedOrgId || '');
    setAssignOrgModalOpen(true);
  };

  const handleConfirmAssignOrg = async (e) => {
    e.preventDefault();
    if (!selectedAdminForOrg || !selectedTargetOrgId) {
      toast.error('Debe seleccionar una organización');
      return;
    }

    setAssigningOrg(true);
    try {
      await assignAdminToOrganizacion({
        organizacionId: selectedTargetOrgId,
        adminId: selectedAdminForOrg.id,
      });
      toast.success(`Administrador ${selectedAdminForOrg.nombre} vinculado con éxito`);
      setAssignOrgModalOpen(false);
      setSelectedAdminForOrg(null);
      setSelectedTargetOrgId('');
      loadData();
    } catch (err) {
      toast.error('Error al vincular administrador', { description: err.message });
    } finally {
      setAssigningOrg(false);
    }
  };

  const handleToggleEstado = async (admin) => {
    const nuevoEstado = admin.activo === false;
    try {
      await toggleAdministradorEstado(admin.id, nuevoEstado);
      toast.success(
        `Administrador ${nuevoEstado ? 'habilitado' : 'inhabilitado'} correctamente`
      );
      loadData();
    } catch (err) {
      toast.error('Error al actualizar estado', { description: err.message });
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Administradores de Organización
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Gestión de credenciales, límites financieros y permisos para los líderes de franquicia
          </p>
        </div>
        <Button
          onClick={() => {
            setFormData((prev) => ({
              ...prev,
              organizacionId: selectedOrgId || (organizaciones.length === 1 ? organizaciones[0].id : prev.organizacionId || ''),
            }));
            setCreateModalOpen(true);
          }}
          className="gap-2 w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo Administrador</span>
        </Button>
      </div>

      <Card>
        <CardContent className="p-4 flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <Input
              placeholder="Buscar administrador por nombre, apellido, correo u organización..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Cargando administradores...
            </div>
          ) : filteredAdmins.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-400">
              No se encontraron administradores registrados.
            </div>
          ) : (
            <table className="w-full text-left text-sm min-w-[750px]">
              <thead className="bg-slate-950/60 border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Administrador</th>
                  <th className="px-6 py-3.5">Organización</th>
                  <th className="px-6 py-3.5">Límites Financieros</th>
                  <th className="px-6 py-3.5">Permisos Especiales</th>
                  <th className="px-6 py-3.5">Estado</th>
                  <th className="px-6 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredAdmins.map((admin) => (
                  <tr key={admin.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                          {admin.nombre?.[0] || 'A'}
                        </div>
                        <div>
                          <p className="font-semibold text-white">
                            {admin.nombre} {admin.apellido || ''}
                          </p>
                          <p className="text-xs text-slate-400">{admin.email}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      {admin.organizacion?.nombre ? (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                          <Building2 className="h-3.5 w-3.5 text-slate-400" />
                          <span>{admin.organizacion.nombre}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded border border-amber-500/30 font-medium">
                            Sin organización
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-[11px] h-6 px-2 text-blue-400 border-blue-500/30 hover:bg-blue-500/15 font-medium"
                            onClick={() => handleOpenAssignOrg(admin)}
                          >
                            Vincular
                          </Button>
                        </div>
                      )}
                    </td>

                    <td className="px-6 py-4 text-xs space-y-0.5 text-slate-300">
                      <div>
                        <span className="text-slate-400">Máx Caja:</span>{' '}
                        <strong className="text-white">{formatCurrency(admin.dinero_max_caja)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400">Máx Venta:</span>{' '}
                        <strong className="text-white">{formatCurrency(admin.dinero_max_venta)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400">Máx Cuotas:</span>{' '}
                        <strong className="text-white">{admin.max_cuotas || 30}</strong>
                      </div>
                    </td>

                    <td className="px-6 py-4 text-xs space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            admin.permite_borrar_venta ? 'bg-emerald-500' : 'bg-slate-600'
                          }`}
                        />
                        <span className="text-slate-300">Anular ventas</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            admin.permite_modificar_pagos ? 'bg-emerald-500' : 'bg-slate-600'
                          }`}
                        />
                        <span className="text-slate-300">Modificar pagos</span>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <Badge
                        variant={admin.activo !== false ? 'success' : 'destructive'}
                        className="text-xs"
                      >
                        {admin.activo !== false ? 'Habilitado' : 'Inhabilitado'}
                      </Badge>
                    </td>

                    <td className="px-6 py-4 text-right space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => handleEditClick(admin)}
                      >
                        <Edit2 className="h-3.5 w-3.5 mr-1" />
                        <span>Permisos</span>
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        className={`h-8 text-xs ${
                          admin.activo !== false
                            ? 'text-red-400 hover:text-red-300 hover:bg-red-500/15'
                            : 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/15'
                        }`}
                        onClick={() => handleToggleEstado(admin)}
                      >
                        {admin.activo !== false ? 'Inhabilitar' : 'Habilitar'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Crear Nuevo Administrador"
        description="Registra un usuario administrador para gestionar una organización en Zenda."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Nombre *</label>
              <Input
                required
                value={formData.nombre}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                placeholder="Ej. Carlos"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Apellido</label>
              <Input
                value={formData.apellido}
                onChange={(e) => setFormData({ ...formData, apellido: e.target.value })}
                placeholder="Ej. Gómez"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Correo Electrónico *
              </label>
              <Input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="admin@empresa.com"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Contraseña Inicial *
              </label>
              <Input
                type="password"
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Mínimo 5 caracteres"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Organización Asignada <span className="text-red-400">*</span>
            </label>
            <select
              required
              value={formData.organizacionId}
              onChange={(e) => setFormData({ ...formData, organizacionId: e.target.value })}
              className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            >
              <option value="">Selecciona una organización</option>
              {organizaciones.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nombre} ({o.nit || 'Sin NIT'})
                </option>
              ))}
            </select>
          </div>

          <div className="border-t border-slate-800 pt-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">
              Límites y Permisos Sugeridos
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Dinero Máx Caja</label>
                <Input
                  type="number"
                  value={formData.dineroMaxCaja}
                  onChange={(e) => setFormData({ ...formData, dineroMaxCaja: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Dinero Máx Venta</label>
                <Input
                  type="number"
                  value={formData.dineroMaxVenta}
                  onChange={(e) => setFormData({ ...formData, dineroMaxVenta: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={() => setCreateModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={creating}>
              Crear Administrador
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Editar Permisos y Límites"
        description={`Configuración de operación para ${editingAdmin?.nombre} ${editingAdmin?.apellido || ''}`}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Nombre</label>
              <Input
                value={editFormData.nombre || ''}
                onChange={(e) => setEditFormData({ ...editFormData, nombre: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Apellido</label>
              <Input
                value={editFormData.apellido || ''}
                onChange={(e) => setEditFormData({ ...editFormData, apellido: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Máx Caja</label>
              <Input
                type="number"
                value={editFormData.dinero_max_caja || 0}
                onChange={(e) =>
                  setEditFormData({ ...editFormData, dinero_max_caja: parseFloat(e.target.value) || 0 })
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Máx Venta</label>
              <Input
                type="number"
                value={editFormData.dinero_max_venta || 0}
                onChange={(e) =>
                  setEditFormData({ ...editFormData, dinero_max_venta: parseFloat(e.target.value) || 0 })
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Máx Gasto</label>
              <Input
                type="number"
                value={editFormData.dinero_max_gasto || 0}
                onChange={(e) =>
                  setEditFormData({ ...editFormData, dinero_max_gasto: parseFloat(e.target.value) || 0 })
                }
              />
            </div>
          </div>

          <div className="border-t border-slate-800 pt-3 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-white">Permitir Anular Ventas</p>
                <p className="text-[11px] text-slate-400">
                  Habilita la reversión de créditos que no tengan abonos registrados.
                </p>
              </div>
              <Switch
                checked={!!editFormData.permite_borrar_venta}
                onChange={(val) =>
                  setEditFormData({ ...editFormData, permite_borrar_venta: val })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-white">Permitir Modificar Pagos</p>
                <p className="text-[11px] text-slate-400">
                  Permite editar abonos y convertir pagos a no-pagos en cajas abiertas.
                </p>
              </div>
              <Switch
                checked={!!editFormData.permite_modificar_pagos}
                onChange={(val) =>
                  setEditFormData({ ...editFormData, permite_modificar_pagos: val })
                }
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={() => setEditModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              Guardar Permisos
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={assignOrgModalOpen}
        onClose={() => {
          setAssignOrgModalOpen(false);
          setSelectedAdminForOrg(null);
          setSelectedTargetOrgId('');
        }}
        title="Vincular Administrador a Organización"
        description={`Asigna una empresa u organización para ${selectedAdminForOrg?.nombre} ${selectedAdminForOrg?.apellido || ''}.`}
      >
        <form onSubmit={handleConfirmAssignOrg} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Seleccionar Organización Destino *
            </label>
            <select
              required
              value={selectedTargetOrgId}
              onChange={(e) => setSelectedTargetOrgId(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            >
              <option value="">-- Selecciona una organización --</option>
              {organizaciones.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.nombre} {org.estado === 'suspendida' ? '(Suspendida)' : ''}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-400 mt-2">
              El administrador será asociado como Administrador Principal de esta organización en la plataforma.
            </p>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAssignOrgModalOpen(false);
                setSelectedAdminForOrg(null);
                setSelectedTargetOrgId('');
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={assigningOrg}>
              Vincular Organización
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
