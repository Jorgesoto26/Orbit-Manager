import React, { useState, useEffect } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  Database,
  Search,
  RefreshCw,
  Plus,
  Trash2,
  Edit,
  Eye,
  Filter,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';

export default function DataExplorer() {
  const { activeProject, supabaseClient } = useProject();
  const [tableName, setTableName] = useState('organizaciones');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [viewModalOpen, setViewModalOpen] = useState(false);

  // Common tables preset for fast access
  const presetTables = [
    'organizaciones',
    'usuarios',
    'soporte_usuarios',
    'facturas',
    'pedidos',
    'comercios',
    'auditoria',
    'logs',
  ];

  const fetchTableData = async (targetTable = tableName) => {
    if (!supabaseClient) {
      toast.error('No hay conexión de Supabase activa');
      return;
    }

    setLoading(true);
    try {
      let query = supabaseClient.from(targetTable).select('*', { count: 'exact' });

      // Apply pagination
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;

      if (error) {
        toast.error(`Error consultando "${targetTable}"`, { description: error.message });
        setRecords([]);
      } else {
        setRecords(data || []);
      }
    } catch (err) {
      toast.error('Excepción al consultar tabla', { description: err.message });
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeProject && supabaseClient) {
      fetchTableData(tableName);
    }
  }, [tableName, page, activeProject?.id]);

  const handleDeleteRow = async (id) => {
    if (!window.confirm(`¿Confirmas eliminar el registro ID ${id}?`)) return;
    try {
      const { error } = await supabaseClient.from(tableName).delete().eq('id', id);
      if (error) {
        toast.error('Error al eliminar', { description: error.message });
      } else {
        toast.success('Fila eliminada con éxito');
        fetchTableData(tableName);
      }
    } catch (err) {
      toast.error('Fallo en eliminación');
    }
  };

  // Inspect columns from first record
  const columns = records.length > 0 ? Object.keys(records[0]) : [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER & TABLE SELECTOR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Database className="h-6 w-6 text-indigo-400" />
            Explorador Universal de Datos
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspecciona cualquier tabla de la base de datos de {activeProject?.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Preset table chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-md py-1">
            {presetTables.map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTableName(t);
                  setPage(1);
                }}
                className={`text-xs px-2.5 py-1 rounded-lg font-mono transition-colors whitespace-nowrap cursor-pointer ${
                  tableName === t
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Input
              placeholder="Otra tabla..."
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              className="w-36 h-8 text-xs font-mono"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchTableData(tableName)}
              loading={loading}
              className="h-8"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* TABLE CARD */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            <Badge variant="cyan" className="font-mono text-xs">
              table: {tableName}
            </Badge>
            <span className="text-xs text-slate-400">
              {records.length} registros cargados (Página {page})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage(page - 1)}
              className="h-8 w-8 p-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs font-mono text-slate-400">{page}</span>
            <Button
              variant="ghost"
              size="sm"
              disabled={records.length < pageSize || loading}
              onClick={() => setPage(page + 1)}
              className="h-8 w-8 p-0"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          {records.length === 0 ? (
            <div className="text-center py-16 px-4">
              <Database className="h-10 w-10 text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-300">No se encontraron registros</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Verifica que la tabla exista en el Supabase de {activeProject?.name} y que las credenciales tengan permisos de lectura.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/60 border-y border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Acciones</th>
                  {columns.slice(0, 7).map((col) => (
                    <th key={col} className="px-4 py-3 truncate max-w-[150px]">
                      {col}
                    </th>
                  ))}
                  {columns.length > 7 && (
                    <th className="px-4 py-3 text-slate-500">+{columns.length - 7} cols</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {records.map((row, idx) => (
                  <tr key={row.id || idx} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setSelectedRecord(row);
                            setViewModalOpen(true);
                          }}
                          className="p-1 rounded-md text-slate-400 hover:text-indigo-400 hover:bg-slate-800 transition-colors"
                          title="Ver detalle JSON"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {row.id && (
                          <button
                            onClick={() => handleDeleteRow(row.id)}
                            className="p-1 rounded-md text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"
                            title="Eliminar fila"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                    {columns.slice(0, 7).map((col) => {
                      const val = row[col];
                      const displayVal =
                        typeof val === 'object' && val !== null
                          ? JSON.stringify(val)
                          : String(val ?? '—');
                      return (
                        <td
                          key={col}
                          className="px-4 py-2.5 font-mono text-[11px] truncate max-w-[180px]"
                          title={displayVal}
                        >
                          {displayVal}
                        </td>
                      );
                    })}
                    {columns.length > 7 && <td className="px-4 py-2.5 text-slate-600">...</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* RECORD INSPECTION MODAL */}
      <Modal
        isOpen={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title={`Detalle de Registro (${tableName})`}
        description="Datos completos en formato clave-valor"
        maxWidth="max-w-2xl"
      >
        {selectedRecord && (
          <div className="space-y-4">
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs overflow-x-auto max-h-[60vh] text-emerald-400">
              <pre>{JSON.stringify(selectedRecord, null, 2)}</pre>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setViewModalOpen(false)}>
                Cerrar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
