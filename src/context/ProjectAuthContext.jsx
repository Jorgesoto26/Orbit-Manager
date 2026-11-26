import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useProject } from '@/context/ProjectContext';
import { toast } from 'sonner';

const ProjectAuthContext = createContext(null);

export function ProjectAuthProvider({ children }) {
  const { activeProject, supabaseClient } = useProject();
  const [session, setSession] = useState(null);
  const [supportProfile, setSupportProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const verifyUserAccess = useCallback(
    async (user) => {
      if (!user || !supabaseClient || !activeProject) {
        setSupportProfile(null);
        return null;
      }

      // If project specifies an auth verification table (e.g. Zenda -> 'soporte_usuarios')
      if (activeProject.authTable) {
        try {
          const { data, error } = await supabaseClient
            .from(activeProject.authTable)
            .select('*')
            .eq('id', user.id)
            .maybeSingle();

          if (error) {
            console.warn(`Error verificando ${activeProject.authTable}:`, error.message);
          }

          if (!data) {
            await supabaseClient.auth.signOut();
            toast.error('Acceso denegado', {
              description: `Tu usuario no está autorizado en ${activeProject.name}.`,
            });
            setSupportProfile(null);
            return null;
          }

          if (data.activo !== true) {
            await supabaseClient.auth.signOut();
            toast.error('Cuenta inhabilitada', {
              description: `Tu acceso en ${activeProject.name} ha sido suspendido.`,
            });
            setSupportProfile(null);
            return null;
          }

          setSupportProfile(data);
          return data;
        } catch (err) {
          console.error('Error en verifyUserAccess:', err);
          setSupportProfile(null);
          return null;
        }
      }

      // For projects without a dedicated support table, authenticated Supabase user is valid
      const fallbackProfile = {
        id: user.id,
        nombre: user.user_metadata?.nombre || user.email?.split('@')[0] || 'Superusuario',
        email: user.email,
        rol_soporte: 'superadmin',
        activo: true,
      };
      setSupportProfile(fallbackProfile);
      return fallbackProfile;
    },
    [supabaseClient, activeProject]
  );

  useEffect(() => {
    let mounted = true;

    if (!supabaseClient || !activeProject) {
      setSession(null);
      setSupportProfile(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    supabaseClient.auth.getSession().then(async ({ data: { session: sess } }) => {
      if (!mounted) return;
      setSession(sess);
      if (sess?.user) {
        await verifyUserAccess(sess.user);
      } else {
        setSupportProfile(null);
      }
      if (mounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange(async (_event, newSession) => {
      if (!mounted) return;
      setSession(newSession);
      if (newSession?.user) {
        await verifyUserAccess(newSession.user);
      } else {
        setSupportProfile(null);
      }
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabaseClient, activeProject, verifyUserAccess]);

  const signIn = async (email, password) => {
    if (!supabaseClient || !activeProject) {
      return { success: false, error: new Error('Proyecto no configurado con Supabase') };
    }

    setLoading(true);
    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      const profile = await verifyUserAccess(data.user);
      if (!profile) {
        throw new Error(`No tienes permisos de administrador en ${activeProject.name}.`);
      }

      toast.success(`Sesión iniciada en ${activeProject.name}`, {
        description: `Bienvenido, ${profile.nombre || email}`,
      });

      return { success: true };
    } catch (err) {
      toast.error('Error al iniciar sesión', {
        description: err.message || 'Credenciales incorrectas.',
      });
      return { success: false, error: err };
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    if (!supabaseClient) return;
    try {
      await supabaseClient.auth.signOut();
      setSession(null);
      setSupportProfile(null);
      toast.info(`Sesión cerrada en ${activeProject?.name || 'proyecto'}`);
    } catch (err) {
      console.error('Error cerrando sesión:', err);
    }
  };

  const isAuthenticated = !!session && !!supportProfile;

  return (
    <ProjectAuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        supportProfile,
        loading,
        signIn,
        signOut,
        isAuthenticated,
      }}
    >
      {children}
    </ProjectAuthContext.Provider>
  );
}

export const useProjectAuth = () => useContext(ProjectAuthContext);
