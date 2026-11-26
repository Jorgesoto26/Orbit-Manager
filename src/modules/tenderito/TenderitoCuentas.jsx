import React, { useState, useEffect } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { CreditCard, RefreshCw } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { toast } from 'sonner';

export default function TenderitoCuentas() {
  const { supabaseClient } = useProject();
  const [tab, setTab] = useState('credits');
  const [credits, setCredits] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const [credRes, payRes] = await Promise.all([
        supabaseClient
          .from('credits')
          .select('*, customer:customers(name), store:stores(store_name)')
          .order('created_at', { ascending: false })
          .limit(50),
        supabaseClient
          .from('payments')
          .select('*, customer:customers(name), store:stores(store_name)')
          .order('payment_date', { ascending: false })
          .limit(50),
      ]);

      setCredits(credRes.data || []);
      setPayments(payRes.data || []);
    } catch (err) {
      toast.error('Error cargando cuentas', { description: err.message });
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
            <CreditCard className="h-6 w-6 text-amber-400" />
            Cuentas, Créditos & Abonos
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Seguimiento de cartera y pagos en Tenderito
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={tab === 'credits' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTab('credits')}
          >
            Créditos ({credits.length})
          </Button>
          <Button
            variant={tab === 'payments' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTab('payments')}
          >
            Abonos ({payments.length})
          </Button>
          <Button variant="outline" size="sm" onClick={fetchData} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {tab === 'credits' ? (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Concepto</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Tienda</th>
                  <th className="px-4 py-3">Monto</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {credits.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-white">{c.concept}</td>
                    <td className="px-4 py-3">{c.customer?.name || '—'}</td>
                    <td className="px-4 py-3 text-slate-400">{c.store?.store_name || '—'}</td>
                    <td className="px-4 py-3 font-bold text-white">{formatCurrency(c.amount)}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          c.status === 'paid' ? 'success' : c.status === 'partially_paid' ? 'default' : 'warning'
                        }
                        className="text-[10px]"
                      >
                        {c.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-400">{formatDate(c.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Tienda</th>
                  <th className="px-4 py-3">Abono</th>
                  <th className="px-4 py-3">Notas</th>
                  <th className="px-4 py-3">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-white">{p.customer?.name || '—'}</td>
                    <td className="px-4 py-3 text-slate-400">{p.store?.store_name || '—'}</td>
                    <td className="px-4 py-3 font-bold text-emerald-400">{formatCurrency(p.amount)}</td>
                    <td className="px-4 py-3 text-slate-400">{p.notes || '—'}</td>
                    <td className="px-4 py-3 text-slate-400">{formatDate(p.payment_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
