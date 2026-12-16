/**
 * Project Registry for Orbit Manager.
 * Reads Supabase URLs, Anon Keys, and default emails directly from `import.meta.env.VITE_*`
 * so Vite statically inlines them at build time without storing credentials in browser cache.
 */

export const DEFAULT_PROJECT_TEMPLATES = [
  {
    id: 'zenda',
    name: 'Zenda',
    tagline: 'Administración Central, Organizaciones, Cajas y Facturación',
    color: '#EE272D', // Official Zenda Scarlet
    logo: '/brands/zenda.png',
    icon: 'Building2',
    category: 'Fintech / ERP',
    supabaseUrl: (import.meta.env.VITE_ZENDA_SUPABASE_URL || '').trim(),
    anonKey: (import.meta.env.VITE_ZENDA_SUPABASE_ANON_KEY || '').trim(),
    authTable: 'soporte_usuarios',
    defaultEmail: (import.meta.env.VITE_ZENDA_DEFAULT_EMAIL || 'soporte@zenda.com').trim(),
    workspaceType: 'zenda',
    favorite: true,
  },
  {
    id: 'tenderito',
    name: 'Tenderito',
    tagline: 'Gestión de Tenderos, Clientes, Cuentas, Publicidad y Suscripciones',
    color: '#FF6B00', // Official Tenderito Warm Orange
    logo: '/brands/tenderito.png',
    icon: 'Store',
    category: 'Retail / B2C',
    supabaseUrl: (import.meta.env.VITE_TENDERITO_SUPABASE_URL || '').trim(),
    anonKey: (import.meta.env.VITE_TENDERITO_SUPABASE_ANON_KEY || '').trim(),
    authTable: null,
    defaultEmail: (import.meta.env.VITE_TENDERITO_DEFAULT_EMAIL || '').trim(),
    workspaceType: 'tenderito',
    favorite: true,
  },
  {
    id: 'al-dia-colombia',
    name: 'Al Día Colombia',
    tagline: 'Plataforma Digital de Noticias y Suscriptores',
    color: '#3B82F6', // Official Al Día Colombia Electric Blue
    logo: '/brands/al-dia-colombia.png',
    icon: 'Newspaper',
    category: 'Medios / Media',
    supabaseUrl: (import.meta.env.VITE_ALDIA_SUPABASE_URL || '').trim(),
    anonKey: (import.meta.env.VITE_ALDIA_SUPABASE_ANON_KEY || '').trim(),
    authTable: null,
    defaultEmail: (import.meta.env.VITE_ALDIA_DEFAULT_EMAIL || 'support_adc@admin.com').trim(),
    workspaceType: 'al-dia-colombia',
    favorite: false,
  },
];
