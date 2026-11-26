import React, { useState, useEffect } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  Building2,
  Plus,
  Search,
  RefreshCw,
  Edit,
  Power,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDate } from '@/lib/utils';

export default function ZendaOrganizaciones() {
  const { supabaseClient } = useProject();
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    nombre: '',
    nit: '',
    telefono: '',
    email: '',
    plan: 'basico',
    estado: 'activa',
  });

  const fetchOrgs = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const { data, error } = await supabaseClient
        .from('organizaciones')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOrgs(data || []);
    } catch (err) {
      toast.error('Error cargando organizaciones', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrgs();
  }, [supabaseClient]);

  const openCreateModal = () => {
    setEditingOrg(null);
    setFormData({
      nombre: '',
      nit: '',
      telefono: '',
      email: '',
      plan: 'basico',
      estado: 'activa',
    });
    setModalOpen(true);
  };

  const openEditModal = (org) => {
    setEditingOrg(org);
    setFormData({
      nombre: org.nombre || '',
      nit: org.nit || '',
      telefono: org.telefono || '',
      email: org.email || '',
      plan: org.plan || 'basico',
      estado: org.estado || 'activa',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.nombre.trim()) return;
    setSaving(true);
    try {
      if (editingOrg) {
        const { error } = await supabaseClient
          .from('organizaciones')
          .update(formData)
          .eq('id', editingOrg.id);
        if (error) throw error;
        toast.success('Organización actualizada');
      } else {
        const { error } = await supabaseClient.from('organizaciones').insert([formData]);
        if (error) throw error;
        toast.success('Organización creada');
      }
      setModalOpen(false);
      fetchOrgs();
    } catch (err) {
      toast.error('Error guardando organización', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const toggleEstado = async (org) => {
    const nuevoEstado = (org.estado || 'activa') === 'activa' ? 'suspendida' : 'activa';
    try {
      const { error } = await supabaseClient
        .from('organizaciones')
        .update({ estado: nuevoEstado })
        .eq('id', org.id);
      if (error) throw error;
      toast.success(`Organización ${nuevoEstado}`);
      fetchOrgs();
    } catch (err) {
      toast.error('Error cambiando estado', { description: err.message });
    }
  };

  const handleDelete = async (org) => {
    if (!window.confirm(`¿Eliminar definitivamente la organización "${org.nombre}"?`)) return;
    try {
      const { error } = await supabaseClient.from('organizaciones').delete().eq('id', org.id);
      if (error) throw error;
      toast.success('Organización eliminada');
      fetchOrgs();
    } catch (err) {
      toast.error('No se pudo eliminar', { description: err.message });
    }
  };

  const filtered = orgs.filter((o) => {
    const t = searchTerm.toLowerCase();
    return (
      (o.nombre || '').toLowerCase().includes(t) ||
      (o.nit || '').toLowerCase().includes(t) ||
      (o.email || '').toLowerCase().includes(t)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Building2 className="h-6 w-6 text-blue-400" />
            Organizaciones Zenda
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {orgs.length} empresas registradas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Buscar nombre, NIT..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 w-48 sm:w-60 h-9 text-xs"
            />
          </div>
          <Button variant="outline" size="sm" onClick={fetchOrgs} loading={loading} className="h-9">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <Button variant="primary" size="sm" onClick={openCreateModal} className="h-9 gap-1.5">
            <Plus className="h-4 w-4" />
            Nueva
          </Button>
        </div>
      </div>

      {/* MOBILE CARDS + DESKTOP TABLE */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((org) => {
          const isActive = (org.estado || 'activa') === 'activa';
          return (
            <Card key={org.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="text-base truncate">{org.nombre}</CardTitle>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                      NIT: {org.nit || '—'}
                    </p>
                  </div>
                  <Badge variant={isActive ? 'success' : 'destructive'} className="text-[10px]">
                    {isActive ? 'Activa' : 'Suspendida'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="space-y-1 text-slate-400">
                  <p>Email: <span className="text-slate-200">{org.email || '—'}</span></p>
                  <p>Tel: <span className="text-slate-200">{org.telefono || '—'}</span></p>
                  <p>Plan: <span className="text-blue-400 font-semibold uppercase">{org.plan || 'básico'}</span></p>
                  <p>Creada: <span className="text-slate-300">{formatDate(org.created_at)}</span></p>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-3 border-t border-slate-800">
                  <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={() => openEditModal(org)}>
                    <Edit className="h-3.5 w-3.5 mr-1" />
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`h-8 px-2.5 text-xs ${isActive ? 'text-amber-400' : 'text-emerald-400'}`}
                    onClick={() => toggleEstado(org)}
                  >
                    <Power className="h-3.5 w-3.5 mr-1" />
                    {isActive ? 'Suspender' : 'Activar'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-red-400 hover:text-red-300"
                    onClick={() => handleDelete(org)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingOrg ? 'Editar Organización' : 'Nueva Organización'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Nombre *</label>
            <Input
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">NIT</label>
              <Input
                value={formData.nit}
                onChange={(e) => setFormData({ ...formData, nit: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Teléfono</label>
              <Input
                value={formData.telefono}
                onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Email</label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Plan</label>
              <Input
                value={formData.plan}
                onChange={(e) => setFormData({ ...formData, plan: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Estado</label>
              <select
                value={formData.estado}
                onChange={(e) => setFormData({ ...formData, estado: e.target.value })}
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
              >
                <option value="activa">Activa</option>
                <option value="suspendida">Suspendida</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Guardar
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
