import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Settings, Trash2, Download, ArrowLeft, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

export default function ProjectSettings() {
  const navigate = useNavigate();
  const { projects, activeProject, saveProject, deleteProject, testProjectConnection } = useProject();

  const [formData, setFormData] = useState({
    name: '',
    tagline: '',
    category: '',
    color: '#6366f1',
    supabaseUrl: '',
    anonKey: '',
    defaultEmail: '',
    authTable: '',
  });

  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (activeProject) {
      setFormData({
        name: activeProject.name || '',
        tagline: activeProject.tagline || '',
        category: activeProject.category || '',
        color: activeProject.color || '#6366f1',
        supabaseUrl: activeProject.supabaseUrl || '',
        anonKey: activeProject.anonKey || '',
        defaultEmail: activeProject.defaultEmail || '',
        authTable: activeProject.authTable || '',
      });
    }
  }, [activeProject?.id]);

  if (!activeProject) {
    return (
      <div className="text-center py-20 space-y-4">
        <p className="text-slate-400">Selecciona un proyecto en Orbit Hub para ver sus ajustes.</p>
        <Button onClick={() => navigate('/')}>Ir a Orbit Hub</Button>
      </div>
    );
  }

  const handleSave = async (e) => {
    e.preventDefault();
    await saveProject({
      ...activeProject,
      ...formData,
      authTable: formData.authTable.trim() || null,
    });
  };

  const handleTest = async () => {
    setTesting(true);
    const res = await testProjectConnection(formData.supabaseUrl, formData.anonKey);
    setTesting(false);
    if (res.success) {
      toast.success('¡Conexión verificada exitosamente!');
    } else {
      toast.error('Fallo en la prueba', { description: res.error });
    }
  };

  const handleExportBackup = () => {
    const safeProjects = projects.map(({ managedByEnv, supabaseUrl, anonKey, ...rest }) =>
      managedByEnv ? rest : { ...rest, supabaseUrl, anonKey }
    );
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(safeProjects, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `orbit_projects_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    toast.success('Configuración exportada');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Settings className="h-6 w-6 text-slate-400" />
            Ajustes de {activeProject.name}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Configuración de Supabase URL, Anon Key y parámetros de acceso
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="gap-1.5">
          <ArrowLeft className="h-4 w-4" />
          Hub
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold text-white">Conexión a Supabase</CardTitle>
          <CardDescription>
            La autenticación se realiza con tu superusuario de Supabase respetando las políticas RLS del proyecto
          </CardDescription>
        </CardHeader>

        <CardContent>
          {activeProject.managedByEnv && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              <div>
                <p className="font-semibold">Credenciales administradas por variables de entorno (.env)</p>
                <p className="text-emerald-300/80 text-[11px] mt-0.5">
                  La URL y la Anon Key no se almacenan en la caché del navegador (`localStorage`). Para cambiarlas, edita tu archivo `.env` y reinicia el servidor.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Nombre</label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Categoría</label>
                <Input
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Descripción corta</label>
              <Input
                value={formData.tagline}
                onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Supabase URL</label>
              <Input
                placeholder="https://tuproyecto.supabase.co"
                value={formData.supabaseUrl}
                onChange={(e) => setFormData({ ...formData, supabaseUrl: e.target.value })}
                disabled={activeProject.managedByEnv}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Anon Key (Pública)</label>
              <Input
                type="password"
                placeholder="eyJhbGciOi..."
                value={formData.anonKey}
                onChange={(e) => setFormData({ ...formData, anonKey: e.target.value })}
                disabled={activeProject.managedByEnv}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Correo Superusuario sugerido
                </label>
                <Input
                  type="email"
                  placeholder="soporte@tuapp.com"
                  value={formData.defaultEmail}
                  onChange={(e) => setFormData({ ...formData, defaultEmail: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Tabla de verificación de soporte <span className="text-slate-500 font-normal">(Opcional)</span>
                </label>
                <Input
                  placeholder="ej. soporte_usuarios"
                  value={formData.authTable}
                  onChange={(e) => setFormData({ ...formData, authTable: e.target.value })}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <Button type="button" variant="outline" size="sm" onClick={handleTest} loading={testing}>
                Probar Conexión
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Guardar Cambios
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
              <Download className="h-4 w-4 text-indigo-400" />
              Respaldar Proyectos
            </CardTitle>
            <CardDescription>
              Descarga un archivo JSON con la lista de proyectos configurados
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={handleExportBackup} className="w-full">
              Exportar JSON
            </Button>
          </CardContent>
        </Card>

        <Card className="border-red-500/30">
          <CardHeader>
            <CardTitle className="text-sm font-bold text-red-400 flex items-center gap-2">
              <Trash2 className="h-4 w-4" />
              Eliminar Conexión
            </CardTitle>
            <CardDescription>
              Quita este proyecto de la lista de Orbit (no borra nada en Supabase)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="destructive"
              size="sm"
              className="w-full"
              onClick={() => {
                if (window.confirm(`¿Seguro que deseas desvincular ${activeProject.name}?`)) {
                  deleteProject(activeProject.id);
                  navigate('/');
                }
              }}
            >
              Desvincular Proyecto
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
