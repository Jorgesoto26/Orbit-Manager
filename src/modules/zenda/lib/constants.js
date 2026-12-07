export const ROLES_SOPORTE = {
  SUPERADMIN: 'superadmin',
  SOPORTE_TECNICO: 'soporte_tecnico',
  AUDITOR: 'auditor',
};

export const ESTADOS_ORGANIZACION = {
  ACTIVA: 'activa',
  SUSPENDIDA: 'suspendida',
  ARCHIVADA: 'archivada',
};

export const ESTADOS_FACTURACION = {
  PENDIENTE: 'pendiente',
  CONFIRMADO_CLIENTE: 'confirmado_cliente',
  PAGADO: 'pagado',
  ANULADO: 'anulado',
};

export const ESTADOS_FACTURACION_BADGES = {
  pendiente: {
    label: 'Pendiente',
    bg: 'bg-slate-800/80 text-slate-300 border-slate-700',
    dot: 'bg-slate-400',
  },
  confirmado_cliente: {
    label: 'Por Validar',
    bg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400 animate-pulse',
  },
  pagado: {
    label: 'Pagada',
    bg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-400',
  },
  anulado: {
    label: 'Anulada',
    bg: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dot: 'bg-rose-400',
  },
};

export const ESTADOS_MOROSIDAD_BADGES = {
  al_dia: {
    label: 'Al día',
    variant: 'success',
    bg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-400',
    description: 'La organización se encuentra al día en su facturación.',
  },
  en_revision: {
    label: 'En Revisión',
    variant: 'warning',
    bg: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    dot: 'bg-blue-400',
    description: 'Comprobante reportado. En proceso de validación por soporte.',
  },
  alerta_previa: {
    label: 'Alerta Previa',
    variant: 'default',
    bg: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dot: 'bg-sky-400',
    description: 'Ventana de cobro abierta (a menos de 10 días del corte del 28).',
  },
  gracia_lectura: {
    label: 'Gracia (Solo Lectura)',
    variant: 'warning',
    bg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400',
    description: 'Período de gracia activo (días 1 a 10 de mora). Operación en solo lectura.',
  },
  mora_critica: {
    label: 'Mora Crítica',
    variant: 'destructive',
    bg: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    dot: 'bg-orange-400 animate-pulse',
    description: 'Mora avanzada (días 11 a 18 de mora). Suspensión total inminente.',
  },
  suspendido: {
    label: 'Suspendido por Falta de Pago',
    variant: 'destructive',
    bg: 'bg-red-500/20 text-red-300 border-red-500/40',
    dot: 'bg-red-500',
    description: 'Superó 18 días de mora. Acceso a la aplicación móvil completamente bloqueado.',
  },
};

export const BILLING_CONFIG_DEFAULTS = {
  PRECIO_POR_RUTA: 40000,
  DIA_FACTURACION: 28,
  DIAS_ALERTA_PREVIO: 10,
  DIAS_GRACIA_LECTURA: 10,
  DIAS_BLOQUEO_TOTAL: 18,
};

export const ROLES_APP = {
  ADMIN: 'admin',
  VENDEDOR: 'vendedor',
  CLIENTE: 'cliente',
};

export const MODOS_APERTURA = {
  ADMIN_MASIVO: 'admin_masivo',
  VENDEDOR_DIA: 'vendedor_dia',
};

export const ESTADO_BADGES = {
  activa: {
    label: 'Activa',
    bg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-400',
  },
  suspendida: {
    label: 'Suspendida',
    bg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400',
  },
  archivada: {
    label: 'Archivada',
    bg: 'bg-slate-800/80 text-slate-300 border-slate-700',
    dot: 'bg-slate-400',
  },
};

export const ACCIONES_AUDITORIA_BADGES = {
  CREAR_ORGANIZACION: { label: 'Creó Organización', variant: 'success' },
  ACTUALIZAR_ORGANIZACION: { label: 'Actualizó Org.', variant: 'default' },
  CAMBIO_ESTADO_ORGANIZACION: { label: 'Cambió Estado Org.', variant: 'warning' },
  CREAR_ADMIN: { label: 'Creó Administrador', variant: 'success' },
  ACTUALIZAR_ADMIN: { label: 'Actualizó Admin', variant: 'default' },
  CAMBIO_ESTADO_ADMIN: { label: 'Cambió Estado Admin', variant: 'warning' },
  CREAR_USUARIO: { label: 'Creó Usuario', variant: 'success' },
  ACTUALIZAR_USUARIO: { label: 'Actualizó Usuario', variant: 'default' },
  CAMBIO_ESTADO_USUARIO: { label: 'Cambió Estado User', variant: 'warning' },
  ACTUALIZAR_PARAMETRO: { label: 'Modificó Parámetro', variant: 'warning' },
  ACTUALIZAR_DATO_EXPLORADOR: { label: 'Editó Registro BD', variant: 'destructive' },
  ELIMINAR_DATO_EXPLORADOR: { label: 'Eliminó Registro BD', variant: 'destructive' },
  APROBAR_PAGO_FACTURA: { label: 'Aprobó Pago Factura', variant: 'success' },
  RECHAZAR_PAGO_FACTURA: { label: 'Rechazó Pago Factura', variant: 'destructive' },
  CREAR_FACTURA_MANUAL: { label: 'Creó Factura Manual', variant: 'default' },
  ACTUALIZAR_CONFIG_COBRO: { label: 'Actualizó Config. Cobro', variant: 'warning' },
};
