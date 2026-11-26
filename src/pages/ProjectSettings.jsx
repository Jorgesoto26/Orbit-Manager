import React, { useState } from 'react';
import { useProject } from '@/context/ProjectContext';
import { useBiometricAuth } from '@/context/BiometricAuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  Settings,
  ShieldCheck,
  Trash2,
  Download,
  Fingerprint,
  RefreshCw,
  KeyRound,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';

export default function ProjectSettings() {
  const { activeProject, saveProject, deleteProject, testProjectConnection } = useProject();
  const { decryptedProjects, hasBiometrics, isBiometricSupported } = useBiometricAuth();

  const [formData, setFormData] = useState({
    name: activeProject?.name || '',
    tagline: activeProject?.tagline || '',
    category: activeProject?.category || '',
    color: activeProject?.color || '#6366f1',
    supabaseUrl: activeProject?.supabaseUrl || '',
    anonKey: activeProject?.anonKey || '',
    serviceRoleKey: activeProject?.serviceRoleKey || '',
  });

  const [testing, setTesting] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    await saveProject({
      ...activeProject,
      ...formData,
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
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(decryptedProjects, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `orbit_projects_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    toast.success('Copia de respaldo exportada');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* HEADER */}
      <div className="pb-4 border-b border-slate-800">
        <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-slate-400" />
          Ajustes de {activeProject?.name}
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Configuración de credenciales de conexión y seguridad del proyecto
        </p>
      </div>

      {/* CREDENTIALS FORM */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold text-white">Credenciales de Supabase</CardTitle>
          <CardDescription>
            Las llaves se almacenan cifradas en este dispositivo mediante Web Crypto AES-256
          </CardDescription>
        </CardHeader>

        <CardContent>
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
                value={formData.supabaseUrl}
                onChange={(e) => setFormData({ ...formData, supabaseUrl: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Anon Key (Pública)</label>
              <Input
                type="password"
                value={formData.anonKey}
                onChange={(e) => setFormData({ ...formData, anonKey: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Service Role Key <span className="text-indigo-400 font-normal">(Recomendada para soporte y bypass RLS)</span>
              </label>
              <Input
                type="password"
                placeholder="eyJhbGciOi..."
                value={formData.serviceRoleKey}
                onChange={(e) => setFormData({ ...formData, serviceRoleKey: e.target.value })}
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTest}
                loading={testing}
              >
                Probar Conexión
              </Button>

              <Button type="submit" variant="primary" size="sm">
                Guardar Cambios
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* BACKUP & DANGER ZONE */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
              <Download className="h-4 w-4 text-indigo-400" />
              Copia de Seguridad
            </CardTitle>
            <CardDescription>
              Descarga un archivo JSON con todos los proyectos configurados para respaldar tu bóveda
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={handleExportBackup} className="w-full">
              Exportar Proyectos JSON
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
