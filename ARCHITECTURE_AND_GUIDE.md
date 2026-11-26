# Orbit Manager — Arquitectura, Estado Actual y Reglas para Colaboradores

> **Propósito de este documento:** Servir como fuente única de verdad para cualquier desarrollador o agente de IA que trabaje en `Orbit-Manager`. **No modificar las decisiones arquitectónicas base** descritas aquí sin aprobación explícita.

---

## 1. Visión y Objetivo del Proyecto

**Orbit Manager** es una **PWA (Progressive Web App) Mobile-First** diseñada como centro de control único ("estilo Odoo / Supabase Studio") para administrar múltiples aplicaciones independientes (**Zenda**, **Tenderito**, **Al Día Colombia** y futuros proyectos), evitando crear y mantener un panel web administrativo separado por cada app.

### Principios Fundamentales (Innegociables)
1. **Un solo Manager, múltiples bases de datos Supabase**: Cada app tiene su propio proyecto en Supabase (URL + Anon Key) y su propio repositorio en GitHub.
2. **Autenticación real por proyecto (Respeto estricto a RLS)**:
   - **NO** se utiliza un PIN maestro único ni `service_role` keys expuestas para saltarse políticas RLS.
   - Al entrar a un proyecto (ej. Zenda o Tenderito), el usuario **debe autenticarse con el superusuario de esa base de datos** (ej. `soporte@zenda.com` en Zenda), cumpliendo las políticas RLS nativas de cada Supabase.
3. **Sesiones aisladas**: Puedes estar autenticado simultáneamente en Zenda, Tenderito y otras apps sin que sus sesiones colisionen.
4. **Módulos Universales + Módulos Específicos por App**:
   - Lo genérico (explorador de tablas, consola RPC, ajustes) vive en `src/pages/`.
   - La lógica de negocio propia de cada app vive aislada en `src/modules/<app>/`.

---

## 2. Stack Tecnológico

- **Frontend**: React 19 + Vite (`v8.3.8`) + `react-router-dom`
- **Estilos**: Tailwind CSS v4 (`@tailwindcss/postcss`), tema oscuro Mobile-First con barra inferior táctil en móvil y sidebar en escritorio
- **Backend / BaaS**: `@supabase/supabase-js` (instanciación dinámica por proyecto)
- **UI & Notificaciones**: `lucide-react`, `sonner`, `class-variance-authority`, `clsx`, `tailwind-merge`
- **PWA & Red Local**: `public/manifest.json`, `public/sw.js` y `@vitejs/plugin-basic-ssl` (HTTPS local en puerto `5176`, `host: '0.0.0.0'`)

---

## 3. Lo que ya está construido

### A. Motor Multi-Proyecto y Autenticación
- [`src/lib/projectRegistry.js`](src/lib/projectRegistry.js): Define `DEFAULT_PROJECT_TEMPLATES` con `zenda`, `tenderito` y `al-dia-colombia`, incluyendo `workspaceType` (`'zenda'`, `'tenderito'`, `'generic'`), `authTable` y `defaultEmail`.
- [`src/context/ProjectContext.jsx`](src/context/ProjectContext.jsx):
  - Persiste la lista de proyectos en `localStorage` (`orbit_projects_v2`).
  - Instancia y cachea un cliente Supabase independiente por proyecto usando `storageKey: 'orbit-supabase-auth-' + project.id`.
- [`src/context/ProjectAuthContext.jsx`](src/context/ProjectAuthContext.jsx):
  - Gestiona `session`, `user`, `supportProfile`, `signIn` y `signOut` para el proyecto activo.
  - Si el proyecto define `authTable` (como `soporte_usuarios` en Zenda), valida que el usuario exista en esa tabla y tenga `activo === true` antes de conceder acceso.
- [`src/pages/ProjectLogin.jsx`](src/pages/ProjectLogin.jsx): Pantalla de login contextual por proyecto cuando no hay sesión activa en ese Supabase.

### B. Shell, Navegación y Hub
- [`src/pages/OrbitHub.jsx`](src/pages/OrbitHub.jsx): Pantalla principal (Launcher) con tarjetas de cada aplicación, estado de configuración y acceso directo.
- [`src/components/layout/OrbitLayout.jsx`](src/components/layout/OrbitLayout.jsx): Barra superior con selector rápido de proyecto (`ProjectSwitcherModal.jsx`), indicador de sesión activa y **menú dinámico** según `activeProject.workspaceType`.
- [`src/pages/ProjectSettings.jsx`](src/pages/ProjectSettings.jsx): Edición de `supabaseUrl`, `anonKey`, `defaultEmail`, `authTable`, prueba de conexión y exportación JSON.
- [`src/App.jsx`](src/App.jsx): Enrutamiento protegido con `ProjectProtectedRoute` por cada workspace.

