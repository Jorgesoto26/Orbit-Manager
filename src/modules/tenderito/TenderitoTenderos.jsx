import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { useProjectAuth } from '@/context/ProjectAuthContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  Store,
  Search,
  RefreshCw,
  Edit,
  Phone,
  Calendar,
  DollarSign,
  ArrowLeft,
  Users,
  MapPin,
  Megaphone,
  ArrowRight,
  CreditCard,
  Shield,
  Eye,
  Mail,
  Power,
  Trash2,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { formatDate, formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import {
  getTodayPlainDate,
  addMonthsToPlainDate,
  toPlainDateInput,
  plainDateToStartOfDayIso,
  plainDateToEndOfDayIso,
  updateAuthUserEmail,
  getDaysInactive,
  getInactivityMeta,
} from './tenderitoHelpers';

const PAYMENT_METHODS = [
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'nequi', label: 'Nequi' },
  { value: 'daviplata', label: 'Daviplata' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'otro', label: 'Otro' },
];

const STORE_STATUS_META = {
  active: { label: 'Activa', variant: 'success', textClass: 'text-emerald-400' },
  inactive: { label: 'Inactiva', variant: 'destructive', textClass: 'text-red-400' },
  expired: { label: 'Vencida', variant: 'warning', textClass: 'text-amber-400' },
  grace_period: { label: 'En Gracia', variant: 'warning', textClass: 'text-amber-400' },
  cancelled: { label: 'Cancelada', variant: 'secondary', textClass: 'text-slate-400' },
};

function getStoreStatusMeta(status) {
  const key = status || 'active';
  return STORE_STATUS_META[key] || { label: key, variant: 'secondary', textClass: 'text-amber-400' };
}

