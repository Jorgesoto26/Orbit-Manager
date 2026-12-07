import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useProject } from '@/context/ProjectContext';
import { setZendaSupabaseClient } from '@/modules/zenda/lib/zendaClient';

const SupportContext = createContext(null);

export function SupportProvider({ children }) {
  const { supabaseClient, activeProject } = useProject();

  // Sincronizar inmediatamente el cliente activo para los servicios de Zenda
  if (activeProject?.workspaceType === 'zenda' && supabaseClient) {
    setZendaSupabaseClient(supabaseClient);
  }

  const [selectedOrgId, setSelectedOrgIdState] = useState(() => {
    return localStorage.getItem('zenda_support_active_org_id') || null;
  });
  const [selectedOrg, setSelectedOrg] = useState(null);
  const [loadingOrg, setLoadingOrg] = useState(false);

  const fetchOrgDetails = useCallback(
    async (orgId) => {
      if (!orgId || !supabaseClient || activeProject?.workspaceType !== 'zenda') {
        setSelectedOrg(null);
        return;
      }
      setLoadingOrg(true);
      try {
        const { data, error } = await supabaseClient
          .from('organizaciones')
          .select(`
            *,
            admin:profiles!organizaciones_admin_id_fkey(
              id,
              nombre,
              apellido,
              email,
              telefono
            )
          `)
          .eq('id', orgId)
          .maybeSingle();

        if (!error && data) {
          setSelectedOrg(data);
        } else {
          const { data: simpleData } = await supabaseClient
            .from('organizaciones')
            .select('*')
            .eq('id', orgId)
            .maybeSingle();
          setSelectedOrg(simpleData || null);
        }
      } catch (err) {
        console.warn('Error fetching selected organization:', err);
      } finally {
        setLoadingOrg(false);
      }
    },
    [supabaseClient, activeProject]
  );

  const setSelectedOrgId = (id) => {
    if (id) {
      localStorage.setItem('zenda_support_active_org_id', id);
    } else {
      localStorage.removeItem('zenda_support_active_org_id');
    }
    setSelectedOrgIdState(id);
    fetchOrgDetails(id);
  };

  const clearSelectedOrg = () => {
    setSelectedOrgId(null);
  };

  useEffect(() => {
    if (activeProject?.workspaceType === 'zenda' && supabaseClient) {
      setZendaSupabaseClient(supabaseClient);
      if (selectedOrgId) {
        fetchOrgDetails(selectedOrgId);
      }
    }
  }, [selectedOrgId, fetchOrgDetails, supabaseClient, activeProject]);

  const value = {
    selectedOrgId,
    selectedOrg,
    setSelectedOrgId,
    clearSelectedOrg,
    loadingOrg,
    isOrgSelected: Boolean(selectedOrgId),
    refreshSelectedOrg: () => fetchOrgDetails(selectedOrgId),
  };

  return <SupportContext.Provider value={value}>{children}</SupportContext.Provider>;
}

export function useSupport() {
  const context = useContext(SupportContext);
  if (!context) {
    throw new Error('useSupport debe ser usado dentro de un SupportProvider');
  }
  return context;
}
