/**
 * Project Registry for Orbit Manager.
 * Defines project schemas, default templates, and module configurations.
 */

export const DEFAULT_PROJECT_TEMPLATES = [
  {
    id: 'zenda',
    name: 'Zenda',
    tagline: 'Administración Central, Organizaciones, Cajas y Facturación',
    color: '#3b82f6', // Blue
    icon: 'Building2',
    category: 'Fintech / ERP',
    supabaseUrl: 'https://gwpwntdwogxzmtegaaom.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd3cHdudGR3b2d4em10ZWdhYW9tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDQ2NzAyMjAsImV4cCI6MjA2MDI0NjIyMH0.kN83W-jHuNS6GX7kYCaBxx-1k3X964rkhdKAGaza8G4',
    authTable: 'soporte_usuarios',
    defaultEmail: 'soporte@zenda.com',
    workspaceType: 'zenda',
    favorite: true,
  },
  {
    id: 'tenderito',
    name: 'Tenderito',
    tagline: 'Gestión de Tenderos, Clientes, Cuentas, Publicidad y Suscripciones',
    color: '#10b981', // Emerald
    icon: 'Store',
    category: 'Retail / B2C',
    supabaseUrl: '',
    anonKey: '',
    authTable: null,
    defaultEmail: '',
    workspaceType: 'tenderito',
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
    authTable: null,
    defaultEmail: '',
    workspaceType: 'generic',
    favorite: false,
  },
];