export default function TenderitoTenderos() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { supabaseClient, activeProject } = useProject();
  const { user } = useProjectAuth();
  const [stores, setStores] = useState([]);
  const [plans, setPlans] = useState([]);
  const [defaultMonths, setDefaultMonths] = useState(1);
  const [paymentsByStore, setPaymentsByStore] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [inactivityFilter, setInactivityFilter] = useState('all'); // 'all' | '3' | '7' | '30' | '180' | '365'
  const [editingStore, setEditingStore] = useState(null);
  const [initialOwnerEmail, setInitialOwnerEmail] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  // Inactivar / Reactivar tienda
  const [toggleStatusStore, setToggleStatusStore] = useState(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  // Eliminar tienda (solo si no tiene historial financiero)
  const [deleteTargetStore, setDeleteTargetStore] = useState(null);
  const [deleteCheckLoading, setDeleteCheckLoading] = useState(false);
  const [deleteCounts, setDeleteCounts] = useState(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [deleteOrphanOwner, setDeleteOrphanOwner] = useState(false);
  const [deletingStore, setDeletingStore] = useState(false);
  const [editTab, setEditTab] = useState('info'); // 'info' | 'plan'
  const [saving, setSaving] = useState(false);

  // Vista de detalle de tienda
  const [selectedStore, setSelectedStore] = useState(null);
  const [storeDetailLoading, setStoreDetailLoading] = useState(false);
  const [storeDetail, setStoreDetail] = useState(null);
  const [clientSearch, setClientSearch] = useState('');
  const [clientBalanceFilter, setClientBalanceFilter] = useState('all'); // 'all' | 'debt' | 'clear'

  const [amountManuallyEdited, setAmountManuallyEdited] = useState(false);
  const [formData, setFormData] = useState({
    store_name: '',
    merchant_name: '',
    phone: '',
    address: '',
    owner_email: '',
    subscription_plan: 'free',
    subscription_status: 'active',
    duration_type: '1_month',
    start_date: getTodayPlainDate(),
    end_date: '',
    amount_paid: '0',
    register_payment: true,
    payment_method: 'transferencia',
    notes: '',
  });

  const fetchStores = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const [storesRes, plansRes, cfgRes, payRes] = await Promise.all([
        supabaseClient
          .from('stores')
          .select('*, owner:profiles(merchant_name, phone)')
          .order('created_at', { ascending: false }),
        supabaseClient
          .from('subscription_plans')
          .select('*')
          .order('sort_order', { ascending: true }),
        supabaseClient
          .from('app_config')
          .select('key, value')
          .eq('key', 'default_subscription_months')
          .maybeSingle(),
        supabaseClient
          .from('subscription_payments')
          .select('store_id, amount_paid'),
      ]);

      if (storesRes.error) {
        const { data: fallback, error: fbErr } = await supabaseClient
          .from('stores')
          .select('*')
          .order('created_at', { ascending: false });
        if (fbErr) throw fbErr;
        setStores(fallback || []);
      } else {
        setStores(storesRes.data || []);
      }

      if (!plansRes.error && plansRes.data) {
        setPlans(plansRes.data);
      }

      if (!cfgRes.error && cfgRes.data?.value) {
        const parsed = parseInt(cfgRes.data.value, 10);
        setDefaultMonths(parsed === 3 ? 3 : 1);
      } else {
        setDefaultMonths(1);
      }

      if (!payRes.error && payRes.data) {
        const totals = {};
        for (const p of payRes.data) {
          totals[p.store_id] = (totals[p.store_id] || 0) + (Number(p.amount_paid) || 0);
        }
        setPaymentsByStore(totals);
      }
    } catch (err) {
      toast.error('Error cargando tenderos', { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, [supabaseClient]);

  const loadStoreDetail = async (store, updateUrl = true) => {
    if (!supabaseClient || !store) return;
    setSelectedStore(store);
    setClientSearch('');
    setClientBalanceFilter('all');
    if (updateUrl) {
      setSearchParams({ storeId: store.id });
    }

    setStoreDetailLoading(true);
    try {
      const [csRes, credRes, payRes, memRes, statusRes, ownerRes] = await Promise.all([
        supabaseClient
          .from('customer_stores')
          .select('*, customer:customers(*)')
          .eq('store_id', store.id)
          .order('current_balance', { ascending: false }),
        supabaseClient
          .from('credits')
          .select('id, customer_id, amount, status, due_date, created_at')
          .eq('store_id', store.id),
        supabaseClient
          .from('payments')
          .select('id, customer_id, amount, status, payment_date, created_at')
          .eq('store_id', store.id),
        supabaseClient
          .from('store_memberships')
          .select('*')
          .eq('store_id', store.id),
        supabaseClient
          .from('store_statuses')
          .select('*')
          .eq('store_id', store.id)
          .gte('expires_at', new Date().toISOString())
          .order('created_at', { ascending: false }),
        store.owner_id
          ? supabaseClient.from('profiles').select('*').eq('id', store.owner_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      let csRows = csRes.data || [];
      if (csRes.error) {
        const plainCs = await supabaseClient
          .from('customer_stores')
          .select('*')
          .eq('store_id', store.id);
        csRows = plainCs.data || [];
      }

      const missingCustomerIds = csRows
        .filter((cs) => !cs.customer && cs.customer_id)
        .map((cs) => cs.customer_id);
      const custById = new Map();
      if (missingCustomerIds.length > 0) {
        const { data: custRows } = await supabaseClient
          .from('customers')
          .select('*')
          .in('id', [...new Set(missingCustomerIds)]);
        (custRows || []).forEach((c) => custById.set(c.id, c));
      }

      const activeCredits = (credRes.data || []).filter(
        (c) => c.status !== 'cancelled' && c.status !== 'anulado',
      );
      const activePayments = (payRes.data || []).filter(
        (p) => p.status !== 'cancelled' && p.status !== 'anulado',
      );

      const creditsByCust = new Map();
      activeCredits.forEach((c) => {
        creditsByCust.set(c.customer_id, (creditsByCust.get(c.customer_id) || 0) + Number(c.amount || 0));
      });
      const paymentsByCust = new Map();
      activePayments.forEach((p) => {
        paymentsByCust.set(p.customer_id, (paymentsByCust.get(p.customer_id) || 0) + Number(p.amount || 0));
      });

      const customersList = csRows.map((cs) => {
        const c = cs.customer || custById.get(cs.customer_id) || {};
        return {
          customer_id: cs.customer_id,
          name: c.name || 'Cliente',
          document_type: c.document_type || 'CC',
          document_number: c.document_number || '',
          phone: c.phone || '',
          alias: cs.alias || '',
          credit_limit: Number(cs.credit_limit || 0),
          current_balance: Number(cs.current_balance || 0),
          total_credited: creditsByCust.get(cs.customer_id) || 0,
          total_paid: paymentsByCust.get(cs.customer_id) || 0,
          active: cs.active !== false,
          joined_at: cs.joined_at,
        };
      });

      const totalPortfolio = customersList.reduce((s, c) => s + c.current_balance, 0);
      const totalCredited = activeCredits.reduce((s, c) => s + Number(c.amount || 0), 0);
      const totalCollected = activePayments.reduce((s, p) => s + Number(p.amount || 0), 0);

      let ownerEmail = store.ownerEmail || null;
      if (!ownerEmail && store.owner_id) {
        try {
          const { data: authUsers } = await supabaseClient.rpc('orbit_list_auth_users', {
            p_search: store.owner_id,
            p_limit: 1,
          });
          if (authUsers && authUsers.length > 0) {
            ownerEmail = authUsers[0].email || null;
          }
        } catch (e) {
          console.warn('No se pudo obtener el correo de auth:', e);
        }
      }

      setStoreDetail({
        customers: customersList,
        totalPortfolio,
        totalCredited,
        totalCollected,
        creditsCount: activeCredits.length,
        paymentsCount: activePayments.length,
        memberships: memRes.data || [],
        statuses: statusRes.data || [],
        ownerProfile: ownerRes.data || store.owner || null,
        ownerEmail,
      });

      setSelectedStore((prev) => (prev ? { ...prev, ownerEmail } : store));
    } catch (err) {
      toast.error('Error cargando detalle de la tienda', { description: err.message });
    } finally {
      setStoreDetailLoading(false);
    }
  };

  const closeStoreDetail = () => {
    setSelectedStore(null);
    setStoreDetail(null);
    setSearchParams({});
  };

  useEffect(() => {
    const storeIdParam = searchParams.get('storeId');
    if (storeIdParam && stores.length > 0 && selectedStore?.id !== storeIdParam) {
      const found = stores.find((s) => String(s.id) === String(storeIdParam));
      if (found) {
        loadStoreDetail(found, false);
      }
    }
  }, [searchParams, stores]);

  const plansMap = useMemo(() => {
    const map = {};
    for (const p of plans) {
      map[p.id] = p;
    }
    return map;
  }, [plans]);

  const isLifetimePlan = (planId) =>
    planId === 'free' || plansMap[planId]?.billing_period === 'lifetime';

  const computeExpectedPrice = (planId, durationType) => {
    if (isLifetimePlan(planId)) return 0;
    const plan = plansMap[planId];
    const basePrice = Number(plan?.price) || 0;
    const period = plan?.billing_period || 'monthly';

    if (period === 'annual') {
      return basePrice;
    }
    if (period === 'quarterly') {
      return durationType === '12_months' ? basePrice * 4 : basePrice;
    }
    if (durationType === '3_months') return basePrice * 3;
    if (durationType === '12_months') return basePrice * 12;
    return basePrice;
  };

  const computeEndDate = (planId, durationType, startDate, currentEndDate) => {
    if (isLifetimePlan(planId)) return '';
    if (durationType === '1_month') return addMonthsToPlainDate(startDate, 1);
    if (durationType === '3_months') return addMonthsToPlainDate(startDate, 3);
    if (durationType === '12_months') return addMonthsToPlainDate(startDate, 12);
    return currentEndDate || addMonthsToPlainDate(startDate, 1);
  };

  const openEditModal = (store, initialTab = 'plan') => {
    setEditingStore(store);
    setEditTab(initialTab);
    const today = getTodayPlainDate();
    const initialPlan = store.subscription_plan || 'free';
    const defaultDurationType = defaultMonths === 3 ? '3_months' : '1_month';
    const existingEnd = toPlainDateInput(store.subscription_end_date);
    const calculatedEnd =
      initialPlan === 'free'
        ? ''
        : existingEnd || computeEndDate(initialPlan, defaultDurationType, today, '');
    const expectedPrice = computeExpectedPrice(initialPlan, defaultDurationType);

    const merchantName =
      store.owner?.merchant_name ||
      storeDetail?.ownerProfile?.merchant_name ||
      '';
    const phone =
      store.phone ||
      store.owner?.phone ||
      storeDetail?.ownerProfile?.phone ||
      '';
    const address =
      store.address ||
      storeDetail?.ownerProfile?.address ||
      '';
    const ownerEmail =
      store.ownerEmail ||
      storeDetail?.ownerEmail ||
      '';

    setInitialOwnerEmail(ownerEmail);
    setAmountManuallyEdited(false);
    setFormData({
      store_name: store.store_name || '',
      merchant_name: merchantName,
      phone,
      address,
      owner_email: ownerEmail,
      subscription_plan: initialPlan,
      subscription_status: store.subscription_status || 'active',
      duration_type: defaultDurationType,
      start_date: today,
      end_date: calculatedEnd,
      amount_paid: String(expectedPrice),
      register_payment: initialPlan !== 'free',
      payment_method: 'transferencia',
      notes: '',
    });
    setModalOpen(true);
  };

  const updatePlanOrDuration = (nextPlan, nextDuration, nextStartDate = formData.start_date) => {
    let resolvedDuration = nextDuration;
    if (nextPlan !== formData.subscription_plan) {
      const planPeriod = plansMap[nextPlan]?.billing_period;
      if (planPeriod === 'annual') resolvedDuration = '12_months';
      else if (planPeriod === 'quarterly') resolvedDuration = '3_months';
      else if (planPeriod === 'monthly') resolvedDuration = defaultMonths === 3 ? '3_months' : '1_month';
    }
    const nextEnd = computeEndDate(nextPlan, resolvedDuration, nextStartDate, formData.end_date);
    const nextExpected = computeExpectedPrice(nextPlan, resolvedDuration);
    setFormData((prev) => ({
      ...prev,
      subscription_plan: nextPlan,
      subscription_status:
        nextPlan !== prev.subscription_plan && prev.subscription_status === 'cancel_at_period_end'
          ? 'active'
          : prev.subscription_status,
      duration_type: resolvedDuration,
      start_date: nextStartDate,
      end_date: nextEnd,
      amount_paid: amountManuallyEdited ? prev.amount_paid : String(nextExpected),
      register_payment: nextPlan !== 'free' ? prev.register_payment : false,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editingStore) return;

    if (!formData.store_name.trim()) {
      toast.error('El nombre comercial de la tienda es obligatorio');
      return;
    }

    if (formData.subscription_plan !== 'free' && !formData.end_date) {
      toast.error('Debes seleccionar una fecha de vencimiento para planes de pago');
      return;
    }

    setSaving(true);
    try {
      const startIso = plainDateToStartOfDayIso(formData.start_date);
      const endIso =
        formData.subscription_plan === 'free'
          ? null
          : plainDateToEndOfDayIso(formData.end_date);

      const cleanStoreName = formData.store_name.trim();
      const cleanMerchantName = formData.merchant_name.trim() || 'Propietario';
      const cleanPhone = formData.phone.trim() || null;
      const cleanAddress = formData.address.trim() || null;

      const storeUpdate = {
        store_name: cleanStoreName,
        phone: cleanPhone,
        address: cleanAddress,
        subscription_plan: formData.subscription_plan,
        subscription_status: formData.subscription_status,
        subscription_start_date: startIso,
        subscription_end_date: endIso,
      };

      const { error } = await supabaseClient
        .from('stores')
        .update(storeUpdate)
        .eq('id', editingStore.id);

      if (error) throw error;

      // Sincronizar datos y plan en profiles del propietario
      if (editingStore.owner_id) {
        await supabaseClient
          .from('profiles')
          .update({
            store_name: cleanStoreName,
            merchant_name: cleanMerchantName,
            phone: cleanPhone,
            address: cleanAddress,
            subscription_plan: formData.subscription_plan,
            subscription_status: formData.subscription_status,
            subscription_start_date: startIso,
            subscription_end_date: endIso,
          })
          .eq('id', editingStore.owner_id);
      }

      // Actualizar correo de inicio de sesión en Auth si fue modificado
      const newEmailClean = (formData.owner_email || '').trim().toLowerCase();
      const oldEmailClean = (initialOwnerEmail || '').trim().toLowerCase();
      let updatedEmail = oldEmailClean || null;

      if (newEmailClean && newEmailClean !== oldEmailClean) {
        if (!editingStore.owner_id) {
          toast.warning('La tienda no tiene un ID de propietario vinculado para actualizar el correo de acceso');
        } else {
          try {
            await updateAuthUserEmail({
              supabaseClient,
              activeProject,
              userId: editingStore.owner_id,
              newEmail: newEmailClean,
            });
            updatedEmail = newEmailClean;
            toast.success(`Correo de inicio de sesión actualizado a: ${newEmailClean}`);
          } catch (emailErr) {
            toast.error('Error al actualizar correo de inicio de sesión', {
              description: emailErr.message,
            });
            throw emailErr;
          }
        }
      }

      // Record payment if enabled
      if (formData.register_payment && formData.subscription_plan !== 'free') {
        const expectedAmount = computeExpectedPrice(
          formData.subscription_plan,
          formData.duration_type
        );
        const paidAmount = Math.max(0, Number(formData.amount_paid) || 0);
        const dbDurationType =
          formData.duration_type === '1_month' || formData.duration_type === '3_months'
            ? formData.duration_type
            : 'custom';

        const { error: payError } = await supabaseClient.from('subscription_payments').insert({
          store_id: editingStore.id,
          owner_id: editingStore.owner_id || null,
          plan_id: formData.subscription_plan,
          duration_type: dbDurationType,
          period_start: startIso,
          period_end: endIso,
          amount_expected: expectedAmount,
          amount_paid: paidAmount,
          payment_method: formData.payment_method,
          notes: formData.notes.trim() || null,
          paid_at: new Date().toISOString(),
          recorded_by: user?.id || null,
        });

        if (payError) {
          toast.warning('Datos de tienda actualizados, pero no se pudo registrar el pago', {
            description: payError.message,
          });
        } else {
          toast.success('Datos de tienda actualizados y pago registrado');
        }
      } else {
        toast.success('Datos de la tienda actualizados con éxito');
      }

      // Actualizar estados locales inmediatamente
      setStores((prev) =>
        prev.map((s) =>
          s.id === editingStore.id
            ? {
                ...s,
                ...storeUpdate,
                ownerEmail: updatedEmail,
                owner: {
                  ...(s.owner || {}),
                  merchant_name: cleanMerchantName,
                  phone: cleanPhone,
                },
              }
            : s,
        ),
      );

      if (selectedStore?.id === editingStore.id) {
        setSelectedStore((prev) => ({
          ...prev,
          ...storeUpdate,
          ownerEmail: updatedEmail,
          owner: {
            ...(prev?.owner || {}),
            merchant_name: cleanMerchantName,
            phone: cleanPhone,
          },
        }));

        setStoreDetail((prev) =>
          prev
            ? {
                ...prev,
                ownerEmail: updatedEmail,
                ownerProfile: {
                  ...(prev.ownerProfile || {}),
                  merchant_name: cleanMerchantName,
                  phone: cleanPhone,
                  address: cleanAddress,
                },
              }
            : null,
        );
      }

      setModalOpen(false);
      fetchStores();
    } catch (err) {
      toast.error('Error actualizando tienda', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!toggleStatusStore || !supabaseClient) return;
    const isCurrentlyInactive = toggleStatusStore.subscription_status === 'inactive';
    const nextStatus = isCurrentlyInactive ? 'active' : 'inactive';

    setTogglingStatus(true);
    try {
      const storePatch = isCurrentlyInactive
        ? {
            subscription_status: nextStatus,
            inactivated_at: null,
            inactivation_reason: null,
          }
        : {
            subscription_status: nextStatus,
            inactivated_at: new Date().toISOString(),
            inactivation_reason: 'manual',
          };

      let { error } = await supabaseClient
        .from('stores')
        .update(storePatch)
        .eq('id', toggleStatusStore.id);

      // Respaldo si la migración 36_store_inactivity_tracking.sql aún no se ha ejecutado
      if (error && (error.message || '').toLowerCase().includes('inactivat')) {
        const fallback = await supabaseClient
          .from('stores')
          .update({ subscription_status: nextStatus })
          .eq('id', toggleStatusStore.id);
        error = fallback.error;
      }
      if (error) throw error;

      if (toggleStatusStore.owner_id) {
        await supabaseClient
          .from('profiles')
          .update({ subscription_status: nextStatus })
          .eq('id', toggleStatusStore.owner_id);
      }

      setStores((prev) =>
        prev.map((s) =>
          s.id === toggleStatusStore.id ? { ...s, subscription_status: nextStatus } : s
        )
      );
      if (selectedStore?.id === toggleStatusStore.id) {
        setSelectedStore((prev) => (prev ? { ...prev, subscription_status: nextStatus } : null));
      }

      toast.success(
        isCurrentlyInactive
          ? `Tienda "${toggleStatusStore.store_name}" reactivada`
          : `Tienda "${toggleStatusStore.store_name}" inactivada`
      );
      setToggleStatusStore(null);
    } catch (err) {
      toast.error('Error cambiando el estado de la tienda', { description: err.message });
    } finally {
      setTogglingStatus(false);
    }
  };

  const openDeleteStoreModal = async (store) => {
    if (!supabaseClient || !store) return;
    setDeleteTargetStore(store);
    setDeleteConfirmName('');
    setDeleteOrphanOwner(false);
    setDeleteCounts(null);
    setDeleteCheckLoading(true);

    try {
      const [creditsRes, paymentsRes, subPayRes, refRes, custRes, statusRes] = await Promise.all([
        supabaseClient.from('credits').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
        supabaseClient.from('payments').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
        supabaseClient.from('subscription_payments').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
        supabaseClient.from('referral_records').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
        supabaseClient.from('customer_stores').select('customer_id', { count: 'exact', head: true }).eq('store_id', store.id),
        supabaseClient.from('store_statuses').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
      ]);

      setDeleteCounts({
        credits: creditsRes.error ? 0 : creditsRes.count || 0,
        payments: paymentsRes.error ? 0 : paymentsRes.count || 0,
        subscriptionPayments: subPayRes.error ? 0 : subPayRes.count || 0,
        referrals: refRes.error ? 0 : refRes.count || 0,
        customers: custRes.error ? 0 : custRes.count || 0,
        statuses: statusRes.error ? 0 : statusRes.count || 0,
        checkFailed: Boolean(creditsRes.error || paymentsRes.error),
      });
    } catch (err) {
      setDeleteCounts({
        credits: 0,
        payments: 0,
        subscriptionPayments: 0,
        referrals: 0,
        customers: 0,
        statuses: 0,
        checkFailed: true,
      });
      toast.error('No se pudo verificar el historial de la tienda', { description: err.message });
    } finally {
      setDeleteCheckLoading(false);
    }
  };

  const handleConfirmDeleteStore = async () => {
    if (!deleteTargetStore || !supabaseClient || !deleteCounts) return;
    const hasFinancialHistory =
      deleteCounts.credits > 0 ||
      deleteCounts.payments > 0 ||
      deleteCounts.subscriptionPayments > 0 ||
      deleteCounts.checkFailed;
    if (hasFinancialHistory) return;

    if (deleteConfirmName.trim() !== (deleteTargetStore.store_name || '').trim()) {
      toast.error('El nombre escrito no coincide con el de la tienda');
      return;
    }

    setDeletingStore(true);
    try {
      const ownerId = deleteTargetStore.owner_id;
      const storeName = deleteTargetStore.store_name;
      const { error } = await supabaseClient
        .from('stores')
        .delete()
        .eq('id', deleteTargetStore.id);
      if (error) throw error;

      if (deleteOrphanOwner && ownerId) {
        const { data: rpcData, error: rpcErr } = await supabaseClient.rpc(
          'orbit_delete_orphan_store_owner',
          { p_owner_id: ownerId }
        );
        if (rpcErr) {
          toast.warning(`Tienda "${storeName}" eliminada, pero no se pudo borrar el usuario`, {
            description:
              rpcErr.code === 'PGRST202' || rpcErr.code === '42883'
                ? 'Ejecuta primero supabase/37_orbit_delete_orphan_store_owner.sql en Supabase.'
                : rpcErr.message,
          });
        } else if (rpcData?.deleted) {
          toast.success(`Tienda "${storeName}" y cuenta de usuario eliminadas (correo libre)`);
        } else {
          toast.info(`Tienda "${storeName}" eliminada; se conservó el usuario`, {
            description: rpcData?.reason || 'La cuenta tiene otros vínculos activos.',
          });
        }
      } else {
        toast.success(`Tienda "${storeName}" eliminada definitivamente`);
      }

      if (selectedStore?.id === deleteTargetStore.id) {
        closeStoreDetail();
      }
      setDeleteTargetStore(null);
      setDeleteConfirmName('');
      setDeleteOrphanOwner(false);
      setDeleteCounts(null);
      fetchStores();
    } catch (err) {
      toast.error('No se pudo eliminar la tienda', { description: err.message });
    } finally {
      setDeletingStore(false);
    }
  };

  const filtered = stores.filter((s) => {
    const st = s.subscription_status || 'active';
    if (statusFilter === 'active' && st === 'inactive') return false;
    if (statusFilter === 'inactive' && st !== 'inactive') return false;

    if (inactivityFilter !== 'all') {
      const minDays = Number(inactivityFilter);
      const days = getDaysInactive(s);
      if (days === null || days < minDays) return false;
    }

    const t = searchTerm.toLowerCase();
    return (
      (s.store_name || '').toLowerCase().includes(t) ||
      (s.phone || '').toLowerCase().includes(t) ||
      (s.owner?.merchant_name || '').toLowerCase().includes(t)
    );
  });

  const hasActivityColumn =
    stores.length === 0 || Object.prototype.hasOwnProperty.call(stores[0], 'last_activity_at');

  const expectedForModal = computeExpectedPrice(
    formData.subscription_plan,
    formData.duration_type
  );

  const filteredStoreCustomers = useMemo(() => {
    if (!storeDetail?.customers) return [];
    const term = clientSearch.toLowerCase().trim();
    return storeDetail.customers.filter((c) => {
      if (clientBalanceFilter === 'debt' && c.current_balance <= 0) return false;
      if (clientBalanceFilter === 'clear' && c.current_balance > 0) return false;
      if (!term) return true;
      return (
        (c.name || '').toLowerCase().includes(term) ||
        (c.alias || '').toLowerCase().includes(term) ||
        (c.document_number || '').toLowerCase().includes(term) ||
        (c.phone || '').toLowerCase().includes(term)
      );
    });
  }, [storeDetail, clientSearch, clientBalanceFilter]);

  const [clientPage, setClientPage] = useState(1);
  const CLIENTS_PER_PAGE = 10;

  useEffect(() => {
    setClientPage(1);
  }, [clientSearch, clientBalanceFilter, selectedStore?.id]);

  const totalClientPages = Math.max(1, Math.ceil(filteredStoreCustomers.length / CLIENTS_PER_PAGE));
  const safeClientPage = Math.min(clientPage, totalClientPages);
  const paginatedStoreCustomers = useMemo(() => {
    const start = (safeClientPage - 1) * CLIENTS_PER_PAGE;
    return filteredStoreCustomers.slice(start, start + CLIENTS_PER_PAGE);
  }, [filteredStoreCustomers, safeClientPage]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {selectedStore ? (
        <div className="space-y-6">
          {/* Barra superior de detalle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="flex items-start gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={closeStoreDetail}
                className="h-9 px-3 shrink-0">
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Tiendas
              </Button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-white">
                    {selectedStore.store_name}
                  </h1>
                  <Badge
                    variant={
                      selectedStore.subscription_plan === 'pro'
                        ? 'success'
                        : selectedStore.subscription_plan === 'basic'
                        ? 'default'
                        : 'secondary'
                    }
                    className="text-[10px] uppercase">
                    {selectedStore.subscription_plan || 'free'}
                  </Badge>
                  <Badge
                    variant={getStoreStatusMeta(selectedStore.subscription_status).variant}
                    className="text-[10px]">
                    {getStoreStatusMeta(selectedStore.subscription_status).label}
                  </Badge>
                  {(() => {
                    const days = getDaysInactive(selectedStore);
                    const meta = getInactivityMeta(days);
                    return (
                      <Badge variant={meta.badgeVariant} className="text-[10px]">
                        <Clock className="h-3 w-3 mr-1" />
                        {meta.label}
                      </Badge>
                    );
                  })()}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-400 mt-1">
                  <span>
                    Propietario: <strong className="text-slate-200">{storeDetail?.ownerProfile?.merchant_name || selectedStore.owner?.merchant_name || '—'}</strong>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-emerald-400 font-mono">
                    <Mail className="h-3.5 w-3.5 text-emerald-500" />
                    {storeDetail?.ownerEmail || selectedStore.ownerEmail || 'Sin correo registrado'}
                  </span>
                  <span>•</span>
                  <span>Registrada el {formatDate(selectedStore.created_at)}</span>
                  {selectedStore.last_activity_at && (
                    <>
                      <span>•</span>
                      <span>Último mov.: {formatDate(selectedStore.last_activity_at)}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadStoreDetail(selectedStore, false)}
                loading={storeDetailLoading}
                className="h-9">
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                Actualizar
              </Button>
              <Button
                size="sm"
                onClick={() => openEditModal(selectedStore, 'info')}
                className="h-9 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700">
                <Edit className="h-3.5 w-3.5 mr-1.5 text-cyan-400" />
                Editar Datos
              </Button>
              <Button
                size="sm"
                onClick={() => openEditModal(selectedStore, 'plan')}
                className="h-9 bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white">
                <CreditCard className="h-3.5 w-3.5 mr-1.5" />
                Gestionar Plan
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setToggleStatusStore(selectedStore)}
                className={`h-9 ${
                  selectedStore.subscription_status === 'inactive'
                    ? 'text-emerald-600 border-emerald-500/40 hover:bg-emerald-500/10'
                    : 'text-amber-600 border-amber-500/40 hover:bg-amber-500/10'
                }`}>
                <Power className="h-3.5 w-3.5 mr-1.5" />
                {selectedStore.subscription_status === 'inactive' ? 'Reactivar' : 'Inactivar'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openDeleteStoreModal(selectedStore)}
                className="h-9 text-red-600 border-red-500/40 hover:bg-red-500/10"
                title="Eliminar tienda (solo si no tiene movimientos financieros)">
                <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                Eliminar
              </Button>
            </div>
          </div>

          {storeDetailLoading && !storeDetail ? (
            <div className="py-16 flex justify-center text-slate-400 text-xs">
              Cargando configuración y clientes de la tienda...
            </div>
          ) : (
            <>
              {/* KPIs financieros de la tienda */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Card className="bg-slate-900/60 border-slate-800">
                  <CardContent className="p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Clientes Vinculados</div>
                    <div className="text-2xl font-black text-white mt-1">
                      {storeDetail?.customers?.length || 0}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {(storeDetail?.customers || []).filter((c) => c.current_balance > 0).length} con saldo pendiente
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-slate-900/60 border-slate-800">
                  <CardContent className="p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Cartera por Cobrar</div>
                    <div className="text-2xl font-black text-amber-300 mt-1">
                      {formatCurrency(storeDetail?.totalPortfolio || 0)}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Saldo actual en la calle</div>
                  </CardContent>
                </Card>

                <Card className="bg-slate-900/60 border-slate-800">
                  <CardContent className="p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Total Fiado / Abonado</div>
                    <div className="text-sm font-black text-white mt-1">
                      {formatCurrency(storeDetail?.totalCredited || 0)}{' '}
                      <span className="text-slate-500 font-normal">/</span>{' '}
                      <span className="text-emerald-400">{formatCurrency(storeDetail?.totalCollected || 0)}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {storeDetail?.creditsCount || 0} fiados · {storeDetail?.paymentsCount || 0} abonos
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-slate-900/60 border-slate-800">
                  <CardContent className="p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Ingresos Suscripción</div>
                    <div className="text-2xl font-black text-emerald-400 mt-1">
                      {formatCurrency(paymentsByStore[selectedStore.id] || 0)}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Vence: {selectedStore.subscription_end_date ? formatDate(selectedStore.subscription_end_date) : 'Vitalicio'}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Configuración del negocio + Equipo + Estados */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <Card className="bg-slate-900/60 border-slate-800">
                  <CardHeader className="pb-2 flex flex-row items-center justify-between">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Store className="h-4 w-4 text-emerald-400" />
                      Configuración del Negocio
                    </CardTitle>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(selectedStore, 'info')}
                      className="h-7 px-2.5 text-[11px] text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/10">
                      <Edit className="h-3 w-3 mr-1" />
                      Editar
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Nombre comercial</span>
                      <span className="text-white font-semibold text-right">{selectedStore.store_name}</span>
                    </div>
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-800/60">
                      <span className="text-slate-400">Propietario / Tendero</span>
                      <span className="text-white font-semibold text-right">
                        {storeDetail?.ownerProfile?.merchant_name || selectedStore.owner?.merchant_name || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-800/60">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Mail className="h-3 w-3 text-emerald-400" /> Correo Registrado
                      </span>
                      <span className="text-emerald-400 font-mono text-right select-all">
                        {storeDetail?.ownerEmail || selectedStore.ownerEmail || 'Sin correo registrado'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-800/60">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Phone className="h-3 w-3" /> Teléfono
                      </span>
                      <span className="text-slate-200 font-mono">
                        {selectedStore.phone || storeDetail?.ownerProfile?.phone || 'Sin teléfono'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-800/60">
                      <span className="text-slate-400 flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> Dirección
                      </span>
                      <span className="text-slate-200 text-right">
                        {selectedStore.address || 'Sin dirección registrada'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 py-1">
                      <span className="text-slate-400 flex items-center gap-1">
                        <CreditCard className="h-3 w-3" /> Suscripción
                      </span>
                      <span className="text-slate-200 font-semibold uppercase">
                        {selectedStore.subscription_plan || 'free'} ({selectedStore.subscription_status || 'active'})
                      </span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-slate-900/60 border-slate-800">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Shield className="h-4 w-4 text-cyan-400" />
                      Equipo / Accesos ({storeDetail?.memberships?.length || 0})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    {!storeDetail?.memberships?.length ? (
                      <p className="text-slate-500">Solo el propietario administra esta tienda.</p>
                    ) : (
                      storeDetail.memberships.map((m, idx) => (
                        <div
                          key={`${m.user_id}-${idx}`}
                          className="flex items-center justify-between p-2 rounded-lg bg-slate-950/60 border border-slate-800/60">
                          <span className="font-mono text-[11px] text-slate-300 truncate max-w-[180px]">
                            {m.user_id}
                          </span>
                          <Badge variant="secondary" className="text-[10px] uppercase">
                            {m.role || 'owner'}
                          </Badge>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card className="bg-slate-900/60 border-slate-800">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Megaphone className="h-4 w-4 text-orange-400" />
                      Estados Publicitarios Activos ({storeDetail?.statuses?.length || 0}/3)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    {!storeDetail?.statuses?.length ? (
                      <p className="text-slate-500">No tiene estados publicitarios vigentes en este momento.</p>
                    ) : (
                      storeDetail.statuses.map((st) => (
                        <div
                          key={st.id}
                          className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/60 space-y-1">
                          <p className="text-slate-200 font-medium line-clamp-2">{st.caption}</p>
                          <p className="text-[10px] text-slate-500">
                            Vence: {formatDate(st.expires_at)}
                          </p>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Lista de clientes de la tienda */}
              <Card className="border-slate-800 bg-slate-900/60">
                <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-white flex items-center gap-2">
                      <Users className="h-4 w-4 text-emerald-400" />
                      Clientes de {selectedStore.store_name} ({filteredStoreCustomers.length})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Haz clic en cualquier cliente para abrir su ficha completa y ver cuánto debe en cada tienda.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-lg bg-slate-950 p-0.5 border border-slate-800 text-[11px]">
                      {[
                        { key: 'all', label: 'Todos' },
                        { key: 'debt', label: 'Con deuda' },
                        { key: 'clear', label: 'Al día' },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setClientBalanceFilter(tab.key)}
                          className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                            clientBalanceFilter === tab.key
                              ? 'bg-[var(--brand-primary)] text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}>
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <Input
                        placeholder="Buscar cliente o cédula..."
                        value={clientSearch}
                        onChange={(e) => setClientSearch(e.target.value)}
                        className="pl-8 w-52 h-8 text-xs"
                      />
                    </div>
                  </div>
                </div>

                <CardContent className="p-0 overflow-x-auto">
                  {filteredStoreCustomers.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-500">
                      No hay clientes que coincidan con el filtro en esta tienda.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs text-slate-300">
                      <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                        <tr>
                          <th className="px-4 py-3">Cliente</th>
                          <th className="px-4 py-3">Documento</th>
                          <th className="px-4 py-3">Teléfono</th>
                          <th className="px-4 py-3">Cupo Límite</th>
                          <th className="px-4 py-3">Debe en esta tienda</th>
                          <th className="px-4 py-3">Estado</th>
                          <th className="px-4 py-3 text-right">Ficha</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {paginatedStoreCustomers.map((c) => (
                          <tr
                            key={c.customer_id}
                            onClick={() => navigate(`/tenderito/clientes?id=${encodeURIComponent(c.customer_id)}`)}
                            className="hover:bg-slate-800/50 cursor-pointer transition-colors">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-white">{c.name}</div>
                              {c.alias && (
                                <div className="text-[11px] text-slate-400">Alias: {c.alias}</div>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px]">
                              <Badge variant="secondary" className="text-[10px] mr-1.5">
                                {c.document_type}
                              </Badge>
                              {c.document_number || '—'}
                            </td>
                            <td className="px-4 py-3 text-slate-400">{c.phone || '—'}</td>
                            <td className="px-4 py-3 font-mono text-slate-300">
                              {c.credit_limit > 0 ? formatCurrency(c.credit_limit) : 'Sin tope'}
                            </td>
                            <td className="px-4 py-3 font-mono">
                              <span
                                className={`font-bold ${
                                  c.current_balance > 0 ? 'text-amber-300' : 'text-emerald-400'
                                }`}>
                                {formatCurrency(c.current_balance)}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                variant={c.current_balance > 0 ? 'default' : 'success'}
                                className="text-[10px]">
                                {c.current_balance > 0 ? 'Con deuda' : 'Al día'}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-400">
                                Ver cliente
                                <ArrowRight className="h-3.5 w-3.5" />
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {filteredStoreCustomers.length > CLIENTS_PER_PAGE && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-4 py-3 border-t border-slate-800 text-xs text-slate-400">
                      <span>
                        Mostrando {(safeClientPage - 1) * CLIENTS_PER_PAGE + 1}–
                        {Math.min(safeClientPage * CLIENTS_PER_PAGE, filteredStoreCustomers.length)} de{' '}
                        {filteredStoreCustomers.length} · Página {safeClientPage} de {totalClientPages}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs"
                          disabled={safeClientPage <= 1}
                          onClick={() => setClientPage((p) => Math.max(1, p - 1))}
                        >
                          Anterior
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs"
                          disabled={safeClientPage >= totalClientPages}
                          onClick={() => setClientPage((p) => Math.min(totalClientPages, p + 1))}
                        >
                          Siguiente
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                <Store className="h-6 w-6 text-emerald-400" />
                Tenderos & Tiendas
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {stores.length} comercios registrados · Haz clic en una tienda para ver su configuración y clientes
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl bg-slate-950 p-0.5 border border-slate-800 text-[11px]">
                {[
                  { key: 'all', label: 'Todas' },
                  { key: 'active', label: 'Activas' },
                  { key: 'inactive', label: 'Inactivas' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStatusFilter(opt.key)}
                    className={`px-2.5 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                      statusFilter === opt.key
                        ? 'bg-[var(--brand-primary)] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}>
                    {opt.label}
                  </button>
                ))}
              </div>
              <select
                aria-label="Filtrar por inactividad"
                value={inactivityFilter}
                onChange={(e) => setInactivityFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-800 bg-slate-900 px-3 text-xs text-white"
              >
                <option value="all">Cualquier actividad</option>
                <option value="3">Sin mov. &gt; 3 días</option>
                <option value="7">Sin mov. &gt; 7 días</option>
                <option value="30">Sin mov. &gt; 30 días</option>
                <option value="180">Sin mov. &gt; 6 meses</option>
                <option value="365">Sin mov. &gt; 12 meses</option>
              </select>
              <div className="relative">
                <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Buscar tienda, tendero, tel..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 w-56 h-9 text-xs"
                />
              </div>
              <Button variant="outline" size="sm" onClick={fetchStores} loading={loading} className="h-9">
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {!hasActivityColumn && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Para activar el cálculo exacto de inactividad por fiados, abonos y clientes, ejecuta la migración{' '}
                <code className="font-mono font-semibold">supabase/36_store_inactivity_tracking.sql</code> en el SQL Editor de Tenderito (mientras tanto se calcula con la fecha de registro).
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((store) => {
              const totalPaid = paymentsByStore[store.id] || 0;
              const daysInactive = getDaysInactive(store);
              const inactivityMeta = getInactivityMeta(daysInactive);
              return (
                <Card
                  key={store.id}
                  onClick={() => loadStoreDetail(store)}
                  className="flex flex-col justify-between cursor-pointer hover:border-emerald-500/40 transition-colors">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="text-base truncate">{store.store_name}</CardTitle>
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {store.owner?.merchant_name || 'Propietario'}
                        </p>
                      </div>
                      <Badge
                        variant={
                          store.subscription_plan === 'pro'
                            ? 'success'
                            : store.subscription_plan === 'basic'
                            ? 'default'
                            : 'secondary'
                        }
                        className="text-[10px] uppercase">
                        {store.subscription_plan || 'free'}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="space-y-1 text-slate-400">
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5" />
                        <span className="text-slate-200">{store.phone || store.owner?.phone || 'Sin teléfono'}</span>
                      </p>
                      <p>
                        Estado:{' '}
                        <span className={`font-semibold ${getStoreStatusMeta(store.subscription_status).textClass}`}>
                          {getStoreStatusMeta(store.subscription_status).label}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        Vence:{' '}
                        <span className="text-slate-200">
                          {store.subscription_end_date ? formatDate(store.subscription_end_date) : 'Vitalicio / Sin fecha'}
                        </span>
                      </p>
                      {totalPaid > 0 && (
                        <p className="flex items-center gap-1.5">
                          <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
                          Total pagado:{' '}
                          <span className="text-emerald-400 font-bold">{formatCurrency(totalPaid)}</span>
                        </p>
                      )}
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" />
                        Actividad:{' '}
                        <span className={`font-semibold ${inactivityMeta.textClass}`}>
                          {inactivityMeta.label}
                        </span>
                      </p>
                      <p>Registro: <span className="text-slate-300">{formatDate(store.created_at)}</span></p>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-800">
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs gap-1.5 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10"
                          onClick={(e) => {
                            e.stopPropagation();
                            loadStoreDetail(store);
                          }}>
                          <Eye className="h-3.5 w-3.5" />
                          Ver
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs gap-1.5"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(store);
                          }}>
                          <Edit className="h-3.5 w-3.5" />
                          Plan
                        </Button>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className={`h-8 w-8 p-0 ${
                            store.subscription_status === 'inactive'
                              ? 'text-emerald-500 hover:bg-emerald-500/10'
                              : 'text-amber-500 hover:bg-amber-500/10'
                          }`}
                          title={store.subscription_status === 'inactive' ? 'Reactivar tienda' : 'Inactivar tienda'}
                          onClick={(e) => {
                            e.stopPropagation();
                            setToggleStatusStore(store);
                          }}>
                          <Power className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-red-500 hover:bg-red-500/10"
                          title="Eliminar tienda (solo si no tiene movimientos)"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDeleteStoreModal(store);
                          }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editTab === 'info'
            ? `Editar Datos: ${editingStore?.store_name || 'Tienda'}`
            : `Gestionar Plan: ${editingStore?.store_name || 'Tienda'}`
        }
        description="Administra los datos comerciales, propietario y configuración de suscripción de la tienda"
        maxWidth="max-w-xl"
      >
        <div className="flex items-center gap-2 mb-4 p-1 rounded-xl bg-slate-950 border border-slate-800">
          <button
            type="button"
            onClick={() => setEditTab('plan')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              editTab === 'plan'
                ? 'bg-[var(--brand-primary)] text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            Plan y Membresía
          </button>
          <button
            type="button"
            onClick={() => setEditTab('info')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              editTab === 'info'
                ? 'bg-cyan-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            Datos del Negocio
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {editTab === 'info' ? (
            <div className="space-y-3.5">
              <div>
                <label htmlFor="store-name" className="text-xs font-semibold text-slate-300 block mb-1">
                  Nombre Comercial de la Tienda <span className="text-rose-400">*</span>
                </label>
                <Input
                  id="store-name"
                  name="store_name"
                  placeholder="ej. Tienda Don Pedro"
                  value={formData.store_name}
                  onChange={(e) => setFormData({ ...formData, store_name: e.target.value })}
                  required
                />
              </div>

              <div>
                <label htmlFor="merchant-name" className="text-xs font-semibold text-slate-300 block mb-1">
                  Nombre del Propietario / Tendero
                </label>
                <Input
                  id="merchant-name"
                  name="merchant_name"
                  placeholder="ej. Pedro Perez"
                  value={formData.merchant_name}
                  onChange={(e) => setFormData({ ...formData, merchant_name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="store-phone" className="text-xs font-semibold text-slate-300 block mb-1">
                    Teléfono de Contacto
                  </label>
                  <Input
                    id="store-phone"
                    name="phone"
                    placeholder="ej. 3001234567"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="store-address" className="text-xs font-semibold text-slate-300 block mb-1">
                    Dirección del Establecimiento
                  </label>
                  <Input
                    id="store-address"
                    name="address"
                    placeholder="ej. Calle 10 # 20-30"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="owner-email" className="text-xs font-semibold text-slate-300 block mb-1">
                  Correo Electrónico de Inicio de Sesión (Cuenta Auth)
                </label>
                <div className="relative">
                  <Input
                    id="owner-email"
                    name="owner_email"
                    type="email"
                    placeholder="ej. tendero@correo.com"
                    value={formData.owner_email}
                    onChange={(e) => setFormData({ ...formData, owner_email: e.target.value })}
                    className="pr-24 font-mono text-xs text-emerald-300"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-emerald-400 bg-emerald-950/80 border border-emerald-800/80 px-2 py-0.5 rounded-md pointer-events-none">
                    Login Auth
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Este es el correo oficial registrado con el cual el tendero inicia sesión en Tenderito. Si lo cambias, se actualizará su cuenta de acceso de inmediato.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="store-plan" className="text-xs font-semibold text-slate-300 block mb-1">
                    Plan Suscripción
                  </label>
                  <select
                    id="store-plan"
                    name="subscription_plan"
                    value={formData.subscription_plan}
                    onChange={(e) => updatePlanOrDuration(e.target.value, formData.duration_type)}
                    className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
                  >
                    {plans.length > 0 ? (
                      plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatCurrency(p.price)}/mes)
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="free">Free</option>
                        <option value="basic">Basic</option>
                        <option value="pro">Pro</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label htmlFor="store-status" className="text-xs font-semibold text-slate-300 block mb-1">
                    Estado
                  </label>
                  <select
                    id="store-status"
                    name="subscription_status"
                    value={formData.subscription_status}
                    onChange={(e) => setFormData({ ...formData, subscription_status: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
                  >
                    <option value="active">Activo</option>
                    <option value="inactive">Inactivo / Suspendido</option>
                    <option value="expired">Vencido</option>
                    <option value="grace_period">En Gracia</option>
                    <option value="cancelled">Cancelado</option>
                  </select>
                </div>
              </div>

              {!isLifetimePlan(formData.subscription_plan) && (
                <div className="space-y-4 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="sub-start" className="text-xs font-semibold text-slate-300 block mb-1">
                        Fecha de Inicio
                      </label>
                      <Input
                        id="sub-start"
                        name="start_date"
                        type="date"
                        value={formData.start_date}
                        onChange={(e) =>
                          updatePlanOrDuration(
                            formData.subscription_plan,
                            formData.duration_type,
                            e.target.value
                          )
                        }
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-end" className="text-xs font-semibold text-slate-300 block mb-1">
                        Fecha de Vencimiento
                      </label>
                      <Input
                        id="sub-end"
                        name="end_date"
                        type="date"
                        value={formData.end_date}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            duration_type: 'custom_date',
                            end_date: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 space-y-3">
                    <div className="flex items-center gap-2">
                      <input
                        id="register-payment"
                        name="register_payment"
                        type="checkbox"
                        checked={formData.register_payment}
                        onChange={(e) =>
                          setFormData({ ...formData, register_payment: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-emerald-500"
                      />
                      <label htmlFor="register_payment" className="text-xs font-medium text-slate-200 cursor-pointer">
                        Registrar pago en historial de ingresos
                      </label>
                    </div>

                    {formData.register_payment && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label htmlFor="amount-paid" className="text-xs font-semibold text-slate-300">
                                Monto que pagó (COP)
                              </label>
                              {amountManuallyEdited && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAmountManuallyEdited(false);
                                    setFormData((prev) => ({
                                      ...prev,
                                      amount_paid: String(expectedForModal),
                                    }));
                                  }}
                                  className="text-[10px] text-indigo-400 hover:underline"
                                >
                                  Usar parametrizado ({formatCurrency(expectedForModal)})
                                </button>
                              )}
                            </div>
                            <Input
                              id="amount-paid"
                              name="amount_paid"
                              type="number"
                              min="0"
                              step="100"
                              value={formData.amount_paid}
                              onChange={(e) => {
                                setAmountManuallyEdited(true);
                                setFormData({ ...formData, amount_paid: e.target.value });
                              }}
                              required
                            />
                            <span className="text-[10px] text-slate-400 mt-1 block">
                              Valor parametrizado: {formatCurrency(expectedForModal)} (editable si hubo descuento o acuerdo)
                            </span>
                          </div>

                          <div>
                            <label htmlFor="payment-method" className="text-xs font-semibold text-slate-300 block mb-1">
                              Método de Pago
                            </label>
                            <select
                              id="payment-method"
                              name="payment_method"
                              value={formData.payment_method}
                              onChange={(e) =>
                                setFormData({ ...formData, payment_method: e.target.value })
                              }
                              className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
                            >
                              {PAYMENT_METHODS.map((m) => (
                                <option key={m.value} value={m.value}>
                                  {m.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label htmlFor="payment-notes" className="text-xs font-semibold text-slate-300 block mb-1">
                            Notas del Pago (opcional)
                          </label>
                          <Input
                            id="payment-notes"
                            name="notes"
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            placeholder="Ej. Pago por Nequi, descuento 10%, comprobante #..."
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Guardar Cambios
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Inactivar / Reactivar Tienda */}
      <Modal
        isOpen={Boolean(toggleStatusStore)}
        onClose={() => !togglingStatus && setToggleStatusStore(null)}
        title={
          toggleStatusStore?.subscription_status === 'inactive'
            ? `Reactivar Tienda: ${toggleStatusStore?.store_name || ''}`
            : `Inactivar Tienda: ${toggleStatusStore?.store_name || ''}`
        }
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs">
          {toggleStatusStore?.subscription_status === 'inactive' ? (
            <p className="text-slate-300 leading-relaxed">
              La tienda volverá a estado <strong>Activa</strong> (tanto en <code>stores</code> como en el perfil del propietario) y conservará todo su historial.
            </p>
          ) : (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Soft Delete (recomendado para tiendas reales)</span>
              </div>
              <p className="leading-relaxed">
                La tienda pasará a estado <strong>Inactiva</strong>. Se conservarán intactos todos sus fiados, abonos, pagos de suscripción y registros de referidos, y podrás reactivarla en cualquier momento.
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={togglingStatus}
              onClick={() => setToggleStatusStore(null)}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={togglingStatus}
              onClick={handleConfirmToggleStatus}>
              <Power className="h-3.5 w-3.5 mr-1.5" />
              {toggleStatusStore?.subscription_status === 'inactive'
                ? 'Sí, Reactivar'
                : 'Sí, Inactivar Tienda'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Eliminar Tienda (solo sin historial financiero) */}
      <Modal
        isOpen={Boolean(deleteTargetStore)}
        onClose={() => !deletingStore && setDeleteTargetStore(null)}
        title={`Eliminar Tienda: ${deleteTargetStore?.store_name || ''}`}
        description="Solo se permite eliminar tiendas de prueba sin fiados, abonos ni pagos de suscripción"
        maxWidth="max-w-md"
      >
        {deleteCheckLoading || !deleteCounts ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Verificando historial contable y registros vinculados...
          </div>
        ) : (() => {
          const hasFinancialHistory =
            deleteCounts.credits > 0 ||
            deleteCounts.payments > 0 ||
            deleteCounts.subscriptionPayments > 0 ||
            deleteCounts.checkFailed;

          if (hasFinancialHistory) {
            return (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 space-y-2">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>No se puede eliminar esta tienda</span>
                  </div>
                  {deleteCounts.checkFailed ? (
                    <p>
                      No fue posible verificar completamente el historial financiero. Por seguridad, usa la opción <strong>Inactivar</strong>.
                    </p>
                  ) : (
                    <>
                      <p>
                        Esta tienda tiene registros financieros que protegen la integridad contable y tus estadísticas de ingresos:
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5 font-semibold">
                        {deleteCounts.credits > 0 && <li>{deleteCounts.credits} fiado(s) en credits</li>}
                        {deleteCounts.payments > 0 && <li>{deleteCounts.payments} abono(s) en payments</li>}
                        {deleteCounts.subscriptionPayments > 0 && (
                          <li>{deleteCounts.subscriptionPayments} pago(s) de suscripción</li>
                        )}
                      </ul>
                    </>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteTargetStore(null)}>
                    Cerrar
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const storeToInactivate = deleteTargetStore;
                      setDeleteTargetStore(null);
                      setToggleStatusStore(storeToInactivate);
                    }}>
                    <Power className="h-3.5 w-3.5 mr-1.5" />
                    Inactivar en su lugar
                  </Button>
                </div>
              </div>
            );
          }

          const hasCascadeExtras =
            deleteCounts.customers > 0 || deleteCounts.statuses > 0 || deleteCounts.referrals > 0;
          const matchesName =
            deleteConfirmName.trim() === (deleteTargetStore?.store_name || '').trim();

          return (
            <div className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                Esta tienda no tiene fiados, abonos ni pagos de suscripción registrados. Es seguro eliminarla si es una tienda de prueba.
              </div>

              {hasCascadeExtras && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 space-y-1">
                  <p className="font-bold">También se eliminarán estos vínculos:</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {deleteCounts.customers > 0 && (
                      <li>{deleteCounts.customers} cliente(s) vinculados (el cliente global no se borra)</li>
                    )}
                    {deleteCounts.statuses > 0 && <li>{deleteCounts.statuses} estado(s) publicitarios</li>}
                    {deleteCounts.referrals > 0 && (
                      <li>{deleteCounts.referrals} registro(s) de referido asociado(s)</li>
                    )}
                  </ul>
                </div>
              )}

              {deleteTargetStore?.owner_id && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                  <input
                    id="delete-orphan-owner"
                    name="delete_orphan_owner"
                    type="checkbox"
                    checked={deleteOrphanOwner}
                    onChange={(e) => setDeleteOrphanOwner(e.target.checked)}
                    className="h-4 w-4 mt-0.5 rounded border-slate-700 bg-slate-900 accent-[var(--brand-primary)]"
                  />
                  <label htmlFor="delete-orphan-owner" className="text-[11px] text-slate-300 leading-relaxed cursor-pointer">
                    <strong>También eliminar la cuenta de usuario</strong> si no tiene otras tiendas, membresías, rol de cliente ni movimientos (deja el correo libre para volver a registrarse).
                  </label>
                </div>
              )}

              <div>
                <label htmlFor="delete-store-confirm" className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Escribe <strong className="text-white">{deleteTargetStore?.store_name}</strong> para confirmar:
                </label>
                <Input
                  id="delete-store-confirm"
                  name="delete_confirm_name"
                  value={deleteConfirmName}
                  onChange={(e) => setDeleteConfirmName(e.target.value)}
                  placeholder={deleteTargetStore?.store_name || ''}
                  autoComplete="off"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={deletingStore}
                  onClick={() => setDeleteTargetStore(null)}>
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={!matchesName}
                  loading={deletingStore}
                  onClick={handleConfirmDeleteStore}>
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                  Eliminar definitivamente
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
