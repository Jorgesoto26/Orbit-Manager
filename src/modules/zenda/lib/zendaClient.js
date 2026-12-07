let currentZendaClient = null;

export function setZendaSupabaseClient(client) {
  currentZendaClient = client || null;
}

export function getZendaSupabaseClient() {
  return currentZendaClient;
}

/**
 * Proxy que delega todas las llamadas de servicios Zenda al cliente Supabase
 * activo en Orbit-Manager (ProjectContext).
 */
export const supabase = new Proxy(
  {},
  {
    get(_target, prop) {
      if (!currentZendaClient) {
        throw new Error('Cliente Supabase de Zenda no inicializado.');
      }
      const value = currentZendaClient[prop];
      return typeof value === 'function' ? value.bind(currentZendaClient) : value;
    },
  }
);
