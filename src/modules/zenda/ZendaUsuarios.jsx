import React, { useState, useEffect } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Users, Search, RefreshCw, Power } from 'lucide-react';
import { toast } from 'sonner';

export default function ZendaUsuarios() {
  const { supabaseClient } = useProject();
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchUsuarios = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const { data, error } = await supabaseClient
        .from('profiles')
        .select('*, organizacion:organizaciones(nombre)')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setUsuarios(data || []);
    } catch (err) {
      toast.error('Error cargando usuarios', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsuarios();
  }, [supabaseClient]);

  const toggleActivo = async (u) => {
    try {
      const { error } = await supabaseClient
        .from('profiles')
        .update({ activo: !u.activo })
        .eq('id', u.id);
      if (error) throw error;
      toast.success(`Usuario ${!u.activo ? 'activado' : 'suspendido'}`);
      fetchUsuarios();
    } catch (err) {
      toast.error('Error actualizando usuario', { description: err.message });
    }
  };

  const filtered = usuarios.filter((u) => {
    const t = searchTerm.toLowerCase();
    return (
      (u.nombre || '').toLowerCase().includes(t) ||
      (u.apellido || '').toLowerCase().includes(t) ||
      (u.email || '').toLowerCase().includes(t) ||
      (u.rol || '').toLowerCase().includes(t)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-cyan-400" />
            Usuarios & Vendedores Zenda
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">{usuarios.length} perfiles en el sistema</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Buscar usuario o rol..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 w-56 h-9 text-xs"
            />
          </div>
          <Button variant="outline" size="sm" onClick={fetchUsuarios} loading={loading} className="h-9">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Rol</th>
                <th className="px-4 py-3">Organización</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-medium text-white">
                    {u.nombre} {u.apellido}
                    <span className="block text-[11px] text-slate-400 font-normal">
                      {u.email || u.telefono || '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary" className="text-[10px] uppercase">{u.rol || 'usuario'}</Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-400">
                    {u.organizacion?.nombre || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={u.activo ? 'success' : 'destructive'} className="text-[10px]">
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => toggleActivo(u)}>
                      <Power className="h-3.5 w-3.5 mr-1" />
                      {u.activo ? 'Suspender' : 'Activar'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
