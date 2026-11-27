import React, { createContext, useContext, useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { DEFAULT_PROJECT_TEMPLATES } from '@/lib/projectRegistry';
import { resolveBrandTheme } from '@/lib/brandThemes';
import { toast } from 'sonner';

const PROJECTS_STORAGE_KEY = 'orbit_projects_v2';
const ACTIVE_PROJECT_STORAGE_KEY = 'orbit_active_project_id';

const ProjectContext = createContext(null);

const TEMPLATES_BY_ID = Object.fromEntries(DEFAULT_PROJECT_TEMPLATES.map((t) => [t.id, t]));

/**
 * Strips Supabase credentials from `.env`-managed projects before writing to localStorage
 * so URLs and Anon Keys from `.env` are never cached in browser storage.
 */
function sanitizeProjectsForStorage(list) {
  return list.map((proj) => {
    const tpl = TEMPLATES_BY_ID[proj.id];
    const hasEnvCredentials = Boolean(tpl?.supabaseUrl && tpl?.anonKey);
    if (!hasEnvCredentials) {
      const { managedByEnv: _ignored, ...rest } = proj;
      return rest;
    }
    const { supabaseUrl: _u, anonKey: _k, managedByEnv: _m, ...metadataOnly } = proj;
    return metadataOnly;
  });
}

function hydrateProjectsFromEnv(storedList) {
  const storedById = Object.fromEntries((storedList || []).map((p) => [p.id, p]));

  const mergedBuiltIns = DEFAULT_PROJECT_TEMPLATES.map((tpl) => {
    const stored = storedById[tpl.id] || {};
    const hasEnv = Boolean(tpl.supabaseUrl && tpl.anonKey);
    return {
      ...stored,
      ...tpl,
      // Prefer non-empty `.env` credentials; only fall back to stored if `.env` is empty
      supabaseUrl: tpl.supabaseUrl || stored.supabaseUrl || '',
      anonKey: tpl.anonKey || stored.anonKey || '',
      defaultEmail: tpl.defaultEmail || stored.defaultEmail || '',
      tagline: stored.tagline || tpl.tagline,
      managedByEnv: hasEnv,
    };
  });

  const customProjects = (storedList || [])
    .filter((p) => !TEMPLATES_BY_ID[p.id])
    .map((p) => ({ ...p, managedByEnv: false }));

  return [...mergedBuiltIns, ...customProjects];
}

function loadInitialProjects() {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const hydrated = hydrateProjectsFromEnv(Array.isArray(parsed) ? parsed : []);
    // Purge any previously cached `.env` credentials from localStorage immediately
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(sanitizeProjectsForStorage(hydrated)));
    return hydrated;
  } catch (e) {
    console.warn('Error leyendo proyectos de localStorage:', e);
    const fallback = hydrateProjectsFromEnv([]);
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(sanitizeProjectsForStorage(fallback)));
    return fallback;
  }
}

export function ProjectProvider({ children }) {
  const [projects, setProjects] = useState(loadInitialProjects);
  const [activeProjectId, setActiveProjectId] = useState(() => {
    return localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY) || null;
  });

  // Cache of Supabase client instances per project + credentials signature
  const clientsCacheRef = useRef(new Map());

  const activeProject = useMemo(() => {
    if (!activeProjectId) return null;
    return projects.find((p) => p.id === activeProjectId) || null;
  }, [projects, activeProjectId]);

  const brandTheme = useMemo(() => resolveBrandTheme(activeProject), [activeProject]);

  // Apply active app's brand theme to document root
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.brand = brandTheme.key;
    root.style.setProperty('--brand-primary', brandTheme.primary);
    root.style.setProperty('--brand-primary-hover', brandTheme.primaryHover);
    root.style.setProperty('--brand-accent', brandTheme.accent);
    root.style.setProperty('--brand-bg', brandTheme.bg);
    root.style.setProperty('--brand-surface', brandTheme.surface);
    root.style.setProperty('--brand-border', brandTheme.border);
    root.style.setProperty('--brand-glow', brandTheme.glow);
  }, [brandTheme]);

  const supabaseClient = useMemo(() => {
    if (!activeProject || !activeProject.supabaseUrl || !activeProject.anonKey) {
      return null;
    }

    const url = activeProject.supabaseUrl.trim();
    const key = activeProject.anonKey.trim();
    const cacheKey = `${activeProject.id}::${url}::${key}`;

    if (clientsCacheRef.current.has(cacheKey)) {
      return clientsCacheRef.current.get(cacheKey);
    }

    try {
      const client = createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          storageKey: `orbit-supabase-auth-${activeProject.id}`,
        },
      });
      clientsCacheRef.current.set(cacheKey, client);
      return client;
    } catch (err) {
      console.error(`Error inicializando Supabase para ${activeProject.name}:`, err);
      return null;
    }
  }, [activeProject]);

  const persistProjects = useCallback((newList) => {
    setProjects(newList);
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(sanitizeProjectsForStorage(newList)));
  }, []);

  const selectProject = useCallback((id) => {
    setActiveProjectId(id);
    if (id) {
      localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_PROJECT_STORAGE_KEY);
    }
  }, []);

  const saveProject = useCallback(
    async (projectData) => {
      const list = [...projects];
      const index = list.findIndex((p) => p.id === projectData.id);

      if (index >= 0) {
        list[index] = { ...list[index], ...projectData };
        toast.success(`Proyecto "${projectData.name}" actualizado`);
      } else {
        list.push({
          ...projectData,
          id:
            projectData.id ||
            projectData.name
              .toLowerCase()
              .replace(/\s+/g, '-')
              .replace(/[^a-z0-9-]/g, ''),
        });
        toast.success(`Proyecto "${projectData.name}" agregado a Orbit`);
      }

      persistProjects(list);
    },
    [projects, persistProjects]
  );

  const deleteProject = useCallback(
    async (id) => {
      const list = projects.filter((p) => p.id !== id);
      persistProjects(list);
      if (activeProjectId === id) {
        selectProject(null);
      }
      toast.success('Conexión de proyecto eliminada');
    },
    [projects, activeProjectId, persistProjects, selectProject]
  );

  const testProjectConnection = useCallback(async (url, key) => {
    if (!url || !key) return { success: false, error: 'URL y Anon Key requeridos' };
    try {
      const testClient = createClient(url.trim(), key.trim(), {
        auth: { persistSession: false },
      });
      const { error } = await testClient.auth.getSession();
      if (error && error.status !== 400 && error.status !== 401) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, []);

  return (
    <ProjectContext.Provider
      value={{
        projects,
        activeProject,
        activeProjectId,
        brandTheme,
        supabaseClient,
        selectProject,
        saveProject,
        deleteProject,
        testProjectConnection,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export const useProject = () => {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error('useProject debe usarse dentro de un ProjectProvider');
  }
  return ctx;
};
