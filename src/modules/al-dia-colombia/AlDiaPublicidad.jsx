import React, { useEffect, useState } from 'react';
import { useProject } from '@/context/ProjectContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  Plus,
  Trash2,
  Power,
  Image as ImageIcon,
  LayoutTemplate,
  ExternalLink,
  Pencil,
  X,
  Save,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

const DEFAULT_PLANS = [
  { id: 'def-1', name: 'Semanal', scope_label: '1 Ciudad', duration_days: 7, price_cop: 45000, description: 'Ideal para promociones rápidas de 7 días.', is_active: true },
  { id: 'def-2', name: 'Quincenal', scope_label: '1 Ciudad', duration_days: 15, price_cop: 80000, description: 'Presencia continua por 15 días.', is_active: true },
  { id: 'def-3', name: 'Mensual (Recomendado)', scope_label: '1 Ciudad', duration_days: 30, price_cop: 140000, description: 'Mayor recordación durante 30 días.', is_active: true },
  { id: 'def-4', name: 'Mensual Nacional', scope_label: 'Todas las ciudades', duration_days: 30, price_cop: 360000, description: 'Visibilidad en toda Colombia por 30 días.', is_active: true },
];

const INITIAL_FORM = {
  business_name: '',
  ad_format: 'card',
  title: '',
  description: '',
  cta_text: 'Cotizar ahora',
  badge_text: '',
  logo_url: '',
  image_url: '',
  target_url: 'https://wa.me/57',
  default_message: '',
  city_slugs: ['all'],
  plan_name: 'Mensual',
  price_cop: 140000,
  days: 30,
  priority: 10,
};

