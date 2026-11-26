/**
 * Utilidades de fechas calendario (sin desfase UTC) y SQL de migración
 * para la gestión de suscripciones y pagos de Tenderito.
 */

export const SUBSCRIPTION_PAYMENTS_SQL = `create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  plan_id text not null,
  duration_type text not null default '1_month'
    check (duration_type in ('1_month', '3_months', 'custom', 'vitalicio')),
  amount_expected numeric(12, 2) not null default 0 check (amount_expected >= 0),
  amount_paid numeric(12, 2) not null default 0 check (amount_paid >= 0),
  payment_method text not null default 'Transferencia',
  notes text,
  period_start timestamptz,
  period_end timestamptz,
  paid_at timestamptz not null default now(),
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subscription_payments_store
  on public.subscription_payments(store_id, paid_at desc);

create index if not exists idx_subscription_payments_paid_at
  on public.subscription_payments(paid_at desc);

alter table public.subscription_payments enable row level security;

drop policy if exists "subscription_payments_owner_select" on public.subscription_payments;
create policy "subscription_payments_owner_select"
  on public.subscription_payments
  for select
  to authenticated
  using (owner_id = auth.uid());

drop policy if exists "support_superadmin_all" on public.subscription_payments;
create policy "support_superadmin_all"
  on public.subscription_payments
  for all
  to authenticated
  using (public.is_support_admin())
  with check (public.is_support_admin());`;

export const PAYMENT_METHODS = [
  'Transferencia',
  'Nequi',
  'Daviplata',
  'Efectivo',
  'Tarjeta',
  'Otro',
];

export const DURATION_LABELS = {
  '1_month': '1 mes',
  '3_months': '3 meses',
  custom: 'Fecha específica',
  vitalicio: 'Vitalicio',
};

/**
 * Detecta si un error de Supabase indica que la tabla aún no existe.
 */
export function isMissingRelationError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  );
}

function pad2(num) {
  return String(num).padStart(2, '0');
}

function parsePlainDateParts(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [year, month, day] = dateStr.split('-').map(Number);
  return { year, month, day };
}

/**
 * Devuelve la fecha calendario local de hoy en formato YYYY-MM-DD.
 */
export function getTodayPlainDateStr() {
  if (typeof globalThis.Temporal !== 'undefined') {
    return globalThis.Temporal.Now.plainDateISO().toString();
  }
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/**
 * Suma meses calendario a una fecha YYYY-MM-DD sin desfase de zona horaria.
 * Mantiene el último día válido del mes destino (overflow: 'constrain').
 */
export function addMonthsToPlainDateStr(dateStr, months) {
  if (!dateStr) return '';
  if (typeof globalThis.Temporal !== 'undefined') {
    return globalThis.Temporal.PlainDate.from(dateStr)
      .add({ months }, { overflow: 'constrain' })
      .toString();
  }
  const parts = parsePlainDateParts(dateStr);
  if (!parts) return dateStr;
  const totalMonths = parts.year * 12 + (parts.month - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  const daysInTargetMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
  const clampedDay = Math.min(parts.day, daysInTargetMonth);
  return `${targetYear}-${pad2(targetMonthIndex + 1)}-${pad2(clampedDay)}`;
}

/**
 * Extrae la fecha calendario local YYYY-MM-DD desde un timestamp ISO.
 */
export function isoToPlainDateStr(isoString) {
  if (!isoString) return '';
  if (typeof globalThis.Temporal !== 'undefined') {
    try {
      const tz = globalThis.Temporal.Now.timeZoneId();
      return globalThis.Temporal.Instant.from(isoString)
        .toZonedDateTimeISO(tz)
        .toPlainDate()
        .toString();
    } catch {
      // Fallback below
    }
  }
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Convierte una fecha calendario YYYY-MM-DD al inicio o fin del día en zona local (ISO).
 */
export function plainDateStrToIso(dateStr, endOfDay = false) {
  const parts = parsePlainDateParts(dateStr);
  if (!parts) return null;
  if (typeof globalThis.Temporal !== 'undefined') {
    const tz = globalThis.Temporal.Now.timeZoneId();
    const plainDate = globalThis.Temporal.PlainDate.from(parts);
    const plainTime = endOfDay
      ? globalThis.Temporal.PlainTime.from({ hour: 23, minute: 59, second: 59 })
      : globalThis.Temporal.PlainTime.from({ hour: 0, minute: 0, second: 0 });
    return plainDate
      .toPlainDateTime(plainTime)
      .toZonedDateTime(tz)
      .toInstant()
      .toString();
  }
  const d = endOfDay
    ? new Date(parts.year, parts.month - 1, parts.day, 23, 59, 59, 0)
    : new Date(parts.year, parts.month - 1, parts.day, 0, 0, 0, 0);
  return d.toISOString();
}

/**
 * Genera el texto de precio sugerido para un plan (ej: $29.900/mes o $0).
 */
export function formatPriceTextSuggestion(price) {
  const num = Number(price) || 0;
  if (num <= 0) return '$0';
  const formatted = new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(num);
  return `$${formatted}/mes`;
}
