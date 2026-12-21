import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import {
  UserCheck,
  Search,
  RefreshCw,
  ShieldCheck,
  ArrowLeft,
  Store,
  Phone,
  FileText,
  Calendar,
  ArrowRight,
  CreditCard,
  Receipt,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Edit,
  Mail,
} from 'lucide-react';
import { formatDate, formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import { auditCustomerPaymentHabit, buildWhatsAppUrl } from './tenderitoRatingEngine';
import { updateAuthUserEmail } from './tenderitoHelpers';

export default function TenderitoClientes() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { supabaseClient, activeProject } = useProject();

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Ficha detallada del cliente
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [customerHistory, setCustomerHistory] = useState(null);
  const [movTypeFilter, setMovTypeFilter] = useState('all'); // 'all' | 'credit' | 'payment'
  const [movStoreFilter, setMovStoreFilter] = useState('all');

  // Modal de edición de cliente
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [customerForm, setCustomerForm] = useState({
    name: '',
    document_type: 'CC',
    document_number: '',
    phone: '',
    email: '',
    notes: '',
  });

  const openEditCustomerModal = (customer) => {
    if (!customer) return;
    setEditingCustomer(customer);
    setCustomerForm({
      name: customer.name || '',
      document_type: customer.document_type || 'CC',
      document_number: customer.document_number || '',
      phone: customer.phone || '',
      email: customer.email || '',
      notes: customer.notes || '',
    });
    setEditModalOpen(true);
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    if (!editingCustomer || !supabaseClient) return;

    const cleanName = customerForm.name.trim();
    const cleanDocType = customerForm.document_type.trim();
    const cleanDocNum = customerForm.document_number.trim();
    const cleanPhone = customerForm.phone.trim() || null;
    const cleanEmail = customerForm.email.trim() || null;
    const cleanNotes = customerForm.notes.trim() || null;

    if (!cleanName) {
      toast.error('El nombre del cliente es obligatorio');
      return;
    }
    if (!cleanDocNum) {
      toast.error('El número de documento es obligatorio');
      return;
    }

    setSavingCustomer(true);
    try {
      const updatePayload = {
        name: cleanName,
        document_type: cleanDocType,
        document_number: cleanDocNum,
        phone: cleanPhone,
        email: cleanEmail,
        notes: cleanNotes,
      };

      const { error } = await supabaseClient
        .from('customers')
        .update(updatePayload)
        .eq('id', editingCustomer.id);

      if (error) {
        if (
          error.code === '23505' ||
          error.message?.includes('duplicate key') ||
          error.message?.includes('customers_identity_uidx')
        ) {
          throw new Error('Ya existe otro cliente registrado con este tipo y número de documento.');
        }
        throw error;
      }

      // Si el cliente tiene una cuenta de inicio de sesión Auth (user_id) y el correo cambió
      const oldEmail = (editingCustomer.email || '').trim().toLowerCase();
      if (cleanEmail && cleanEmail !== oldEmail && editingCustomer.user_id) {
        try {
          await updateAuthUserEmail({
            supabaseClient,
            activeProject,
            userId: editingCustomer.user_id,
            newEmail: cleanEmail,
          });
          toast.success(`Cliente y cuenta de acceso actualizados a: ${cleanEmail}`);
        } catch (authErr) {
          toast.warning('Datos de cliente guardados, pero el correo de Auth no se pudo sincronizar', {
            description: authErr.message,
          });
        }
      } else {
        toast.success('Información del cliente actualizada con éxito');
      }

      setEditModalOpen(false);

      // Actualizar en la lista general de clientes
      setCustomers((prev) =>
        prev.map((c) => (c.id === editingCustomer.id ? { ...c, ...updatePayload } : c))
      );

      // Si el cliente editado es el que está abierto en la vista de detalle
      if (selectedCustomer?.id === editingCustomer.id) {
        setSelectedCustomer((prev) => ({ ...prev, ...updatePayload }));
        setCustomerHistory((prev) =>
          prev
            ? {
                ...prev,
                customer: { ...(prev.customer || {}), ...updatePayload },
              }
            : null
        );
      }
    } catch (err) {
      toast.error('Error al actualizar cliente', { description: err.message });
    } finally {
      setSavingCustomer(false);
    }
  };

  const fetchCustomers = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const { data, error } = await supabaseClient
        .from('customers')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) throw error;
      setCustomers(data || []);
    } catch (err) {
      toast.error('Error cargando clientes', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [supabaseClient]);

  const loadCustomerDetail = async (customerOrId, updateUrl = true) => {
    if (!supabaseClient || !customerOrId) return;

    setDetailLoading(true);
    setMovTypeFilter('all');
    setMovStoreFilter('all');

    try {
      let custObj = typeof customerOrId === 'object' ? customerOrId : null;
      if (!custObj) {
        const { data, error } = await supabaseClient
          .from('customers')
          .select('*')
          .eq('id', customerOrId)
          .maybeSingle();
        if (error) throw error;
        custObj = data;
      }

      if (!custObj) {
        toast.error('Cliente no encontrado');
        return;
      }

      setSelectedCustomer(custObj);
      if (updateUrl) {
        setSearchParams({ id: custObj.id });
      }

      // Buscar todas las filas de cliente que compartan la misma cédula (por si hay registros por tienda)
      let customerIds = [custObj.id];
      if (custObj.document_number) {
        const { data: sameDocRows } = await supabaseClient
          .from('customers')
          .select('id')
          .eq('document_number', custObj.document_number);
        if (sameDocRows && sameDocRows.length > 0) {
          customerIds = [...new Set(sameDocRows.map((r) => r.id))];
        }
      }

      const [csRes, credRes, payRes] = await Promise.all([
        supabaseClient
          .from('customer_stores')
          .select('*, stores(id, store_name, phone, address)')
          .in('customer_id', customerIds),
        supabaseClient
          .from('credits')
          .select('*')
          .in('customer_id', customerIds)
          .order('created_at', { ascending: false }),
        supabaseClient
          .from('payments')
          .select('*')
          .in('customer_id', customerIds)
          .order('payment_date', { ascending: false }),
      ]);

      let csRows = csRes.data || [];
      if (csRes.error) {
        const plainCs = await supabaseClient
          .from('customer_stores')
          .select('*')
          .in('customer_id', customerIds);
        csRows = plainCs.data || [];
      }

      const missingStoreIds = csRows
        .filter((cs) => !cs.stores?.store_name && cs.store_id)
        .map((cs) => cs.store_id);
      const storeInfoById = new Map();
      if (missingStoreIds.length > 0) {
        const { data: stRows } = await supabaseClient
          .from('stores')
          .select('id, store_name, phone, address')
          .in('id', [...new Set(missingStoreIds)]);
        (stRows || []).forEach((st) => storeInfoById.set(st.id, st));
      }

      const credits = credRes.data || [];
      const payments = payRes.data || [];

      const activeCredits = credits.filter(
        (c) => c.status !== 'cancelled' && c.status !== 'anulado',
      );
      const activePayments = payments.filter(
        (p) => p.status !== 'cancelled' && p.status !== 'anulado',
      );

      const dedupStores = new Map();
      csRows.forEach((cs) => {
        const key = String(cs.store_id);
        const stInfo = cs.stores || storeInfoById.get(cs.store_id) || {};
        const storeCredits = activeCredits.filter((c) => String(c.store_id) === key);
        const storePayments = activePayments.filter((p) => String(p.store_id) === key);

        const totalCredited = storeCredits.reduce((s, c) => s + Number(c.amount || 0), 0);
        const totalPaid = storePayments.reduce((s, p) => s + Number(p.amount || 0), 0);

        const lastCreditAt = storeCredits[0]?.created_at || null;
        const lastPayAt = storePayments[0]?.payment_date || storePayments[0]?.created_at || null;
        const lastMovement =
          lastCreditAt && lastPayAt
            ? new Date(lastCreditAt) > new Date(lastPayAt)
              ? lastCreditAt
              : lastPayAt
            : lastCreditAt || lastPayAt;

        if (!dedupStores.has(key)) {
          dedupStores.set(key, {
            store_id: cs.store_id,
            store_name: stInfo.store_name || 'Tienda',
            store_phone: stInfo.phone || '',
            store_address: stInfo.address || '',
            current_balance: Number(cs.current_balance || 0),
            credit_limit: Number(cs.credit_limit || 0),
            alias: cs.alias || '',
            active: cs.active !== false,
            joined_at: cs.joined_at,
            total_credited: totalCredited,
            total_paid: totalPaid,
            credits_count: storeCredits.length,
            payments_count: storePayments.length,
            last_movement: lastMovement,
          });
        }
      });

      setCustomerHistory({
        stores: Array.from(dedupStores.values()).sort(
          (a, b) => b.current_balance - a.current_balance,
        ),
        credits,
        payments,
      });
    } catch (err) {
      toast.error('Error cargando ficha del cliente', { description: err.message });
    } finally {
      setDetailLoading(false);
    }
  };

  const closeCustomerDetail = () => {
    setSelectedCustomer(null);
    setCustomerHistory(null);
    setSearchParams({});
  };

  useEffect(() => {
    const idParam = searchParams.get('id');
    const docParam = searchParams.get('doc');
    if (!supabaseClient) return;

    if (idParam && selectedCustomer?.id !== idParam) {
      loadCustomerDetail(idParam, false);
    } else if (docParam && selectedCustomer?.document_number !== docParam) {
      const found = customers.find((c) => c.document_number === docParam);
      if (found) {
        loadCustomerDetail(found, false);
      } else {
        supabaseClient
          .from('customers')
          .select('*')
          .eq('document_number', docParam)
          .limit(1)
          .maybeSingle()
          .then(({ data }) => {
            if (data) loadCustomerDetail(data, false);
          });
      }
    }
  }, [searchParams, supabaseClient, customers]);

  const audit = useMemo(() => {
    if (!customerHistory) return null;
    return auditCustomerPaymentHabit(
      customerHistory.stores,
      customerHistory.credits,
      customerHistory.payments,
    );
  }, [customerHistory]);

  const combinedMovements = useMemo(() => {
    if (!customerHistory) return [];
    const storeNameMap = new Map(
      (customerHistory.stores || []).map((s) => [String(s.store_id), s.store_name]),
    );

    const creditRows = (customerHistory.credits || []).map((c) => ({
      id: `c-${c.id}`,
      kind: 'credit',
      store_id: c.store_id,
      store_name: storeNameMap.get(String(c.store_id)) || 'Tienda',
      date: c.created_at,
      concept: c.concept || c.description || 'Fiado registrado',
      amount: Number(c.amount || 0),
      due_date: c.due_date,
      status: c.status,
    }));

    const paymentRows = (customerHistory.payments || []).map((p) => ({
      id: `p-${p.id}`,
      kind: 'payment',
      store_id: p.store_id,
      store_name: storeNameMap.get(String(p.store_id)) || 'Tienda',
      date: p.payment_date || p.created_at,
      concept: p.payment_method ? `Abono (${p.payment_method})` : 'Abono registrado',
      amount: Number(p.amount || 0),
      due_date: null,
      status: p.status || 'completed',
    }));

    return [...creditRows, ...paymentRows]
      .filter((m) => {
        if (movTypeFilter !== 'all' && m.kind !== movTypeFilter) return false;
        if (movStoreFilter !== 'all' && String(m.store_id) !== movStoreFilter) return false;
        return true;
      })
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [customerHistory, movTypeFilter, movStoreFilter]);

  const filtered = customers.filter((c) => {
    const t = searchTerm.toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(t) ||
      (c.document_number || '').toLowerCase().includes(t) ||
      (c.phone || '').toLowerCase().includes(t)
    );
  });

  const waUrl = selectedCustomer?.phone
    ? buildWhatsAppUrl(selectedCustomer.phone, `Hola ${selectedCustomer.name}, te saludamos de Tenderito.`)
    : null;

  return (
    <>
      {selectedCustomer ? (
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Encabezado */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-start gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={closeCustomerDetail}
              className="h-9 px-3 shrink-0">
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Clientes
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  {selectedCustomer.name}
                </h1>
                {audit && (
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${audit.tierStyle.badgeClass}`}>
                    {audit.label} {audit.score !== null ? `· ${audit.score}/100` : ''}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1">
                <span className="flex items-center gap-1 font-mono">
                  <FileText className="h-3.5 w-3.5 text-slate-500" />
                  {selectedCustomer.document_type} {selectedCustomer.document_number}
                </span>
                <span className="flex items-center gap-1 font-mono">
                  <Phone className="h-3.5 w-3.5 text-slate-500" />
                  {selectedCustomer.phone || 'Sin teléfono'}
                </span>
                {selectedCustomer.email && (
                  <span className="flex items-center gap-1 font-mono text-emerald-400">
                    <Mail className="h-3.5 w-3.5 text-emerald-500" />
                    {selectedCustomer.email}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-500" />
                  Registrado: {formatDate(selectedCustomer.created_at)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadCustomerDetail(selectedCustomer, false)}
              loading={detailLoading}
              className="h-9">
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Actualizar
            </Button>
            <Button
              size="sm"
              onClick={() => openEditCustomerModal(selectedCustomer)}
              className="h-9 bg-cyan-600 hover:bg-cyan-500 text-white font-medium">
              <Edit className="h-3.5 w-3.5 mr-1.5" />
              Editar Datos
            </Button>
            {waUrl && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(waUrl, '_blank', 'noopener,noreferrer')}
                className="h-9 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10">
                <WhatsAppIcon className="h-3.5 w-3.5 mr-1.5 fill-current" />
                WhatsApp
              </Button>
            )}
            {selectedCustomer.document_number && (
              <Button
                size="sm"
                onClick={() =>
                  navigate(`/tenderito/rating?doc=${encodeURIComponent(selectedCustomer.document_number)}`)
                }
                className="h-9 bg-orange-600 hover:bg-orange-500 text-white">
                <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
                Explicar Rating
              </Button>
            )}
          </div>
        </div>

        {detailLoading && !customerHistory ? (
          <div className="py-16 text-center text-xs text-slate-400">
            Cargando deudas y movimientos del cliente...
          </div>
        ) : (
          <>
            {/* KPIs globales del cliente */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card className="bg-slate-900/60 border-slate-800">
                <CardContent className="p-4">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Deuda Total Actual</div>
                  <div
                    className={`text-2xl font-black mt-1 ${
                      (audit?.metrics.totalBalance || 0) > 0 ? 'text-amber-300' : 'text-emerald-400'
                    }`}>
                    {formatCurrency(audit?.metrics.totalBalance || 0)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    En {customerHistory?.stores?.length || 0} tienda
                    {(customerHistory?.stores?.length || 0) === 1 ? '' : 's'}
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-slate-900/60 border-slate-800">
                <CardContent className="p-4">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Total Fiado Histórico</div>
                  <div className="text-2xl font-black text-white mt-1">
                    {formatCurrency(audit?.metrics.totalCreditsAmount || 0)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {audit?.metrics.creditsCount || 0} fiados registrados
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-slate-900/60 border-slate-800">
                <CardContent className="p-4">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Total Abonado</div>
                  <div className="text-2xl font-black text-emerald-400 mt-1">
                    {formatCurrency(audit?.metrics.totalPaymentsAmount || 0)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {audit?.metrics.paymentsCount || 0} abonos ({audit?.metrics.paymentPercentage || 0}%)
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-slate-900/60 border-slate-800">
                <CardContent className="p-4">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Estado de Atrasos</div>
                  <div
                    className={`text-xl font-black mt-1 ${
                      (audit?.metrics.overdueCount || 0) > 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}>
                    {(audit?.metrics.overdueCount || 0) > 0
                      ? `${audit.metrics.overdueCount} vencido${audit.metrics.overdueCount === 1 ? '' : 's'}`
                      : 'Al día'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {(audit?.metrics.overdueCount || 0) > 0
                      ? `${formatCurrency(audit.metrics.overdueBalance)} · máx ${audit.metrics.maxOverdueDays}d`
                      : selectedCustomer.user_id
                      ? 'App cliente activada'
                      : 'Sin app vinculada'}
                  </div>
                </CardContent>
              </Card>
            </div>

            {selectedCustomer.notes && (
              <Card className="bg-slate-900/50 border-slate-800">
                <CardContent className="p-3.5 text-xs text-slate-300">
                  <span className="font-bold text-slate-400 uppercase text-[10px] mr-2">Notas:</span>
                  {selectedCustomer.notes}
                </CardContent>
              </Card>
            )}

            {/* Desglose: Cuánto debe a cada tienda */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-white flex items-center gap-2">
                  <Store className="h-4 w-4 text-emerald-400" />
                  ¿Cuánto debe a cada tienda? ({customerHistory?.stores?.length || 0})
                </h2>
              </div>

              {!customerHistory?.stores?.length ? (
                <Card className="border-slate-800 bg-slate-900/50">
                  <CardContent className="py-8 text-center text-xs text-slate-500">
                    Este cliente aún no está vinculado a ninguna tienda.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {customerHistory.stores.map((st) => {
                    const usagePct =
                      st.credit_limit > 0
                        ? Math.min(100, Math.round((st.current_balance / st.credit_limit) * 100))
                        : 0;

                    return (
                      <Card
                        key={st.store_id}
                        className={`border-slate-800 bg-slate-900/60 ${
                          st.current_balance > 0 ? 'border-l-4 border-l-amber-400' : 'border-l-4 border-l-emerald-500'
                        }`}>
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <CardTitle className="text-base truncate">{st.store_name}</CardTitle>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                {st.alias ? `Alias: "${st.alias}" · ` : ''}
                                {st.store_phone || 'Sin teléfono'}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-[10px] uppercase font-bold text-slate-400">Debe hoy</div>
                              <div
                                className={`text-xl font-black font-mono ${
                                  st.current_balance > 0 ? 'text-amber-300' : 'text-emerald-400'
                                }`}>
                                {formatCurrency(st.current_balance)}
                              </div>
                            </div>
                          </div>
                        </CardHeader>

                        <CardContent className="space-y-3 text-xs">
                          {/* Barra de cupo si tiene límite */}
                          {st.credit_limit > 0 ? (
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-slate-400">
                                  Cupo asignado: <span className="text-slate-200 font-semibold">{formatCurrency(st.credit_limit)}</span>
                                </span>
                                <span className={usagePct >= 90 ? 'text-rose-400 font-bold' : 'text-slate-300'}>
                                  {usagePct}% usado
                                </span>
                              </div>
                              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${usagePct}%`,
                                    backgroundColor: usagePct >= 90 ? '#ef4444' : '#f59e0b',
                                  }}
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500 flex items-center gap-1">
                              <CreditCard className="h-3 w-3" />
                              Cupo: Sin límite asignado
                            </div>
                          )}

                          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/70 text-[11px]">
                            <div>
                              <div className="text-slate-500">Fiado aquí</div>
                              <div className="font-bold text-slate-200 font-mono">
                                {formatCurrency(st.total_credited)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Abonado aquí</div>
                              <div className="font-bold text-emerald-400 font-mono">
                                {formatCurrency(st.total_paid)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Último mov.</div>
                              <div className="font-semibold text-slate-300">
                                {st.last_movement ? formatDate(st.last_movement) : '—'}
                              </div>
                            </div>
                          </div>

                          <div className="flex justify-between items-center pt-2 border-t border-slate-800/70">
                            <span className="text-[11px] text-slate-500">
                              {st.credits_count} fiados · {st.payments_count} abonos
                            </span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => navigate(`/tenderito/tenderos?storeId=${encodeURIComponent(st.store_id)}`)}
                              className="h-7 px-2.5 text-[11px] text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10">
                              Ir a la tienda
                              <ArrowRight className="h-3 w-3 ml-1" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Historial completo de movimientos del cliente */}
            <Card className="border-slate-800 bg-slate-900/60">
              <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-cyan-400" />
                  Movimientos del Cliente ({combinedMovements.length})
                </h3>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex rounded-lg bg-slate-950 p-0.5 border border-slate-800 text-[11px]">
                    {[
                      { key: 'all', label: 'Todos' },
                      { key: 'credit', label: 'Fiados' },
                      { key: 'payment', label: 'Abonos' },
                    ].map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setMovTypeFilter(t.key)}
                        className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                          movTypeFilter === t.key
                            ? 'bg-cyan-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}>
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {(customerHistory?.stores?.length || 0) > 1 && (
                    <select
                      value={movStoreFilter}
                      onChange={(e) => setMovStoreFilter(e.target.value)}
                      className="h-8 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 px-2.5">
                      <option value="all">Todas las tiendas</option>
                      {customerHistory.stores.map((s) => (
                        <option key={s.store_id} value={String(s.store_id)}>
                          {s.store_name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <CardContent className="p-0 overflow-x-auto">
                {combinedMovements.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    No hay movimientos para mostrar con este filtro.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                      <tr>
                        <th className="px-4 py-2.5">Fecha</th>
                        <th className="px-4 py-2.5">Tienda</th>
                        <th className="px-4 py-2.5">Tipo</th>
                        <th className="px-4 py-2.5">Concepto / Método</th>
                        <th className="px-4 py-2.5">Límite</th>
                        <th className="px-4 py-2.5">Monto</th>
                        <th className="px-4 py-2.5">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {combinedMovements.slice(0, 100).map((m) => {
                        const isCancelled = m.status === 'cancelled' || m.status === 'anulado';
                        return (
                          <tr key={m.id} className="hover:bg-slate-800/30">
                            <td className="px-4 py-2.5 whitespace-nowrap text-slate-400">
                              {formatDate(m.date)}
                            </td>
                            <td className="px-4 py-2.5 font-medium text-slate-200">{m.store_name}</td>
                            <td className="px-4 py-2.5">
                              <Badge
                                variant={m.kind === 'payment' ? 'success' : 'default'}
                                className="text-[10px]">
                                {m.kind === 'payment' ? 'Abono' : 'Fiado'}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5 text-white max-w-[220px] truncate">
                              {m.concept}
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap text-slate-400">
                              {m.due_date ? formatDate(m.due_date) : '—'}
                            </td>
                            <td
                              className={`px-4 py-2.5 font-mono font-bold ${
                                isCancelled
                                  ? 'line-through text-slate-500'
                                  : m.kind === 'payment'
                                  ? 'text-emerald-400'
                                  : 'text-amber-300'
                              }`}>
                              {m.kind === 'payment' ? '+' : ''}
                              {formatCurrency(m.amount)}
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap">
                              {isCancelled ? (
                                <span className="text-[11px] text-slate-500">Anulado</span>
                              ) : m.kind === 'payment' || m.status === 'paid' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {m.kind === 'payment' ? 'Aplicado' : 'Pagado'}
                                </span>
                              ) : m.status === 'overdue' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  Vencido
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400">
                                  <Clock className="h-3.5 w-3.5" />
                                  Pendiente
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
      ) : (
      <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <UserCheck className="h-6 w-6 text-cyan-400" />
            Clientes Tenderito
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {customers.length} clientes registrados · Haz clic en un cliente para ver cuánto debe a cada tienda
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Buscar nombre o documento..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 w-56 h-9 text-xs"
            />
          </div>
          <Button variant="outline" size="sm" onClick={fetchCustomers} loading={loading} className="h-9">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Documento</th>
                <th className="px-4 py-3">Teléfono</th>
                <th className="px-4 py-3">Registro</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filtered.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => loadCustomerDetail(c)}
                  className="hover:bg-slate-800/40 cursor-pointer transition-colors">
                  <td className="px-4 py-3 font-medium text-white">
                    <div>{c.name}</div>
                    {c.email && (
                      <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                        <Mail className="h-3 w-3 text-slate-500" />
                        {c.email}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    <Badge variant="secondary" className="text-[10px] mr-1.5">{c.document_type}</Badge>
                    {c.document_number}
                  </td>
                  <td className="px-4 py-3 text-slate-400">{c.phone || '—'}</td>
                  <td className="px-4 py-3 text-slate-400">{formatDate(c.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          loadCustomerDetail(c);
                        }}
                        className="h-7 px-2.5 text-[11px] inline-flex items-center gap-1 text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/10">
                        Ver ficha
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditCustomerModal(c);
                        }}
                        className="h-7 px-2 text-[11px] inline-flex items-center gap-1 text-slate-300 border-slate-700 hover:bg-slate-800">
                        <Edit className="h-3 w-3 text-cyan-400" />
                        Editar
                      </Button>
                      {c.document_number && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/tenderito/rating?doc=${encodeURIComponent(c.document_number)}`);
                          }}
                          className="h-7 px-2.5 text-[11px] inline-flex items-center gap-1 text-orange-300 border-orange-500/30 hover:bg-orange-500/10">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Rating
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      </div>
      )}

      {/* Modal de Edición de Cliente */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={`Editar Cliente: ${editingCustomer?.name || ''}`}
        description="Modifica los datos personales, documento de identidad y vías de contacto del cliente"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          <div>
            <label htmlFor="cust-name" className="text-xs font-semibold text-slate-300 block mb-1">
              Nombre Completo <span className="text-rose-400">*</span>
            </label>
            <Input
              id="cust-name"
              value={customerForm.name}
              onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
              placeholder="ej. Juan David Perez"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="cust-doctype" className="text-xs font-semibold text-slate-300 block mb-1">
                Tipo Doc.
              </label>
              <select
                id="cust-doctype"
                value={customerForm.document_type}
                onChange={(e) => setCustomerForm({ ...customerForm, document_type: e.target.value })}
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-xs text-white"
              >
                <option value="CC">Cédula (CC)</option>
                <option value="CE">Cédula Ext. (CE)</option>
                <option value="TI">Tarj. Identidad (TI)</option>
                <option value="NIT">NIT</option>
                <option value="PAS">Pasaporte</option>
                <option value="OTRO">Otro</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="cust-docnum" className="text-xs font-semibold text-slate-300 block mb-1">
                Número de Documento <span className="text-rose-400">*</span>
              </label>
              <Input
                id="cust-docnum"
                value={customerForm.document_number}
                onChange={(e) => setCustomerForm({ ...customerForm, document_number: e.target.value })}
                placeholder="ej. 1053835988"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cust-phone" className="text-xs font-semibold text-slate-300 block mb-1">
                Teléfono Celular
              </label>
              <Input
                id="cust-phone"
                value={customerForm.phone}
                onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
                placeholder="ej. 3108315273"
              />
            </div>
            <div>
              <label htmlFor="cust-email" className="text-xs font-semibold text-slate-300 block mb-1">
                Correo Electrónico {editingCustomer?.user_id && <span className="text-[10px] text-cyan-400 font-normal">(Login de Acceso)</span>}
              </label>
              <Input
                id="cust-email"
                type="email"
                value={customerForm.email}
                onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })}
                placeholder="ej. cliente@correo.com"
              />
              {editingCustomer?.user_id && (
                <p className="text-[10px] text-slate-400 mt-1">
                  Cliente con cuenta de usuario vinculada. Al cambiarlo se actualizará su correo de inicio de sesión.
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="cust-notes" className="text-xs font-semibold text-slate-300 block mb-1">
              Notas u Observaciones
            </label>
            <textarea
              id="cust-notes"
              rows={3}
              value={customerForm.notes}
              onChange={(e) => setCustomerForm({ ...customerForm, notes: e.target.value })}
              placeholder="Notas internas sobre el cliente..."
              className="w-full p-3 rounded-xl border border-slate-800 bg-slate-950 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={savingCustomer}
              className="bg-cyan-600 hover:bg-cyan-500">
              Guardar Cambios
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
