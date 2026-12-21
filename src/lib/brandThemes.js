/**
 * Authentic Brand Theme Registry for Orbit Manager.
 * Maps each connected app to its official colors, surfaces, and logo.
 */

export const BRAND_THEMES = {
  orbit: {
    key: 'orbit',
    name: 'Orbit Manager',
    subtitle: 'Manager Hub',
    logo: null,
    primary: '#6366f1',
    primaryHover: '#4f46e5',
    accent: '#06b6d4',
    bg: '#090d16',
    surface: '#0f172a',
    border: 'rgba(148, 163, 184, 0.16)',
    glow: 'rgba(99, 102, 241, 0.28)',
    badgeText: '#a5b4fc',
  },
  zenda: {
    key: 'zenda',
    name: 'Zenda',
    subtitle: 'Fintech / ERP',
    logo: '/brands/zenda.png',
    isLight: true,
    // Official Zendapp Scarlet + Glassmorphism Light + Carbon (#1E1E1F)
    primary: '#EE272D',
    primaryHover: '#D81E24',
    accent: '#1E1E1F',
    bg: '#F4F5F7',
    surface: 'rgba(255, 255, 255, 0.88)',
    border: '#D8DCE4',
    glow: 'rgba(238, 39, 45, 0.16)',
    badgeText: '#EE272D',
  },
  tenderito: {
    key: 'tenderito',
    name: 'Tenderito',
    subtitle: 'Tienda de Barrio',
    logo: '/brands/tenderito.png',
    isLight: true,
    // Official Tenderito Warm Orange + Light Background (#F7F9FC)
    primary: '#FF6B00',
    primaryHover: '#E85D00',
    accent: '#16834A',
    bg: '#F7F9FC',
    surface: '#FFFFFF',
    border: '#E8EDF3',
    glow: 'rgba(255, 107, 0, 0.16)',
    badgeText: '#E85D00',
  },
  'al-dia-colombia': {
    key: 'al-dia-colombia',
    name: 'Al Día Colombia',
    subtitle: 'Deep Space Blue',
    logo: '/brands/al-dia-colombia.png',
    // Official Al Día Colombia Midnight Blue + Electric Blue + Amber
    primary: '#3B82F6',
    primaryHover: '#2563EB',
    accent: '#F59E0B',
    bg: '#0B0F19',
    surface: '#111827',
    border: 'rgba(59, 130, 246, 0.26)',
    glow: 'rgba(59, 130, 246, 0.28)',
    badgeText: '#93C5FD',
  },
};

export function resolveBrandTheme(project) {
  if (!project) return BRAND_THEMES.orbit;
  const byId = BRAND_THEMES[project.id];
  if (byId) return byId;
  const byWorkspace = BRAND_THEMES[project.workspaceType];
  if (byWorkspace) return byWorkspace;

  return {
    ...BRAND_THEMES.orbit,
    key: project.id || 'custom',
    name: project.name || 'Proyecto',
    subtitle: project.category || 'Workspace',
    logo: project.logo || null,
    primary: project.color || BRAND_THEMES.orbit.primary,
    primaryHover: project.color || BRAND_THEMES.orbit.primaryHover,
    glow: `${project.color || '#6366f1'}40`,
  };
}
