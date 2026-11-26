import React, { useState } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Terminal, Play, RotateCcw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

export default function SqlConsole() {
  const { activeProject, supabaseClient } = useProject();
  const [rpcName, setRpcName] = useState('');
  const [rpcParams, setRpcParams] = useState('{}');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);

  const handleRunRpc = async (e) => {
    e.preventDefault();
    if (!supabaseClient) {
      toast.error('Sin conexión a Supabase');
      return;
    }
    if (!rpcName.trim()) {
      toast.error('Ingresa el nombre del RPC o Stored Procedure');
      return;
    }

    setRunning(true);
    setResult(null);
    try {
      let parsedParams = {};
      if (rpcParams.trim()) {
        try {
          parsedParams = JSON.parse(rpcParams);
        } catch {
          toast.error('Los parámetros deben ser un JSON válido');
          setRunning(false);
          return;
        }
      }

      const { data, error } = await supabaseClient.rpc(rpcName.trim(), parsedParams);

      if (error) {
        setResult({ success: false, error: error.message, details: error.details });
        toast.error('Error al ejecutar RPC', { description: error.message });
      } else {
        setResult({ success: true, data });
        toast.success(`RPC "${rpcName}" ejecutado con éxito`);
      }
    } catch (err) {
      setResult({ success: false, error: err.message });
      toast.error('Excepción al ejecutar');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* HEADER */}
      <div className="pb-4 border-b border-slate-800">
        <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <Terminal className="h-6 w-6 text-violet-400" />
          Consola RPC & Procedimientos
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Ejecuta procedimientos almacenados en la base de datos de {activeProject?.name}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold text-white">Llamada a Función Remota (RPC)</CardTitle>
          <CardDescription>
            Invoca funciones PostgreSQL declaradas en el schema público de tu proyecto
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleRunRpc} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Nombre de la Función (RPC)
              </label>
              <input
                type="text"
                placeholder="ej. get_dashboard_summary o clean_expired_tokens"
                value={rpcName}
                onChange={(e) => setRpcName(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-slate-800 bg-slate-950 font-mono text-xs text-violet-300 focus:outline-none focus:ring-2 focus:ring-violet-500"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Parámetros JSON <span className="text-slate-500 font-normal">(Vacío para sin argumentos)</span>
              </label>
              <textarea
                rows={3}
                placeholder='{ "limit_count": 10 }'
                value={rpcParams}
                onChange={(e) => setRpcParams(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-800 bg-slate-950 font-mono text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRpcName('');
                  setRpcParams('{}');
                  setResult(null);
                }}
              >
                Limpiar
              </Button>

              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={running}
                className="gap-2 font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                Ejecutar RPC
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* OUTPUT RESULT */}
      {result && (
        <Card className="border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold text-slate-300">Resultado de la Ejecución</span>
            {result.success ? (
              <Badge variant="success" className="text-[10px] gap-1">
                <CheckCircle2 className="h-3 w-3" /> Exitoso
              </Badge>
            ) : (
              <Badge variant="destructive" className="text-[10px] gap-1">
                <AlertCircle className="h-3 w-3" /> Error
              </Badge>
            )}
          </CardHeader>
          <CardContent className="font-mono text-xs">
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-slate-100 overflow-x-auto max-h-80">
              <pre>{JSON.stringify(result, null, 2)}</pre>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
