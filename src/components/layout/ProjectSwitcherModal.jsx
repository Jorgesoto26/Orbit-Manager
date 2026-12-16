import React, { useState } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Building2, Store, Newspaper, Plus, Check, Server } from 'lucide-react';
import { resolveBrandTheme } from '@/lib/brandThemes';
import { toast } from 'sonner';

const ICONS_MAP = {
  Building2,
  Store,
  Newspaper,
};

function getDefaultRouteForProject(proj) {
  if (proj.workspaceType === 'zenda') return '/zenda';
  if (proj.workspaceType === 'tenderito') return '/tenderito';
  if (proj.workspaceType === 'al-dia-colombia') return '/al-dia';
  return '/dashboard';
}

export function ProjectSwitcherModal({ isOpen, onClose, onNavigate }) {
  const { projects, activeProjectId, selectProject, saveProject, testProjectConnection } = useProject();
  const [showAddForm, setShowAddForm] = useState(false);
  const [testing, setTesting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    tagline: '',
    category: 'SaaS / App',
    color: '#6366f1',
    supabaseUrl: '',
    anonKey: '',
    defaultEmail: '',
    workspaceType: 'generic',
  });

  const handleSelect = (proj) => {
    selectProject(proj.id);
    onClose();
    if (onNavigate) {
      onNavigate(getDefaultRouteForProject(proj));
    }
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
    if (!formData.name.trim() || !formData.supabaseUrl.trim() || !formData.anonKey.trim()) {
      toast.error('Nombre, URL y Anon Key son obligatorios');
      return;
    }

    const id = formData.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const newProject = {
      ...formData,
      id,
      favorite: true,
    };

    await saveProject(newProject);
    selectProject(id);
    setShowAddForm(false);
    onClose();
    if (onNavigate) {
      onNavigate(getDefaultRouteForProject(newProject));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={showAddForm ? 'Conectar Nuevo Proyecto Supabase' : 'Cambiar de Proyecto'}
      description={
        showAddForm
          ? 'Registra la URL y Anon Key de tu proyecto para iniciar sesión con su superusuario'
          : 'Elige la base de datos que deseas administrar'
      }
      maxWidth="max-w-xl"
    >
      {!showAddForm ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
            {projects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              const IconComp = ICONS_MAP[proj.icon] || Server;
              const theme = resolveBrandTheme(proj);
              const logoSrc = proj.logo || theme.logo;

              return (
                <div
                  key={proj.id}
                  onClick={() => handleSelect(proj)}
                  className={`group flex items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-800/80 text-white shadow-sm'
                      : 'bg-slate-800/40 border-slate-800/80 hover:bg-slate-800/70 text-slate-300'
                  }`}
                  style={isActive ? { borderColor: theme.primary } : undefined}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {logoSrc ? (
                      <div
                        className="h-11 w-11 rounded-xl overflow-hidden flex items-center justify-center shrink-0 shadow-sm bg-slate-900 border"
                        style={{ borderColor: theme.border }}
                      >
                        <img src={logoSrc} alt={proj.name} className="h-full w-full object-cover" />
                      </div>
                    ) : (
                      <div
                        className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
                        style={{
                          backgroundColor: `${theme.primary}20`,
                          color: theme.primary,
                        }}
                      >
                        <IconComp className="h-6 w-6" />
                      </div>
                    )}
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
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Configurado
                      </span>
                    ) : (
                      <span className="text-[11px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg">
                        Sin URL/Key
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
              {projects.length} proyectos
            </span>
          </div>
        </div>
      ) : (
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Nombre de la App</label>
              <Input
                placeholder="Ej. Mi Nueva App"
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
              placeholder="Ej. Gestión de pedidos y clientes"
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
              Correo de Superusuario por defecto <span className="text-slate-500 font-normal">(Opcional)</span>
            </label>
            <Input
              type="email"
              placeholder="soporte@miapp.com"
              value={formData.defaultEmail}
              onChange={(e) => setFormData({ ...formData, defaultEmail: e.target.value })}
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddForm(false)}>
              Cancelar
            </Button>

            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleTestConnection} loading={testing}>
                Probar Conexión
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Guardar y Entrar
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