### C. Módulo Zenda (`src/modules/zenda/`)
- `ZendaDashboard.jsx`: Métricas de organizaciones, admins, vendedores, cajas abiertas, cartera y actividad reciente (usa RPC `manager_get_dashboard_metrics` con fallback a consultas directas).
- `ZendaOrganizaciones.jsx`: CRUD de `organizaciones` (crear, editar, activar/suspender, eliminar).
- `ZendaFacturacion.jsx`: Listado de `facturas_organizaciones` (con fallback a `facturas`) y aprobación/rechazo de pagos.
- `ZendaAdministradores.jsx`: Gestión de `profiles` con `rol = 'admin'` y toggle de estado `activo`.
- `ZendaUsuarios.jsx`: Listado y activación/suspensión de `profiles` (vendedores/usuarios).
- `ZendaAuditoria.jsx`: Consulta de `auditoria_soporte` y estado de `cajas`.

### D. Módulo Tenderito (`src/modules/tenderito/`)
Construido sobre el esquema SQL de `tenderito/supabase/`:
- `TenderitoDashboard.jsx`: Métricas de `stores` (por plan `free`, `basic`, `pro`), `customers` y cartera activa en `credits`.
- `TenderitoTenderos.jsx`: Listado de `stores` + `profiles` y modal para actualizar plan y estado de suscripción.
- `TenderitoClientes.jsx`: Directorio y búsqueda de `customers` por nombre, documento o teléfono.
- `TenderitoCuentas.jsx`: Pestañas para consultar `credits` y `payments` (abonos).
- `TenderitoSuscripciones.jsx`: Visualización de `subscription_plans` y edición en vivo de `app_config` (WhatsApp de soporte, días de gracia, parámetros/estados).

### E. Módulos Universales (`src/pages/`)
Disponibles para cualquier proyecto conectado:
- `ProjectDashboard.jsx`: Diagnóstico básico de conexión y latencia.
- `DataExplorer.jsx`: Explorador genérico de tablas con paginación, visor JSON y eliminación de filas.
- `AuthUsers.jsx`: Consulta de usuarios y envío de correos de recuperación.
- `SqlConsole.jsx`: Ejecución de funciones RPC remotas con parámetros JSON.

---

## 4. Reglas Estrictas para Colaboradores y Agentes de IA

Si vas a agregar funcionalidades o módulos nuevos, **cumple obligatoriamente** estas reglas:

1. **Nunca uses un cliente Supabase estático**:
   - **Prohibido** crear un `src/lib/supabase.js` con una URL fija.
   - Todo servicio o página debe obtener el cliente activo mediante `const { supabaseClient } = useProject();`.
2. **No reintroducir bloqueo por PIN Maestro**:
   - El acceso inicial debe ir directo a `OrbitHub`. La seguridad la gobierna el login de Supabase + RLS de cada proyecto.
3. **Aislamiento de módulos por aplicación**:
   - Funciones de negocio de Zenda van en `src/modules/zenda/`.
   - Funciones de negocio de Tenderito van en `src/modules/tenderito/`.
   - Si se agrega el módulo de **Al Día Colombia** (u otra app), crear `src/modules/<nombre-app>/`, registrar su `workspaceType` en `src/lib/projectRegistry.js`, agregar sus rutas en `src/App.jsx` y sus enlaces en `OrbitLayout.jsx`.
4. **No quemar credenciales privadas**:
   - No subir `service_role` keys al repositorio. Las `anonKey` y `supabaseUrl` de nuevos proyectos se configuran desde la interfaz (`ProjectSettings` o `ProjectSwitcherModal`) o en plantillas locales sin secretos privilegiados.
5. **Diseño Mobile-First y PWA**:
   - Toda vista nueva debe ser usable cómodamente en pantalla de teléfono (evitar tablas rígidas sin `overflow-x-auto` o preferir tarjetas en móvil).
6. **Verificación obligatoria**:
   - Antes de dar por terminada cualquier tarea, ejecutar `npm run build` dentro de `Orbit-Manager/` y confirmar 0 errores.

---

## 5. Próximos Pasos Recomendados

- Completar en **Zenda** las vistas avanzadas restantes de `Zenda-Manager` si se requieren (ej. detalle profundo de organización, creación guiada de administradores con Auth, parametrización de conceptos y logs del sistema).
- Conectar **Tenderito** pegando su `SUPABASE_URL` y `SUPABASE_ANON_KEY` desde **Configurar** en Orbit Hub y verificar sus políticas RLS para el usuario administrador.
- Crear el módulo específico de **Al Día Colombia** (`src/modules/al-dia-colombia/`) una vez definido su esquema en Supabase.
