import React, { useState, useEffect } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { History, RefreshCw, Wallet } from 'lucide-react';
import { formatCurrency, timeAgo } from '@/lib/utils';
import { toast } from 'sonner';

export default function ZendaAuditoria() {
  const { supabaseClient } = useProject();
  const [tab, setTab] = useState('auditoria');
  const [logs, setLogs] = useState([]);
  const [cajas, setCajas] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const [auditRes, cajasRes] = await Promise.all([
        supabaseClient
          .from('auditoria_soporte')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(40),
        supabaseClient
          .from('cajas')
          .select('*, organizacion:organizaciones(nombre)')
          .order('created_at', { ascending: false })
          .limit(30),
      ]);
      setLogs(auditRes.data || []);
      setCajas(cajasRes.data || []);
    } catch (err) {
      toast.error('Error cargando auditoría/cajas', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [supabaseClient]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <History className="h-6 w-6 text-violet-400" />
            Auditoría & Movimientos de Cajas
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Trazabilidad de acciones de soporte y estado de cajas en Zenda
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={tab === 'auditoria' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTab('auditoria')}
          >
            Auditoría ({logs.length})
          </Button>
          <Button
            variant={tab === 'cajas' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTab('cajas')}
          >
            Cajas ({cajas.length})
          </Button>
          <Button variant="outline" size="sm" onClick={fetchData} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {tab === 'auditoria' ? (
        <div className="space-y-2.5">
          {logs.map((log) => (
            <Card key={log.id} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="default" className="text-[10px]">{log.modulo || 'SISTEMA'}</Badge>
                    <span className="font-bold text-sm text-white">{log.accion}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{log.detalle}</p>
                </div>
                <span className="text-[11px] text-slate-500 shrink-0">{timeAgo(log.created_at)}</span>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {cajas.map((c) => (
            <Card key={c.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-emerald-400" />
                    {c.nombre || 'Caja'}
                  </CardTitle>
                  <Badge variant={c.estado === 'abierta' ? 'success' : 'secondary'} className="text-[10px]">
                    {c.estado}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="text-xs space-y-1">
                <p className="text-slate-400">
                  Org: <span className="text-white">{c.organizacion?.nombre || '—'}</span>
                </p>
                <p className="text-slate-400">
                  Saldo actual: <span className="text-emerald-400 font-bold">{formatCurrency(c.saldo_actual)}</span>
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