export default function AlDiaPublicidad() {
  const { supabaseClient } = useProject();
  const [ads, setAds] = useState([]);
  const [cities, setCities] = useState([]);
  const [plans, setPlans] = useState(DEFAULT_PLANS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);

  const loadAds = async () => {
    if (!supabaseClient) return;
    setLoading(true);
    try {
      const [adsRes, citiesRes, plansRes] = await Promise.all([
        supabaseClient.from('sponsored_ads').select('*').order('created_at', { ascending: false }),
        supabaseClient.from('cities').select('slug, name').order('name', { ascending: true }),
        supabaseClient.from('sponsored_ad_plans').select('*').order('sort_order', { ascending: true }),
      ]);
      if (adsRes.error) throw adsRes.error;
      setAds(adsRes.data || []);
      if (!citiesRes.error && Array.isArray(citiesRes.data)) {
        setCities(citiesRes.data);
      }
      if (!plansRes.error && Array.isArray(plansRes.data) && plansRes.data.length > 0) {
        setPlans(plansRes.data);
      }
    } catch (err) {
      toast.error('Error cargando anuncios: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAds();
  }, [supabaseClient]);

  const handlePlanChange = (idx) => {
    const p = plans[idx];
    if (!p) return;
    setForm(prev => ({
      ...prev,
      plan_name: p.name,
      price_cop: p.price_cop,
      days: p.duration_days,
    }));
  };

  const startEdit = (ad) => {
    const startMs = ad.starts_at ? new Date(ad.starts_at).getTime() : Date.now();
    const endMs = ad.ends_at ? new Date(ad.ends_at).getTime() : startMs + 30 * 86400000;
    const diffDays = Math.max(1, Math.round((endMs - startMs) / 86400000));

    setEditingId(ad.id);
    setForm({
      business_name: ad.business_name || '',
      ad_format: ad.ad_format || 'card',
      title: ad.title || '',
      description: ad.description || '',
      cta_text: ad.cta_text || 'Ver más',
      badge_text: ad.badge_text || '',
      logo_url: ad.logo_url || '',
      image_url: ad.image_url || '',
      target_url: ad.target_url || 'https://wa.me/57',
      default_message: ad.default_message || '',
      city_slugs: Array.isArray(ad.city_slugs) && ad.city_slugs.length > 0 ? ad.city_slugs : ['all'],
      plan_name: ad.plan_name || 'Mensual',
      price_cop: ad.price_cop ?? 140000,
      days: diffDays,
      priority: ad.priority ?? 10,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleCitySlug = (slug) => {
    setForm(prev => {
      if (slug === 'all') {
        return { ...prev, city_slugs: ['all'] };
      }
      const current = (prev.city_slugs || []).filter(s => s !== 'all');
      const exists = current.includes(slug);
      const next = exists ? current.filter(s => s !== slug) : [...current, slug];
      return { ...prev, city_slugs: next.length > 0 ? next : ['all'] };
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supabaseClient) return;
    if (!form.business_name.trim() || !form.target_url.trim()) {
      toast.error('Nombre del negocio y enlace destino son obligatorios.');
      return;
    }
    if (form.ad_format === 'banner_image' && !form.image_url.trim()) {
      toast.error('En formato Banner Imagen debes ingresar la URL de la imagen (1024×320 px).');
      return;
    }
    if (form.ad_format === 'card' && !form.title.trim()) {
      toast.error('En formato Tarjeta debes ingresar el título.');
      return;
    }

    setSaving(true);
    try {
      const citySlugs =
        Array.isArray(form.city_slugs) && form.city_slugs.length > 0
          ? form.city_slugs
          : ['all'];

      const basePayload = {
        business_name: form.business_name.trim(),
        ad_format: form.ad_format,
        title: form.ad_format === 'card' ? form.title.trim() : null,
        description: form.ad_format === 'card' ? form.description.trim() || null : null,
        cta_text: form.ad_format === 'card' ? form.cta_text.trim() || 'Ver más' : null,
        badge_text: form.ad_format === 'card' ? form.badge_text.trim() || null : null,
        logo_url: form.ad_format === 'card' ? form.logo_url.trim() || null : null,
        image_url: form.ad_format === 'banner_image' ? form.image_url.trim() : null,
        target_url: form.target_url.trim(),
        default_message: form.default_message.trim() || null,
        city_slugs: citySlugs.length > 0 ? citySlugs : ['all'],
        plan_name: form.plan_name,
        price_cop: Number(form.price_cop) || 0,
        priority: Number(form.priority) || 10,
        updated_at: new Date().toISOString(),
      };

      if (editingId) {
        const currentAd = ads.find(a => a.id === editingId);
        const startDate = currentAd?.starts_at ? new Date(currentAd.starts_at) : new Date();
        const endsAt = new Date(startDate.getTime() + Number(form.days || 30) * 86400000);

        const { error } = await supabaseClient
          .from('sponsored_ads')
          .update({
            ...basePayload,
            ends_at: endsAt.toISOString(),
          })
          .eq('id', editingId);
        if (error) throw error;
        toast.success('Pauta actualizada correctamente');
      } else {
        const startsAt = new Date();
        const endsAt = new Date(startsAt.getTime() + Number(form.days || 30) * 86400000);

        const { error } = await supabaseClient.from('sponsored_ads').insert({
          ...basePayload,
          is_active: true,
          starts_at: startsAt.toISOString(),
          ends_at: endsAt.toISOString(),
        });
        if (error) throw error;
        toast.success('Pauta creada y publicada en el carrusel');
      }

      setEditingId(null);
      setForm(INITIAL_FORM);
      await loadAds();
    } catch (err) {
      toast.error('No se pudo guardar la pauta: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (ad) => {
    try {
      const { error } = await supabaseClient
        .from('sponsored_ads')
        .update({ is_active: !ad.is_active, updated_at: new Date().toISOString() })
        .eq('id', ad.id);
      if (error) throw error;
      toast.success(ad.is_active ? 'Pauta pausada' : 'Pauta activada');
      await loadAds();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const deleteAd = async (id) => {
    try {
      const { error } = await supabaseClient.from('sponsored_ads').delete().eq('id', id);
      if (error) throw error;
      if (editingId === id) {
        cancelEdit();
      }
      toast.success('Pauta eliminada');
      await loadAds();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Publicidad · Al Día Colombia</h1>
        <p className="text-sm text-slate-400">
          Configura las pautas del carrusel principal. Los tarifarios, teléfonos y cuentas bancarias se configuran en la pestaña Parametrización.
        </p>
      </div>

      {/* Formulario nueva / editar pauta */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            {editingId ? (
              <>
                <Pencil className="h-4 w-4 text-amber-400" />
                Editando Pauta
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 text-blue-400" />
                Nueva Pauta Publicitaria
              </>
            )}
          </CardTitle>
          {editingId && (
            <Button type="button" variant="secondary" size="sm" onClick={cancelEdit} className="gap-1.5">
              <X className="h-3.5 w-3.5" />
              Cancelar edición
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Selector de formato */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setForm(p => ({ ...p, ad_format: 'card' }))}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  form.ad_format === 'card'
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-slate-700 bg-slate-900/40'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
                  <LayoutTemplate className="h-4 w-4 text-blue-400" />
                  Tarjeta con Logo + Texto
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  <strong>Solo el logo limpio</strong> en imagen cuadrada: <strong>200 × 200 px</strong> (PNG/JPG, sin texto ni tarjeta dibujada). La app arma el título y descripción aparte.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setForm(p => ({ ...p, ad_format: 'banner_image' }))}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  form.ad_format === 'banner_image'
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-slate-700 bg-slate-900/40'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
                  <ImageIcon className="h-4 w-4 text-emerald-400" />
                  Imagen Banner Completa (sin textos)
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Dimensión requerida: <strong>1024 × 320 px</strong> (proporción 3.2:1, PNG/JPG con todo el texto ya incluido en el arte).
                </p>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Nombre del negocio *</label>
                <input
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                  placeholder="Ej. CDA Los Andes"
                  value={form.business_name}
                  onChange={e => setForm(p => ({ ...p, business_name: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Enlace destino (WhatsApp / Web) *</label>
                <input
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                  placeholder="https://wa.me/573..."
                  value={form.target_url}
                  onChange={e => setForm(p => ({ ...p, target_url: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1.5">
                Ciudades donde se mostrará la pauta
              </label>
              <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <button
                  type="button"
                  onClick={() => toggleCitySlug('all')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                    (form.city_slugs || []).includes('all')
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'bg-slate-800/70 text-slate-300 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  🇨🇴 Todas (Nacional)
                </button>
                {cities.map(c => {
                  const selected = (form.city_slugs || []).includes(c.slug);
                  return (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => toggleCitySlug(c.slug)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                        selected
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-slate-800/70 text-slate-300 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1">
                Mensaje predeterminado al abrir WhatsApp (opcional)
              </label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                placeholder="Por defecto: Hola, vengo desde la app Al Día Colombia y quiero más información."
                value={form.default_message}
                onChange={e => setForm(p => ({ ...p, default_message: e.target.value }))}
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Si es un enlace web, la app agregará automáticamente <code>?utm_source=al_dia_colombia&amp;ref=al_dia_colombia</code>.
              </p>
            </div>

            {form.ad_format === 'card' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Título corto (máx. 45 chars) *</label>
                  <input
                    maxLength={45}
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                    placeholder="Revisión Técnico-Mecánica sin filas"
                    value={form.title}
                    onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">URL del Logo (200×200 px, opcional)</label>
                  <input
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                    placeholder="https://..."
                    value={form.logo_url}
                    onChange={e => setForm(p => ({ ...p, logo_url: e.target.value }))}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs text-slate-400 block mb-1">Descripción (máx. 95 chars)</label>
                  <input
                    maxLength={95}
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                    placeholder="Agenda hoy y recibe revisión de frenos gratis. Carros y motos."
                    value={form.description}
                    onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Texto de acción (pie de tarjeta)</label>
                  <input
                    maxLength={28}
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                    value={form.cta_text}
                    onChange={e => setForm(p => ({ ...p, cta_text: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Distintivo (opcional, ej. 10% DTO)</label>
                  <input
                    maxLength={20}
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                    value={form.badge_text}
                    onChange={e => setForm(p => ({ ...p, badge_text: e.target.value }))}
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="text-xs text-slate-400 block mb-1">
                  URL de la imagen Banner completa (Dimensión requerida: 1024 × 320 px, proporción 3.2:1) *
                </label>
                <input
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                  placeholder="https://.../banner-1024x320.png"
                  value={form.image_url}
                  onChange={e => setForm(p => ({ ...p, image_url: e.target.value }))}
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div className="md:col-span-2">
                <label className="text-xs text-slate-400 block mb-1">Plan sugerido</label>
                <select
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                  onChange={e => handlePlanChange(Number(e.target.value))}
                  defaultValue={2}
                >
                  {plans.map((p, idx) => (
                    <option key={p.id || p.name} value={idx}>
                      {p.name} ({p.duration_days} días · {p.scope_label}) · {formatCurrency(p.price_cop)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Duración (días)</label>
                <input
                  type="number"
                  min={1}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                  value={form.days}
                  onChange={e => setForm(p => ({ ...p, days: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Valor (COP)</label>
                <input
                  type="number"
                  min={0}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100"
                  value={form.price_cop}
                  onChange={e => setForm(p => ({ ...p, price_cop: Number(e.target.value) }))}
                />
              </div>
            </div>

            <Button type="submit" disabled={saving} className="gap-2">
              {editingId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {saving ? 'Guardando...' : editingId ? 'Guardar Cambios' : 'Publicar Pauta'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Listado de pautas */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pautas Registradas ({ads.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="text-sm text-slate-400">Cargando...</p>
          ) : ads.length === 0 ? (
            <p className="text-sm text-slate-400">No hay pautas registradas todavía.</p>
          ) : (
            ads.map(ad => (
              <div
                key={ad.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-800 bg-slate-900/50"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-100">{ad.business_name}</span>
                    <Badge variant={ad.is_active ? 'success' : 'secondary'}>
                      {ad.is_active ? 'Activa' : 'Pausada'}
                    </Badge>
                    <Badge variant="outline">
                      {ad.ad_format === 'banner_image' ? 'Banner 1024×320' : 'Tarjeta'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-400">
                    {ad.title || 'Imagen gráfica completa'} • Ciudades: {(ad.city_slugs || ['all']).join(', ')} • {ad.plan_name} ({formatCurrency(ad.price_cop || 0)})
                  </p>
                  <p className="text-xs text-slate-500">
                    Vence: {new Date(ad.ends_at).toLocaleDateString('es-CO')} • Clics: <strong className="text-slate-300">{ad.clicks_count || 0}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={ad.target_url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
                    title="Abrir destino"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <Button variant="secondary" size="sm" onClick={() => startEdit(ad)} title="Editar pauta">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => toggleActive(ad)} title="Activar/Pausar">
                    <Power className="h-4 w-4" />
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => deleteAd(ad.id)} title="Eliminar">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
