import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Search,
  Building2,
  Shield,
  User,
  Edit2,
  Key,
  Copy,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  Info,
  Mail,
  Phone,
  Crown,
  FolderTree,
  List,
  ChevronRight,
  ChevronDown,
  Briefcase,
  AlertTriangle,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Switch } from '@/components/ui/Switch';
import {
  getUsuarios,
  toggleUsuarioActivo,
  updateUsuario,
  updateUsuarioPassword,
} from '@/modules/zenda/services/usuariosService';
import { getOrganizaciones } from '@/modules/zenda/services/organizacionesService';
import { useSupport } from '@/modules/zenda/context/SupportContext';
import { useProjectAuth } from '@/context/ProjectAuthContext';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

const ROL_CONFIG = {
  admin: {
    label: 'Administrador',
    badge: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    avatar: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    icon: Crown,
  },
  supervisor: {
    label: 'Supervisor',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    avatar: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    icon: Shield,
  },
  vendedor: {
    label: 'Vendedor / Ruta',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    avatar: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    icon: User,
  },
  cobrador: {
    label: 'Cobrador',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    avatar: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    icon: Briefcase,
  },
  cliente: {
    label: 'Cliente',
    badge: 'bg-slate-800 text-slate-300 border-slate-700',
    avatar: 'bg-slate-800 text-slate-300 border-slate-700',
    icon: User,
  },
};

