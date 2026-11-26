# Orbit Manager 🪐
**Centro de Control Multiapp PWA** — Administra Zenda, Tenderito, Al Día Colombia y todas tus apps Supabase desde una sola aplicación.

---

## 🚀 Características Principales

1. **Selector Multi-instancia (Estilo Odoo / Supabase Studio)**:
   - Alterna entre tus proyectos (Zenda, Tenderito, Al Día Colombia o nuevas apps) con un solo clic desde la barra superior o desde el **Orbit Hub**.
2. **Seguridad Biométrica y Cifrado en Dispositivo (Zero-Knowledge)**:
   - Las `Supabase URLs`, `Anon Keys` y `Service Role Keys` se cifran en tu navegador con **AES-GCM de 256 bits** usando la Web Crypto API nativa.
   - Desbloqueo mediante **Touch ID / Face ID / Windows Hello / Android Biometrics** con PIN maestro de respaldo.
3. **Módulos Universales**:
   - **Orbit Hub**: Launcher visual con el estado de conexión de cada app.
   - **Explorador de Tablas**: Inspección dinámica de registros, paginación, visor de JSON completo y eliminación de filas.
   - **Usuarios Auth**: Gestión de usuarios registrados en `auth.users`, visualización de metadatos y envío de emails de reseteo de contraseña.
   - **Consola RPC**: Ejecución de Stored Procedures y funciones remotas de mantenimiento.
   - **Ajustes y Respaldo**: Exportación e importación de la configuración de tus proyectos en formato JSON.
4. **PWA Mobile-First**:
   - Diseñado con Tailwind CSS v4 para funcionar perfectamente en teléfonos móviles (como app instalada en pantalla de inicio) o en tu computador de escritorio.

---

## 🛠️ Cómo Iniciar en Desarrollo

```bash
cd Orbit-Manager
npm install
npm run dev
```

La aplicación se abrirá en `http://localhost:5176`.

---

## 📦 Despliegue en Producción (Netlify / Vercel / Cloudflare Pages)

El proyecto ya incluye `public/_redirects` para el enrutamiento SPA:

```bash
npm run build
```
Sube la carpeta `dist/` a tu proveedor de hosting favorito o conéctalo directamente a un repositorio de GitHub.
