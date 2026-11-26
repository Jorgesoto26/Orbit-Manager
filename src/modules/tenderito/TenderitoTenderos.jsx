import React, { useState, useEffect } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Store, Search, RefreshCw, Edit, Phone } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { toast } from 'sonner';

export default function TenderitoTenderos() {
  const { supabaseClient } = useProject();
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingStore, setEditingStore] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    store_name: '',
    phone: '',
    subscription_plan: 'free',
    subscription_status: 'active',
  });

  const fetchStores = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const { data, error } = await supabaseClient
        .from('stores')
        .select('*, owner:profiles(merchant_name, phone)')
        .order('created_at', { ascending: false });

      if (error) {
        const { data: fallback, error: fbErr } = await supabaseClient
          .from('stores')
          .select('*')
          .order('created_at', { ascending: false });
        if (fbErr) throw fbErr;
        setStores(fallback || []);
      } else {
        setStores(data || []);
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

  const openEditModal = (store) => {
    setEditingStore(store);
    setFormData({
      store_name: store.store_name || '',
      phone: store.phone || '',
      subscription_plan: store.subscription_plan || 'free',
      subscription_status: store.subscription_status || 'active',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editingStore) return;
    setSaving(true);
    try {
      const { error } = await supabaseClient
        .from('stores')
        .update(formData)
        .eq('id', editingStore.id);

      if (error) throw error;

      // Sync profile plan if owner_id exists
      if (editingStore.owner_id) {
        await supabaseClient
          .from('profiles')
          .update({
            subscription_plan: formData.subscription_plan,
            subscription_status: formData.subscription_status,
          })
          .eq('id', editingStore.owner_id);
      }

      toast.success('Tienda y suscripción actualizadas');
      setModalOpen(false);
      fetchStores();
    } catch (err) {
      toast.error('Error actualizando tienda', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const filtered = stores.filter((s) => {
    const t = searchTerm.toLowerCase();
    return (
      (s.store_name || '').toLowerCase().includes(t) ||
      (s.phone || '').toLowerCase().includes(t) ||
      (s.owner?.merchant_name || '').toLowerCase().includes(t)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Store className="h-6 w-6 text-emerald-400" />
            Tenderos & Tiendas
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">{stores.length} comercios registrados</p>
        </div>

        <div className="flex items-center gap-2">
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((store) => (
          <Card key={store.id} className="flex flex-col justify-between">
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
                  className="text-[10px] uppercase"
                >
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
                  Estado plan:{' '}
                  <span className={store.subscription_status === 'active' ? 'text-emerald-400' : 'text-amber-400'}>
                    {store.subscription_status || 'active'}
                  </span>
                </p>
                <p>Registro: <span className="text-slate-300">{formatDate(store.created_at)}</span></p>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-800">
                <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => openEditModal(store)}>
                  <Edit className="h-3.5 w-3.5" />
                  Gestionar Plan
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Gestionar Tienda: ${editingStore?.store_name}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Nombre de la Tienda</label>
            <Input
              value={formData.store_name}
              onChange={(e) => setFormData({ ...formData, store_name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Teléfono</label>
            <Input
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Plan Suscripción</label>
              <select
                value={formData.subscription_plan}
                onChange={(e) => setFormData({ ...formData, subscription_plan: e.target.value })}
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
              >
                <option value="free">Free</option>
                <option value="basic">Basic</option>
                <option value="pro">Pro</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Estado</label>
              <select
                value={formData.subscription_status}
                onChange={(e) => setFormData({ ...formData, subscription_status: e.target.value })}
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-white"
              >
                <option value="active">Activo</option>
                <option value="expired">Vencido</option>
                <option value="grace_period">En Gracia</option>
              </select>
            </div>
          </div>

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
    </div>
  );
}