export default function ZendaUsuarios() {
  const { selectedOrgId } = useSupport();
  const { supportProfile } = useProjectAuth();
  const isSuperAdmin = !supportProfile?.rol_soporte || supportProfile?.rol_soporte === 'superadmin';

  const [usuarios, setUsuarios] = useState([]);
  const [organizacionesList, setOrganizacionesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [rolFilter, setRolFilter] = useState('todos');
  const [estadoFilter, setEstadoFilter] = useState('todos');
  const [orgFilter, setOrgFilter] = useState('todos');
  const [viewMode, setViewMode] = useState('jerarquia');
  const [collapsedOrgs, setCollapsedOrgs] = useState({});

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    nombre: '',
    apellido: '',
    rol: 'vendedor',
    superior_id: '',
    modo_apertura_caja: 'admin_masivo',
    dinero_max_caja: 0,
    dinero_max_venta: 0,
    dinero_max_gasto: 0,
    max_cuotas: 30,
    permite_borrar_venta: false,
    permite_modificar_pagos: false,
    motivo: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordUser, setPasswordUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    getOrganizaciones()
      .then((data) => setOrganizacionesList(data || []))
      .catch((err) => console.warn('Aviso cargando organizaciones para filtros:', err));
  }, []);

  const effectiveOrgId = selectedOrgId || (orgFilter !== 'todos' ? orgFilter : null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getUsuarios({
        organizacionId: effectiveOrgId,
        rol: rolFilter,
        estado: estadoFilter,
        search,
      });
      setUsuarios(data || []);
    } catch (err) {
      toast.error('Error cargando usuarios', { description: err.message });
    } finally {
      setLoading(false);
    }
  }, [effectiveOrgId, rolFilter, estadoFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleToggleActivo = async (user) => {
    const nuevo = user.activo === false;
    try {
      await toggleUsuarioActivo(user.id, nuevo);
      toast.success(`Usuario ${nuevo ? 'habilitado' : 'inhabilitado'} con éxito`);
      loadData();
    } catch (err) {
      toast.error('Error al actualizar estado', { description: err.message });
    }
  };

  const toggleCollapse = (orgId) => {
    setCollapsedOrgs((prev) => ({
      ...prev,
      [orgId]: !prev[orgId],
    }));
  };

  const handleOpenEdit = (user) => {
    setEditingUser(user);
    setEditForm({
      nombre: user.nombre || '',
      apellido: user.apellido || '',
      rol: user.rol || 'vendedor',
      superior_id: user.superior_id || '',
      modo_apertura_caja: user.modo_apertura_caja || 'admin_masivo',
      dinero_max_caja: user.dinero_max_caja || 0,
      dinero_max_venta: user.dinero_max_venta || 0,
      dinero_max_gasto: user.dinero_max_gasto || 0,
      max_cuotas: user.max_cuotas || 30,
      permite_borrar_venta: !!user.permite_borrar_venta,
      permite_modificar_pagos: !!user.permite_modificar_pagos,
      motivo: '',
    });
    setEditModalOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editForm.nombre.trim()) {
      toast.error('El nombre es obligatorio');
      return;
    }

    setSavingEdit(true);
    try {
      await updateUsuario(editingUser.id, {
        nombre: editForm.nombre.trim(),
        apellido: editForm.apellido.trim(),
        rol: editForm.rol,
        superior_id: editForm.superior_id || null,
        modo_apertura_caja: editForm.modo_apertura_caja,
        dinero_max_caja: Number(editForm.dinero_max_caja) || 0,
        dinero_max_venta: Number(editForm.dinero_max_venta) || 0,
        dinero_max_gasto: Number(editForm.dinero_max_gasto) || 0,
        max_cuotas: Number(editForm.max_cuotas) || 30,
        permite_borrar_venta: Boolean(editForm.permite_borrar_venta),
        permite_modificar_pagos: Boolean(editForm.permite_modificar_pagos),
        motivo: editForm.motivo.trim() || 'Modificación de perfil y permisos desde Zenda Manager',
      });
      toast.success('Usuario actualizado con éxito');
      setEditModalOpen(false);
      loadData();
    } catch (err) {
      toast.error('Error al actualizar usuario', { description: err.message });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleOpenPasswordModal = (user) => {
    setPasswordUser(user);
    setNewPassword('');
    setShowPassword(false);
    setCopiedPassword(false);
    setPasswordModalOpen(true);
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let res = 'Zenda*';
    for (let i = 0; i < 4; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(res);
    setShowPassword(true);
  };

  const handleCopyPassword = () => {
    if (!newPassword) return;
    navigator.clipboard.writeText(newPassword);
    setCopiedPassword(true);
    toast.success('Contraseña copiada al portapapeles');
    setTimeout(() => setCopiedPassword(false), 2000);
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!passwordUser) return;
    if (!newPassword || newPassword.length < 5) {
      toast.error('La contraseña debe tener al menos 5 caracteres');
      return;
    }

    setSavingPassword(true);
    try {
      await updateUsuarioPassword({
        userId: passwordUser.id,
        newPassword,
        motivo: `Restablecimiento de contraseña para ${passwordUser.nombre} ${passwordUser.apellido || ''}`.trim(),
      });
      toast.success('Contraseña actualizada con éxito');
      setPasswordModalOpen(false);
    } catch (err) {
      toast.error('Error al cambiar contraseña', { description: err.message });
    } finally {
      setSavingPassword(false);
    }
  };

  const posiblesSuperiores = usuarios.filter(
    (u) =>
      u.id !== editingUser?.id &&
      (u.rol === 'admin' || u.rol === 'supervisor') &&
      (!editingUser?.organizacion_id || u.organizacion_id === editingUser?.organizacion_id)
  );

  const stats = useMemo(() => {
    let admins = 0;
    let vendedores = 0;
    let activos = 0;
    let inactivos = 0;

    usuarios.forEach((u) => {
      if (u.rol === 'admin') admins++;
      if (u.rol === 'vendedor') vendedores++;
      if (u.activo !== false) activos++;
      else inactivos++;
    });

    return { total: usuarios.length, admins, vendedores, activos, inactivos };
  }, [usuarios]);

  const hierarchicalData = useMemo(() => {
    const orgMap = new Map();

    organizacionesList.forEach((org) => {
      orgMap.set(org.id, {
        org,
        admins: [],
        collaborators: [],
        totalUsers: 0,
        activeRoutes: 0,
      });
    });

    const sinOrgUsers = [];

    usuarios.forEach((u) => {
      const orgId = u.organizacion_id;
      if (!orgId) {
        sinOrgUsers.push(u);
        return;
      }

      if (!orgMap.has(orgId)) {
        orgMap.set(orgId, {
          org: u.organizacion || {
            id: orgId,
            nombre: u.organizacion_nombre || 'Organización',
            estado: u.organizacion_estado || 'activa',
          },
          admins: [],
          collaborators: [],
          totalUsers: 0,
          activeRoutes: 0,
        });
      }

      const bucket = orgMap.get(orgId);
      bucket.totalUsers++;
      if (u.rol === 'vendedor' && u.activo !== false) {
        bucket.activeRoutes++;
      }

      if (u.rol === 'admin') {
        bucket.admins.push(u);
      } else {
        bucket.collaborators.push(u);
      }
    });

    let groups = Array.from(orgMap.values()).filter(
      (b) => b.totalUsers > 0 || (orgFilter !== 'todos' && b.org.id === orgFilter)
    );

    groups.sort((a, b) => (a.org.nombre || '').localeCompare(b.org.nombre || ''));

    return { groups, sinOrgUsers };
  }, [usuarios, organizacionesList, orgFilter]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Directorio de Usuarios</h1>
          <p className="text-sm text-slate-400 mt-1">
            Gestión centralizada de administradores, supervisores y vendedores organizada por estructura jerárquica
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('jerarquia')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'jerarquia'
                ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FolderTree className="h-3.5 w-3.5" />
            <span>Vista Jerárquica</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('plana')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'plana'
                ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>Lista Plana</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-3.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Total Usuarios
          </span>
          <span className="text-xl font-black text-white mt-0.5 block">{stats.total}</span>
        </Card>
        <Card className="p-3.5">
          <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider block">
            Administradores
          </span>
          <span className="text-xl font-black text-blue-300 mt-0.5 block">{stats.admins}</span>
        </Card>
        <Card className="p-3.5">
          <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
            Rutas / Vendedores
          </span>
          <span className="text-xl font-black text-emerald-300 mt-0.5 block">{stats.vendedores}</span>
        </Card>
        <Card className="p-3.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Activos en Sistema
          </span>
          <span className="text-xl font-black text-white mt-0.5 block">
            {stats.activos}{' '}
            <span className="text-xs font-normal text-slate-400">({stats.inactivos} inactivos)</span>
          </span>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <Input
              placeholder="Buscar por nombre, correo electrónico, teléfono u organización..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            {!selectedOrgId && (
              <select
                value={orgFilter}
                onChange={(e) => setOrgFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)] max-w-[200px]"
              >
                <option value="todos">Todas las organizaciones</option>
                {organizacionesList.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.nombre}
                  </option>
                ))}
              </select>
            )}

            <select
              value={rolFilter}
              onChange={(e) => setRolFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            >
              <option value="todos">Todos los roles</option>
              <option value="admin">Administradores</option>
              <option value="vendedor">Vendedores</option>
              <option value="supervisor">Supervisores</option>
              <option value="cobrador">Cobradores</option>
              <option value="cliente">Clientes</option>
            </select>

            <select
              value={estadoFilter}
              onChange={(e) => setEstadoFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            >
              <option value="todos">Todos los estados</option>
              <option value="activos">Solo activos</option>
              <option value="inactivos">Solo inhabilitados</option>
            </select>

            <Button
              size="sm"
              variant="outline"
              onClick={loadData}
              loading={loading}
              className="h-9 text-xs px-2.5 gap-1"
              title="Recargar usuarios"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {viewMode === 'jerarquia' && (
        <div className="space-y-5">
          {loading && usuarios.length === 0 ? (
            <Card className="p-16 text-center text-slate-400">
              <RefreshCw className="h-7 w-7 animate-spin mx-auto mb-2 text-blue-400" />
              <span className="text-xs">Cargando estructura jerárquica de usuarios...</span>
            </Card>
          ) : hierarchicalData.groups.length === 0 && hierarchicalData.sinOrgUsers.length === 0 ? (
            <Card className="p-16 text-center text-slate-400">
              <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-semibold text-white text-sm">No se encontraron usuarios</p>
              <p className="text-xs text-slate-400 mt-1">
                Prueba ajustando los filtros de búsqueda o el rol seleccionado.
              </p>
            </Card>
          ) : (
            <>
              {hierarchicalData.groups.map(
                ({ org, admins, collaborators, totalUsers, activeRoutes }) => {
                  const isCollapsed = Boolean(collapsedOrgs[org.id]);
                  return (
                    <Card key={org.id} className="overflow-hidden">
                      <div className="p-4 sm:p-5 bg-slate-950/50 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                            <Building2 className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <Link
                                to={`/zenda/organizaciones/${org.id}`}
                                className="font-bold text-white text-base hover:text-blue-400 transition-colors"
                              >
                                {org.nombre}
                              </Link>
                              {org.nit && (
                                <span className="text-[11px] text-slate-400 font-mono">
                                  NIT: {org.nit}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                                {totalUsers} {totalUsers === 1 ? 'usuario' : 'usuarios'}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                {activeRoutes} {activeRoutes === 1 ? 'ruta activa' : 'rutas activas'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          <Link
                            to={`/zenda/organizaciones/${org.id}`}
                            className="text-xs text-blue-400 hover:text-blue-300 font-medium px-2.5 py-1.5 rounded-lg hover:bg-blue-500/10 transition-colors flex items-center gap-1"
                          >
                            <span>Detalle Org</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => toggleCollapse(org.id)}
                            className="text-xs h-8 px-2.5 gap-1"
                          >
                            {isCollapsed ? (
                              <>
                                <ChevronDown className="h-3.5 w-3.5" />
                                <span>Expandir</span>
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3.5 w-3.5 rotate-180 transition-transform" />
                                <span>Colapsar</span>
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      {!isCollapsed && (
                        <div className="p-4 sm:p-5 space-y-4">
                          {admins.length > 0 ? (
                            <div className="space-y-2">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                👑 Administrador Principal de la Organización
                              </span>
                              {admins.map((adm) => (
                                <div
                                  key={adm.id}
                                  className="p-3.5 bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-transparent border border-blue-500/30 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                                      <Crown className="h-5 w-5" />
                                    </div>
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <span className="font-bold text-white text-sm">
                                          {adm.nombre} {adm.apellido || ''}
                                        </span>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                                          Admin General
                                        </span>
                                      </div>
                                      <div className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                                        {adm.email ? (
                                          <div className="flex items-center gap-1 text-blue-400 font-medium">
                                            <Mail className="h-3.5 w-3.5 text-blue-400" />
                                            <span className="font-mono">{adm.email}</span>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                navigator.clipboard.writeText(adm.email);
                                                toast.success('Correo copiado al portapapeles');
                                              }}
                                              className="text-slate-400 hover:text-white ml-0.5"
                                              title="Copiar correo"
                                            >
                                              <Copy className="h-3 w-3" />
                                            </button>
                                          </div>
                                        ) : (
                                          <span className="text-slate-500 italic">Sin correo</span>
                                        )}
                                        {adm.telefono && (
                                          <div className="flex items-center gap-1 text-slate-400">
                                            <Phone className="h-3 w-3 text-slate-500" />
                                            <span>{adm.telefono}</span>
                                          </div>
                                        )}
                                        {adm.created_at && (
                                          <span className="text-[11px] text-slate-400">
                                            • Creado: {formatDate(adm.created_at)}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-slate-800">
                                    <Badge
                                      variant={adm.activo !== false ? 'success' : 'destructive'}
                                      className="text-xs"
                                    >
                                      {adm.activo !== false ? 'Habilitado' : 'Inhabilitado'}
                                    </Badge>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-8 text-xs"
                                      onClick={() => handleOpenEdit(adm)}
                                    >
                                      <Edit2 className="h-3.5 w-3.5 mr-1 text-slate-400" />
                                      <span>Editar</span>
                                    </Button>
                                    {isSuperAdmin && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-8 text-xs"
                                        onClick={() => handleOpenPasswordModal(adm)}
                                      >
                                        <Key className="h-3.5 w-3.5 mr-1 text-amber-400" />
                                        <span>Clave</span>
                                      </Button>
                                    )}
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className={`h-8 text-xs ${
                                        adm.activo !== false
                                          ? 'text-red-400 hover:bg-red-500/15'
                                          : 'text-emerald-400 hover:bg-emerald-500/15'
                                      }`}
                                      onClick={() => handleToggleActivo(adm)}
                                    >
                                      {adm.activo !== false ? 'Inhabilitar' : 'Habilitar'}
                                    </Button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-300 flex items-center gap-2">
                              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                              <span>Esta organización aún no tiene un administrador principal asignado.</span>
                            </div>
                          )}

                          <div className="space-y-2 pt-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                              👥 Rutas y Colaboradores Subordinados ({collaborators.length})
                            </span>

                            {collaborators.length === 0 ? (
                              <div className="p-6 text-center text-xs text-slate-400 bg-slate-950/40 rounded-xl border border-slate-800">
                                No hay vendedores ni colaboradores subordinados registrados para esta organización.
                              </div>
                            ) : (
                              <div className="border border-slate-800 rounded-xl overflow-x-auto">
                                <table className="w-full text-left text-xs text-slate-300 min-w-[640px]">
                                  <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                                    <tr>
                                      <th className="py-2.5 px-4">Colaborador / Correo</th>
                                      <th className="py-2.5 px-4">Rol</th>
                                      <th className="py-2.5 px-4">Líder / Superior</th>
                                      <th className="py-2.5 px-4">Límites Clave</th>
                                      <th className="py-2.5 px-4 text-center">Estado</th>
                                      <th className="py-2.5 px-4 text-right">Acciones</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-800/80">
                                    {collaborators.map((u) => {
                                      const isActivo = u.activo !== false;
                                      return (
                                        <tr
                                          key={u.id}
                                          className="hover:bg-slate-800/40 transition-colors"
                                        >
                                          <td className="py-3 px-4">
                                            <div className="flex items-center gap-2.5">
                                              <div className="h-8 w-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-slate-200 text-xs shrink-0">
                                                {u.nombre?.charAt(0) || 'U'}
                                              </div>
                                              <div>
                                                <div className="font-semibold text-white text-xs">
                                                  {u.nombre} {u.apellido || ''}
                                                </div>
                                                {u.email ? (
                                                  <div className="flex items-center gap-1 text-[11px] text-blue-400 font-medium mt-0.5">
                                                    <Mail className="h-2.5 w-2.5 text-blue-400 shrink-0" />
                                                    <span className="truncate max-w-[190px] font-mono" title={u.email}>
                                                      {u.email}
                                                    </span>
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        navigator.clipboard.writeText(u.email);
                                                        toast.success('Correo copiado');
                                                      }}
                                                      className="text-slate-400 hover:text-white ml-0.5"
                                                      title="Copiar correo"
                                                    >
                                                      <Copy className="h-2.5 w-2.5" />
                                                    </button>
                                                  </div>
                                                ) : u.telefono ? (
                                                  <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                                                    <Phone className="h-2.5 w-2.5 text-slate-500 shrink-0" />
                                                    <span>{u.telefono}</span>
                                                  </div>
                                                ) : (
                                                  <span className="text-[10px] text-slate-500 italic">
                                                    Sin correo
                                                  </span>
                                                )}
                                                {u.created_at && (
                                                  <div className="text-[10px] text-slate-400 mt-0.5">
                                                    Creado: {formatDate(u.created_at)}
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          </td>

                                          <td className="py-3 px-4">
                                            <Badge
                                              variant={
                                                u.rol === 'vendedor'
                                                  ? 'success'
                                                  : u.rol === 'supervisor'
                                                  ? 'warning'
                                                  : 'secondary'
                                              }
                                              className="text-[10px] capitalize font-bold"
                                            >
                                              {u.rol === 'vendedor' ? '🚚 Vendedor / Ruta' : u.rol}
                                            </Badge>
                                          </td>

                                          <td className="py-3 px-4 text-xs text-slate-300">
                                            {u.superior ? (
                                              <span className="font-medium text-slate-200">
                                                Reporta a: {u.superior.nombre}
                                              </span>
                                            ) : (
                                              <span className="text-slate-500 italic">
                                                Reporta a: Admin Principal
                                              </span>
                                            )}
                                          </td>

                                          <td className="py-3 px-4 text-[11px] text-slate-300">
                                            {u.rol === 'cliente' ? (
                                              <span className="text-slate-500 italic">N/A</span>
                                            ) : (
                                              <div className="space-y-0.5">
                                                <div>
                                                  <span className="text-slate-400">Máx Venta:</span>{' '}
                                                  <strong className="text-white">
                                                    {formatCurrency(u.dinero_max_venta)}
                                                  </strong>
                                                </div>
                                                <div>
                                                  <span className="text-slate-400">Cuotas:</span>{' '}
                                                  <strong className="text-white">
                                                    {u.max_cuotas || 30}
                                                  </strong>
                                                </div>
                                              </div>
                                            )}
                                          </td>

                                          <td className="py-3 px-4 text-center">
                                            <Badge
                                              variant={isActivo ? 'success' : 'destructive'}
                                              className="text-[10px]"
                                            >
                                              {isActivo ? 'Habilitado' : 'Inhabilitado'}
                                            </Badge>
                                          </td>

                                          <td className="py-3 px-4 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                              <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-7 px-2 text-xs"
                                                onClick={() => handleOpenEdit(u)}
                                                title="Editar información y permisos"
                                              >
                                                <Edit2 className="h-3 w-3" />
                                              </Button>
                                              {isSuperAdmin && (
                                                <Button
                                                  size="sm"
                                                  variant="outline"
                                                  className="h-7 px-2 text-xs"
                                                  onClick={() => handleOpenPasswordModal(u)}
                                                  title="Cambiar contraseña"
                                                >
                                                  <Key className="h-3 w-3 text-amber-400" />
                                                </Button>
                                              )}
                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                className={`h-7 px-2 text-xs ${
                                                  isActivo
                                                    ? 'text-red-400 hover:bg-red-500/15'
                                                    : 'text-emerald-400 hover:bg-emerald-500/15'
                                                }`}
                                                onClick={() => handleToggleActivo(u)}
                                                title={isActivo ? 'Inhabilitar' : 'Habilitar'}
                                              >
                                                {isActivo ? 'Inhabilitar' : 'Habilitar'}
                                              </Button>
                                            </div>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                }
              )}

              {hierarchicalData.sinOrgUsers.length > 0 && (
                <Card className="overflow-hidden">
                  <div className="p-4 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-base">🌐</span>
                      <div>
                        <h3 className="font-bold text-white text-sm">
                          Usuarios Sin Organización Asignada ({hierarchicalData.sinOrgUsers.length})
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Perfiles globales o pendientes de vinculación a una empresa
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-800/80">
                    {hierarchicalData.sinOrgUsers.map((u) => (
                      <div
                        key={u.id}
                        className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-slate-200 text-xs shrink-0">
                            {u.nombre?.charAt(0) || 'U'}
                          </div>
                          <div>
                            <div className="font-semibold text-white text-xs">
                              {u.nombre} {u.apellido || ''}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-blue-400">
                              <Mail className="h-3 w-3 text-blue-400" />
                              <span className="font-mono">{u.email || 'Sin correo'}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs capitalize">
                            {u.rol}
                          </Badge>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => handleOpenEdit(u)}
                          >
                            <Edit2 className="h-3 w-3 mr-1" />
                            <span>Vincular / Editar</span>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {viewMode === 'plana' && (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            {loading ? (
              <div className="p-12 text-center text-slate-400">
                <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-400" />
                <span className="text-xs">Cargando directorio completo...</span>
              </div>
            ) : usuarios.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="font-medium text-slate-300">No se encontraron usuarios</p>
                <p className="text-xs text-slate-500 mt-1">
                  Ajusta los filtros o comprueba la búsqueda
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs min-w-[750px]">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-6 py-3.5">Usuario / Correo Electrónico</th>
                    <th className="px-6 py-3.5">Rol</th>
                    <th className="px-6 py-3.5">Organización</th>
                    <th className="px-6 py-3.5">Líder / Superior</th>
                    <th className="px-6 py-3.5">Límites Clave</th>
                    <th className="px-6 py-3.5 text-center">Estado</th>
                    <th className="px-6 py-3.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {usuarios.map((u) => {
                    const isActivo = u.activo !== false;
                    const rolCfg = ROL_CONFIG[u.rol] || ROL_CONFIG.cliente;
                    return (
                      <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className={`h-9 w-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 border ${rolCfg.avatar}`}
                            >
                              {u.rol === 'admin' ? (
                                <Crown className="h-4 w-4" />
                              ) : u.rol === 'supervisor' ? (
                                <Shield className="h-4 w-4" />
                              ) : (
                                u.nombre?.charAt(0) || 'U'
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-white text-xs flex items-center gap-1.5 truncate">
                                <span>
                                  {u.nombre} {u.apellido || ''}
                                </span>
                                {u.rol === 'admin' && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 shrink-0">
                                    Admin
                                  </span>
                                )}
                              </div>
                              {u.email ? (
                                <div className="flex items-center gap-1 text-[11px] text-blue-400 font-medium mt-0.5">
                                  <Mail className="h-3 w-3 text-blue-400 shrink-0" />
                                  <span className="truncate max-w-[210px] font-mono" title={u.email}>
                                    {u.email}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(u.email);
                                      toast.success('Correo copiado al portapapeles');
                                    }}
                                    className="text-slate-400 hover:text-white ml-0.5"
                                    title="Copiar correo"
                                  >
                                    <Copy className="h-2.5 w-2.5" />
                                  </button>
                                </div>
                              ) : u.telefono ? (
                                <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                                  <Phone className="h-3 w-3 text-slate-500 shrink-0" />
                                  <span>{u.telefono}</span>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-500 italic">
                                  Sin correo registrado
                                </span>
                              )}
                              {u.created_at && (
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  Creado: {formatDate(u.created_at)}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${rolCfg.badge}`}
                          >
                            {u.rol === 'admin'
                              ? '👑 Admin'
                              : u.rol === 'vendedor'
                              ? '🚚 Vendedor'
                              : u.rol}
                          </span>
                        </td>

                        <td className="px-6 py-3.5 text-xs font-medium text-slate-200">
                          {u.organizacion?.nombre || (
                            <span className="text-slate-500 italic">Sin Org Asignada</span>
                          )}
                        </td>

                        <td className="px-6 py-3.5 text-xs text-slate-300">
                          {u.superior ? (
                            <span>{u.superior.nombre}</span>
                          ) : (
                            <span className="text-slate-500 italic">Raíz (Admin)</span>
                          )}
                        </td>

                        <td className="px-6 py-3.5 text-xs text-slate-300">
                          {u.rol === 'cliente' ? (
                            <span className="text-slate-500 italic">N/A</span>
                          ) : (
                            <div className="space-y-0.5 text-[11px]">
                              <div>
                                <span className="text-slate-400">Máx Venta:</span>{' '}
                                <strong className="text-white">{formatCurrency(u.dinero_max_venta)}</strong>
                              </div>
                              <div>
                                <span className="text-slate-400">Cuotas:</span>{' '}
                                <strong className="text-white">{u.max_cuotas || 30}</strong>
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="px-6 py-3.5 text-center">
                          <Badge
                            variant={isActivo ? 'success' : 'destructive'}
                            className="text-[10px]"
                          >
                            {isActivo ? 'Habilitado' : 'Inhabilitado'}
                          </Badge>
                        </td>

                        <td className="px-6 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                              onClick={() => handleOpenEdit(u)}
                              title="Editar información y permisos"
                            >
                              <Edit2 className="h-3.5 w-3.5 mr-1 text-slate-400" />
                              <span>Editar</span>
                            </Button>

                            {isSuperAdmin && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                onClick={() => handleOpenPasswordModal(u)}
                                title="Cambiar contraseña de acceso"
                              >
                                <Key className="h-3.5 w-3.5 mr-1 text-amber-400" />
                                <span>Clave</span>
                              </Button>
                            )}

                            <Button
                              size="sm"
                              variant="ghost"
                              className={`h-8 text-xs ${
                                isActivo
                                  ? 'text-red-400 hover:text-red-300 hover:bg-red-500/15'
                                  : 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/15'
                              }`}
                              onClick={() => handleToggleActivo(u)}
                            >
                              {isActivo ? 'Inhabilitar' : 'Habilitar'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Editar Usuario"
        description={`Modifica datos personales, rol operativo y límites para ${editingUser?.nombre} ${editingUser?.apellido || ''}`}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Nombre *</label>
              <Input
                required
                value={editForm.nombre}
                onChange={(e) => setEditForm({ ...editForm, nombre: e.target.value })}
                placeholder="Nombre"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Apellido</label>
              <Input
                value={editForm.apellido}
                onChange={(e) => setEditForm({ ...editForm, apellido: e.target.value })}
                placeholder="Apellido"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Rol Operativo</label>
              <select
                value={editForm.rol}
                onChange={(e) => setEditForm({ ...editForm, rol: e.target.value })}
                className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
              >
                <option value="vendedor">Vendedor</option>
                <option value="supervisor">Supervisor</option>
                <option value="cobrador">Cobrador</option>
                <option value="admin">Administrador</option>
                <option value="cliente">Cliente</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Superior Jerárquico</label>
              <select
                value={editForm.superior_id}
                onChange={(e) => setEditForm({ ...editForm, superior_id: e.target.value })}
                className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
              >
                <option value="">Sin superior (Raíz)</option>
                {posiblesSuperiores.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.nombre} {sup.apellido || ''} ({sup.rol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Modo de Apertura de Caja
            </label>
            <select
              value={editForm.modo_apertura_caja}
              onChange={(e) => setEditForm({ ...editForm, modo_apertura_caja: e.target.value })}
              className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950/80 px-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            >
              <option value="admin_masivo">Apertura Masiva por Administrador</option>
              <option value="vendedor_dia">Auto-apertura Diaria por Vendedor</option>
            </select>
          </div>

          <div className="border-t border-slate-800 pt-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">
              Límites Financieros
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Dinero Máx en Caja</label>
                <Input
                  type="number"
                  value={editForm.dinero_max_caja}
                  onChange={(e) => setEditForm({ ...editForm, dinero_max_caja: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Dinero Máx Venta/Préstamo</label>
                <Input
                  type="number"
                  value={editForm.dinero_max_venta}
                  onChange={(e) => setEditForm({ ...editForm, dinero_max_venta: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Dinero Máx Gasto</label>
                <Input
                  type="number"
                  value={editForm.dinero_max_gasto}
                  onChange={(e) => setEditForm({ ...editForm, dinero_max_gasto: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Máx Cuotas Permitidas</label>
                <Input
                  type="number"
                  value={editForm.max_cuotas}
                  onChange={(e) => setEditForm({ ...editForm, max_cuotas: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">
              Permisos Operativos Especiales
            </h4>
            <div className="space-y-2">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                <div>
                  <span className="text-xs font-semibold text-white block">Permite Borrar Ventas</span>
                  <span className="text-[11px] text-slate-400">Autorización para anular facturas registradas</span>
                </div>
                <Switch
                  checked={editForm.permite_borrar_venta}
                  onCheckedChange={(val) => setEditForm({ ...editForm, permite_borrar_venta: val })}
                />
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                <div>
                  <span className="text-xs font-semibold text-white block">Permite Modificar Pagos</span>
                  <span className="text-[11px] text-slate-400">Autorización para rectificar abonos y comprobantes</span>
                </div>
                <Switch
                  checked={editForm.permite_modificar_pagos}
                  onCheckedChange={(val) => setEditForm({ ...editForm, permite_modificar_pagos: val })}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Motivo del Cambio (Auditoría)
            </label>
            <Input
              value={editForm.motivo}
              onChange={(e) => setEditForm({ ...editForm, motivo: e.target.value })}
              placeholder="Ej: Ajuste de límites por ascenso o nueva política"
            />
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={() => setEditModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={savingEdit}>
              Guardar Cambios
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Gestionar Contraseña de Usuario"
        description={`Restablece o genera una nueva credencial para ${passwordUser?.nombre} ${passwordUser?.apellido || ''}`}
      >
        <form onSubmit={handleSavePassword} className="space-y-4">
          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex gap-3 text-amber-200 text-xs">
            <Info className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-1 text-amber-100">¿Por qué no es posible "ver" la contraseña anterior?</p>
              <p className="text-amber-200/80 leading-relaxed">
                Por estrictas directrices de seguridad de <strong>Supabase Auth (GoTrue)</strong>, las contraseñas se almacenan mediante <strong>hashes criptográficos irreversibles (bcrypt)</strong>. Nadie puede desencriptar la contraseña existente.
              </p>
              <p className="text-amber-200 font-medium mt-1.5">
                Genera o ingresa una contraseña temporal a continuación y cópiala con un clic para enviársela al usuario.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Nueva Contraseña para el Usuario *
            </label>
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 5 caracteres"
                className="pr-20 font-mono text-sm"
              />
              <div className="absolute right-1.5 top-1.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
                  title={showPassword ? 'Ocultar' : 'Mostrar'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                {newPassword && (
                  <button
                    type="button"
                    onClick={handleCopyPassword}
                    className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
                    title="Copiar contraseña"
                  >
                    {copiedPassword ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={generateRandomPassword}
              className="text-xs gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Generar contraseña temporal segura</span>
            </Button>
            {newPassword && (
              <span className="text-[11px] text-emerald-400 font-medium">
                {copiedPassword ? '¡Copiada!' : 'Lista para copiar'}
              </span>
            )}
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={() => setPasswordModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              loading={savingPassword}
              className="bg-amber-600 hover:bg-amber-500 text-white font-medium border-amber-500/30"
            >
              Establecer Nueva Contraseña
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
