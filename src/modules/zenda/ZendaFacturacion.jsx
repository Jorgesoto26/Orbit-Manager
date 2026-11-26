import React, { useState, useEffect } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Receipt, RefreshCw, CheckCircle2, XCircle } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { toast } from 'sonner';

export default function ZendaFacturacion() {
  const { supabaseClient } = useProject();
  const [facturas, setFacturas] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchFacturacion = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const { data, error } = await supabaseClient
        .from('facturas_organizaciones')
        .select('*, organizacion:organizaciones(nombre)')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        const { data: altData } = await supabaseClient
          .from('facturas')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50);
        setFacturas(altData || []);
      } else {
        setFacturas(data || []);
      }
    } catch (err) {
      toast.error('Error cargando facturación', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFacturacion();
  }, [supabaseClient]);

  const aprobarPago = async (factura, estado) => {
    try {
      const { error } = await supabaseClient
        .from('facturas_organizaciones')
        .update({ estado, fecha_pago: estado === 'pagada' ? new Date().toISOString() : null })
        .eq('id', factura.id);
      if (error) throw error;
      toast.success(`Factura marcada como ${estado}`);
      fetchFacturacion();
    } catch (err) {
      toast.error('Error actualizando factura', { description: err.message });
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Receipt className="h-6 w-6 text-emerald-400" />
            Facturación & Aprobaciones Zenda
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Control de comprobantes y estados de pago de organizaciones
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={fetchFacturacion} loading={loading} className="gap-2">
          <RefreshCw className="h-3.5 w-3.5" />
          Actualizar
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {facturas.length === 0 ? (
          <Card className="col-span-full p-10 text-center text-xs text-slate-400">
            No se encontraron facturas registradas.
          </Card>
        ) : (
          facturas.map((fac) => (
            <Card key={fac.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm">
                      {fac.organizacion?.nombre || fac.organizacion_id || 'Organización'}
                    </CardTitle>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                      {fac.numero_factura || fac.id.slice(0, 8)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      fac.estado === 'pagada'
                        ? 'success'
                        : fac.estado === 'pendiente_aprobacion'
                        ? 'warning'
                        : 'secondary'
                    }
                    className="text-[10px]"
                  >
                    {fac.estado || 'pendiente'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Monto</span>
                  <span className="font-bold text-white text-sm">
                    {formatCurrency(fac.monto_total || fac.monto || 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Fecha</span>
                  <span>{formatDate(fac.created_at)}</span>
                </div>

                {fac.estado !== 'pagada' && (
                  <div className="flex gap-2 pt-2 border-t border-slate-800">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1 h-8 text-xs gap-1"
                      onClick={() => aprobarPago(fac, 'pagada')}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Aprobar Pago
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-red-400"
                      onClick={() => aprobarPago(fac, 'rechazada')}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
