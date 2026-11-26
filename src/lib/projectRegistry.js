/**
 * Project Registry for Orbit Manager.
 * Defines project schemas, default templates, and seed configurations.
 */

export const DEFAULT_PROJECT_TEMPLATES = [
  {
    id: 'zenda',
    name: 'Zenda',
    tagline: 'Facturación, Nómina y Soporte B2B',
    color: '#3b82f6', // Blue
    icon: 'Building2',
    category: 'Fintech / ERP',
    supabaseUrl: 'https://gwpwntdwogxzmtegaaom.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd3cHdudGR3b2d4em10ZWdhYW9tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDQ2NzAyMjAsImV4cCI6MjA2MDI0NjIyMH0.kN83W-jHuNS6GX7kYCaBxx-1k3X964rkhdKAGaza8G4',
    serviceRoleKey: '',
    modules: ['overview', 'users', 'explorer', 'organizaciones', 'facturacion', 'sql'],
    favorite: true,
  },
  {
    id: 'tenderito',
    name: 'Tenderito',
    tagline: 'Ecosistema de Tenderos y Pedidos',
    color: '#10b981', // Emerald
    icon: 'Store',
    category: 'Retail / B2C',
    supabaseUrl: '',
    anonKey: '',
    serviceRoleKey: '',
    modules: ['overview', 'users', 'explorer', 'pedidos', 'comercios', 'sql'],
    favorite: true,
  },
  {
    id: 'al-dia-colombia',
    name: 'Al Día Colombia',
    tagline: 'Plataforma Digital de Noticias y Suscriptores',
    color: '#f59e0b', // Amber
    icon: 'Newspaper',
    category: 'Medios / Media',
    supabaseUrl: '',
    anonKey: '',
    serviceRoleKey: '',
    modules: ['overview', 'users', 'explorer', 'noticias', 'suscriptores', 'sql'],
    favorite: false,
  },
];
