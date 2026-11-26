import React, { useState } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  Building2,
  Store,
  Newspaper,
  Plus,
  Check,
  ExternalLink,
  Trash2,
  KeyRound,
  ShieldAlert,
  Server,
} from 'lucide-react';
import { toast } from 'sonner';

const ICONS_MAP = {
  Building2: Building2,
  Store: Store,
  Newspaper: Newspaper,
};

export function ProjectSwitcherModal({ isOpen, onClose }) {
  const { projects, activeProjectId, selectProject, saveProject, deleteProject, testProjectConnection } = useProject();
  const [showAddForm, setShowAddForm] = useState(false);
  const [testing, setTesting] = useState(false);

  // Form state for adding new project
  const [formData, setFormData] = useState({
    name: '',
    tagline: '',
    category: 'SaaS / App',
    color: '#6366f1',
    supabaseUrl: '',
    anonKey: '',
    serviceRoleKey: '',
  });

  const handleSelect = (id) => {
    selectProject(id);
    onClose();
    toast.success(`Cambiado a proyecto activo`);
  };

  const handleTestConnection = async () => {
    if (!formData.supabaseUrl || !formData.anonKey) {
      toast.error('Ingresa al menos la URL y la Anon Key');
      return;
    }
    setTesting(true);
    const result = await testProjectConnection(formData.supabaseUrl, formData.anonKey);
    setTesting(false);
    if (result.success) {
      toast.success('¡Conexión exitosa a Supabase!');
    } else {
      toast.error('Error de conexión', { description: result.error });
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('El nombre es obligatorio');
      return;
    }
    if (!formData.supabaseUrl.trim()) {
      toast.error('La URL de Supabase es obligatoria');
      return;
    }

    const newProject = {
      ...formData,
      id: formData.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
      modules: ['overview', 'users', 'explorer', 'sql'],
      favorite: true,
    };

    await saveProject(newProject);
    selectProject(newProject.id);
    setShowAddForm(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={showAddForm ? 'Conectar Nuevo Proyecto Supabase' : 'Seleccionar Aplicación'}
      description={
        showAddForm
          ? 'Registra las credenciales de tu app para administrarla desde Orbit'
          : 'Cambia de base de datos o administra tus conexiones activas'
      }
      maxWidth="max-w-xl"
    >
      {!showAddForm ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
            {projects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              const IconComp = ICONS_MAP[proj.icon] || Server;

              return (
                <div
                  key={proj.id}
                  onClick={() => handleSelect(proj.id)}
                  className={`group flex items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600/10 border-indigo-500/40 text-white shadow-sm'
                      : 'bg-slate-800/40 border-slate-800/80 hover:bg-slate-800/70 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
                      style={{ backgroundColor: `${proj.color || '#6366f1'}20`, color: proj.color || '#6366f1' }}
                    >
                      <IconComp className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white truncate">{proj.name}</span>
                        {isActive && (
                          <Badge variant="default" className="text-[10px] py-0 px-2">
                            Activo
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 truncate mt-0.5">{proj.tagline || proj.category}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {proj.supabaseUrl ? (
                      <span className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-mono bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Conectado
                      </span>
                    ) : (
                      <span className="text-[11px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg">
                        Sin credenciales
                      </span>
                    )}
                    {isActive && <Check className="h-5 w-5 text-indigo-400 shrink-0" />}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddForm(true)}
              className="gap-2"
            >
              <Plus className="h-4 w-4 text-indigo-400" />
              Conectar otra App
            </Button>
            <span className="text-xs text-slate-500 font-mono">
              {projects.length} {projects.length === 1 ? 'proyecto' : 'proyectos'} registrados
            </span>
          </div>
        </div>
      ) : (
        // ADD NEW PROJECT FORM
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Nombre de la App</label>
              <Input
                placeholder="Ej. Tenderito"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Categoría</label>
              <Input
                placeholder="Ej. Retail / E-commerce"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Descripción / Tagline</label>
            <Input
              placeholder="Ej. Plataforma de pedidos y catálogo para tenderos"
              value={formData.tagline}
              onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Supabase Project URL</label>
            <Input
              placeholder="https://xyzcompany.supabase.co"
              value={formData.supabaseUrl}
              onChange={(e) => setFormData({ ...formData, supabaseUrl: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Anon Key (Pública)</label>
            <Input
              type="password"
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
              value={formData.anonKey}
              onChange={(e) => setFormData({ ...formData, anonKey: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Service Role Key <span className="text-slate-500 font-normal">(Opcional, para bypass RLS y soporte)</span>
            </label>
            <Input
              type="password"
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6... (se guarda cifrada)"
              value={formData.serviceRoleKey}
              onChange={(e) => setFormData({ ...formData, serviceRoleKey: e.target.value })}
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowAddForm(false)}
            >
              Cancelar
            </Button>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestConnection}
                loading={testing}
              >
                Probar Conexión
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Guardar y Conectar
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
