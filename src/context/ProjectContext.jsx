import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useBiometricAuth } from '@/context/BiometricAuthContext';
import { toast } from 'sonner';

const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const { decryptedProjects, persistProjects, isLocked } = useBiometricAuth();
  const [activeProjectId, setActiveProjectId] = useState(() => {
    return localStorage.getItem('orbit_active_project_id') || 'zenda';
  });

  // Keep track of active project metadata
  const activeProject = useMemo(() => {
    if (!decryptedProjects || decryptedProjects.length === 0) return null;
    return decryptedProjects.find(p => p.id === activeProjectId) || decryptedProjects[0];
  }, [decryptedProjects, activeProjectId]);

  // Dynamically initialize the active Supabase client
  const supabaseClient = useMemo(() => {
    if (!activeProject || !activeProject.supabaseUrl || !activeProject.anonKey) {
      return null;
    }

    try {
      // If serviceRoleKey is configured, use it for superadmin privileges
      const keyToUse = activeProject.serviceRoleKey?.trim() || activeProject.anonKey?.trim();
      return createClient(activeProject.supabaseUrl.trim(), keyToUse, {
        auth: {
          persistSession: false, // Prevents session collision across different projects
          autoRefreshToken: false,
        },
      });
    } catch (err) {
      console.error(`Error inicializando Supabase para ${activeProject.name}:`, err);
      return null;
    }
  }, [activeProject]);

  // Switch to another project
  const selectProject = (id) => {
    setActiveProjectId(id);
    localStorage.setItem('orbit_active_project_id', id);
  };

  // Update or Add a project
  const saveProject = async (projectData) => {
    const list = [...decryptedProjects];
    const index = list.findIndex(p => p.id === projectData.id);

    if (index >= 0) {
      list[index] = { ...list[index], ...projectData };
      toast.success(`Proyecto "${projectData.name}" actualizado`);
    } else {
      list.push({
        ...projectData,
        id: projectData.id || projectData.name.toLowerCase().replace(/\s+/g, '-'),
      });
      toast.success(`Proyecto "${projectData.name}" agregado a Orbit`);
    }

    await persistProjects(list);
  };

  // Delete a project connection
  const deleteProject = async (id) => {
    const list = decryptedProjects.filter(p => p.id !== id);
    await persistProjects(list);
    if (activeProjectId === id && list.length > 0) {
      selectProject(list[0].id);
    }
    toast.success('Conexión de proyecto eliminada');
  };

  // Test connection to any Supabase instance
  const testProjectConnection = async (url, key) => {
    if (!url || !key) return { success: false, error: 'URL y Key requeridos' };
    try {
      const testClient = createClient(url.trim(), key.trim(), {
        auth: { persistSession: false },
      });
      // Ping check via health request or quick metadata call
      const { data, error } = await testClient.auth.getSession();
      if (error && error.status !== 400 && error.status !== 401) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  return (
    <ProjectContext.Provider
      value={{
        projects: decryptedProjects,
        activeProject,
        activeProjectId,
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

export const useProject = () => useContext(ProjectContext);
