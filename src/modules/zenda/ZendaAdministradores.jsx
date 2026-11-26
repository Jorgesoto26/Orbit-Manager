import React, { useState, useEffect } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { ShieldCheck, Search, RefreshCw, Power } from 'lucide-react';
import { toast } from 'sonner';

export default function ZendaAdministradores() {
  const { supabaseClient } = useProject();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchAdmins = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const { data, error } = await supabaseClient
        .from('profiles')
        .select('*, organizacion:organizaciones(nombre)')
        .eq('rol', 'admin')
        .order('created_at', { ascending: false });

      if (error) {
        const { data: fallback, error: fbErr } = await supabaseClient
          .from('profiles')
          .select('*')
          .eq('rol', 'admin');
        if (fbErr) throw fbErr;
        setAdmins(fallback || []);
      } else {
        setAdmins(data || []);
      }
    } catch (err) {
      toast.error('Error cargando administradores', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, [supabaseClient]);

  const toggleActivo = async (admin) => {
    try {
      const { error } = await supabaseClient
        .from('profiles')
        .update({ activo: !admin.activo })
        .eq('id', admin.id);
      if (error) throw error;
      toast.success(`Administrador ${!admin.activo ? 'activado' : 'suspendido'}`);
      fetchAdmins();
    } catch (err) {
      toast.error('Error actualizando estado', { description: err.message });
    }
  };

  const filtered = admins.filter((a) => {
    const t = searchTerm.toLowerCase();
    return (
      (a.nombre || '').toLowerCase().includes(t) ||
      (a.apellido || '').toLowerCase().includes(t) ||
      (a.email || '').toLowerCase().includes(t)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-indigo-400" />
            Administradores Zenda
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">{admins.length} administradores registrados</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Buscar admin..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 w-56 h-9 text-xs"
            />
          </div>
          <Button variant="outline" size="sm" onClick={fetchAdmins} loading={loading} className="h-9">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((admin) => (
          <Card key={admin.id}>
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="text-sm truncate">
                    {admin.nombre} {admin.apellido}
                  </CardTitle>
                  <p className="text-xs text-slate-400 truncate mt-0.5">{admin.email || admin.telefono || admin.id}</p>
                </div>
                <Badge variant={admin.activo ? 'success' : 'destructive'} className="text-[10px]">
                  {admin.activo ? 'Activo' : 'Inactivo'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="text-slate-400">
                Organización:{' '}
                <span className="text-white font-medium">
                  {admin.organizacion?.nombre || admin.organizacion_id || 'Sin asignar'}
                </span>
              </p>
              <div className="flex justify-end pt-2 border-t border-slate-800">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1.5"
                  onClick={() => toggleActivo(admin)}
                >
                  <Power className="h-3.5 w-3.5" />
                  {admin.activo ? 'Desactivar' : 'Activar'}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
