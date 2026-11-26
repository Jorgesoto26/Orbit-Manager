import React, { useState, useEffect } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  Users,
  Search,
  RefreshCw,
  KeyRound,
  ShieldAlert,
  Mail,
  Calendar,
  CheckCircle2,
  XCircle,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDate, timeAgo } from '@/lib/utils';

export default function AuthUsers() {
  const { activeProject, supabaseClient } = useProject();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const fetchUsers = async () => {
    if (!supabaseClient) {
      toast.error('No hay cliente Supabase inicializado');
      return;
    }
    setLoading(true);
    try {
      // If service role is provided, we can use auth.admin.listUsers()
      if (activeProject?.serviceRoleKey) {
        const { data, error } = await supabaseClient.auth.admin.listUsers({
          page: 1,
          perPage: 50,
        });
        if (error) {
          throw error;
        }
        setUsers(data?.users || []);
      } else {
        // Fallback: Query usuarios or profiles table if available
        const { data, error } = await supabaseClient
          .from('usuarios')
          .select('*')
          .limit(50);
        if (error) {
          // Try user profile alternative
          const { data: profData, error: profErr } = await supabaseClient
            .from('profiles')
            .select('*')
            .limit(50);
          if (profErr) {
            toast.info('Para listar auth.users directamente, ingresa el Service Role Key en Ajustes');
            setUsers([]);
          } else {
            setUsers(profData || []);
          }
        } else {
          setUsers(data || []);
        }
      }
    } catch (err) {
      toast.error('Error obteniendo usuarios', { description: err.message });
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [activeProject?.id]);

  const handleSendPasswordReset = async (email) => {
    if (!email) return;
    setSendingReset(true);
    try {
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email);
      if (error) {
        toast.error('Error enviando correo de recuperación', { description: error.message });
      } else {
        toast.success(`Correo de restablecimiento enviado a ${email}`);
      }
    } catch (err) {
      toast.error('Fallo en solicitud');
    } finally {
      setSendingReset(false);
    }
  };

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copiado al portapapeles`);
  };

  const filteredUsers = users.filter((u) => {
    const term = searchTerm.toLowerCase();
    const email = u.email || u.correo || '';
    const id = u.id || '';
    return email.toLowerCase().includes(term) || id.toLowerCase().includes(term);
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-cyan-400" />
            Gestión de Usuarios Auth
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Cuentas registradas en la base de datos de {activeProject?.name}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Buscar por email o ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 w-60 h-9 text-xs"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchUsers}
            loading={loading}
            className="h-9"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {!activeProject?.serviceRoleKey && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-3 text-xs text-amber-300">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Estás usando la clave anónima. Para gestionar directamente <code>auth.users</code> y suspender cuentas, agrega la <strong>Service Role Key</strong> en Ajustes.
            </span>
          </div>
        </div>
      )}

      {/* USERS LIST TABLE */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-sm font-bold text-white">
            Usuarios Encontrados ({filteredUsers.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {filteredUsers.length === 0 ? (
            <div className="text-center py-16 px-4">
              <Users className="h-10 w-10 text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-300">No hay usuarios para mostrar</p>
              <p className="text-xs text-slate-500 mt-1">
                Comprueba la búsqueda o añade la Service Role Key para consultar la tabla auth del sistema.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/60 border-y border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Email / Identidad</th>
                  <th className="px-4 py-3">ID Usuario</th>
                  <th className="px-4 py-3">Confirmado</th>
                  <th className="px-4 py-3">Último Acceso</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredUsers.map((u) => {
                  const email = u.email || u.correo || '—';
                  const confirmed = u.email_confirmed_at || u.confirmed_at || u.activo;
                  const lastSignIn = u.last_sign_in_at || u.updated_at;

                  return (
                    <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 font-medium text-white flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-slate-500" />
                        <span>{email}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-400">
                        <span
                          onClick={() => copyToClipboard(u.id, 'ID')}
                          className="hover:text-indigo-400 cursor-pointer flex items-center gap-1"
                          title="Clic para copiar ID"
                        >
                          {u.id.substring(0, 12)}...
                          <Copy className="h-3 w-3 opacity-60" />
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {confirmed ? (
                          <Badge variant="success" className="text-[10px]">
                            Verificado
                          </Badge>
                        ) : (
                          <Badge variant="warning" className="text-[10px]">
                            Pendiente
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-400 text-[11px]">
                        {timeAgo(lastSignIn)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs px-2 gap-1"
                            onClick={() => {
                              setSelectedUser(u);
                              setInspectModalOpen(true);
                            }}
                          >
                            Metadatos
                          </Button>
                          {email !== '—' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs px-2 text-indigo-400 hover:text-indigo-300"
                              onClick={() => handleSendPasswordReset(email)}
                              title="Enviar email de reseteo de clave"
                            >
                              <KeyRound className="h-3.5 w-3.5 mr-1" />
                              Reset
                            </Button>
                          )}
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

      {/* METADATA MODAL */}
      <Modal
        isOpen={inspectModalOpen}
        onClose={() => setInspectModalOpen(false)}
        title="Metadatos de Usuario"
        description={selectedUser?.email || selectedUser?.id}
        maxWidth="max-w-xl"
      >
        {selectedUser && (
          <div className="space-y-3 font-mono text-xs">
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-cyan-300 overflow-x-auto max-h-[50vh]">
              <pre>{JSON.stringify(selectedUser, null, 2)}</pre>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setInspectModalOpen(false)}>
                Cerrar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
