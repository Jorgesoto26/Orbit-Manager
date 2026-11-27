/**
 * Project Registry for Orbit Manager.
 * Reads Supabase URLs, Anon Keys, and default emails from Vite `.env` variables
 * so no credentials are hardcoded in source control or persisted in browser cache.
 */

const env = import.meta.env || {};

export const DEFAULT_PROJECT_TEMPLATES = [
  {
    id: 'zenda',
    name: 'Zenda',
    tagline: 'Administración Central, Organizaciones, Cajas y Facturación',
    color: '#EE272D', // Official Zenda Scarlet
    logo: '/brands/zenda.png',
    icon: 'Building2',
    category: 'Fintech / ERP',
    supabaseUrl: (env.VITE_ZENDA_SUPABASE_URL || '').trim(),
    anonKey: (env.VITE_ZENDA_SUPABASE_ANON_KEY || '').trim(),
    authTable: 'soporte_usuarios',
    defaultEmail: (env.VITE_ZENDA_DEFAULT_EMAIL || 'soporte@zenda.com').trim(),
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
    supabaseUrl: (env.VITE_TENDERITO_SUPABASE_URL || '').trim(),
    anonKey: (env.VITE_TENDERITO_SUPABASE_ANON_KEY || '').trim(),
    authTable: null,
    defaultEmail: (env.VITE_TENDERITO_DEFAULT_EMAIL || '').trim(),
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
    supabaseUrl: (env.VITE_ALDIA_SUPABASE_URL || '').trim(),
    anonKey: (env.VITE_ALDIA_SUPABASE_ANON_KEY || '').trim(),
    authTable: null,
    defaultEmail: (env.VITE_ALDIA_DEFAULT_EMAIL || '').trim(),
    workspaceType: 'generic',
    favorite: false,
  },
];
