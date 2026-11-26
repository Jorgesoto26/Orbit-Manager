/**
 * Helpers for Tenderito subscription dates, formatting, and subscription_payments schema.
 */

export const SUBSCRIPTION_PAYMENTS_SQL = `-- Ejecutar en el SQL Editor de tu proyecto Supabase de Tenderito
create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  plan_id text not null references public.subscription_plans(id),
  duration_type text not null default '1_month'
    check (duration_type in ('1_month', '3_months', 'custom_date')),
  duration_months integer,
  period_start timestamptz not null default now(),
  period_end timestamptz,
  expected_amount numeric(12, 2) not null default 0,
  amount_paid numeric(12, 2) not null default 0 check (amount_paid >= 0),
  payment_method text default 'transferencia',
  notes text,
  paid_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subscription_payments_store
  on public.subscription_payments(store_id, paid_at desc);

create index if not exists idx_subscription_payments_paid_at
  on public.subscription_payments(paid_at desc);

alter table public.subscription_payments enable row level security;

drop policy if exists "support_superadmin_all" on public.subscription_payments;
create policy "support_superadmin_all"
  on public.subscription_payments
  for all
  to authenticated
  using (public.is_support_admin())
  with check (public.is_support_admin());`;

/**
 * Returns today's calendar date as YYYY-MM-DD in local time.
 */
export function getTodayPlainDate() {
  if (typeof globalThis.Temporal !== 'undefined') {
    return globalThis.Temporal.Now.plainDateISO().toString();
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Adds months to a YYYY-MM-DD plain date using Temporal.PlainDate when available,
 * clamping month-end dates (e.g. Jan 31 + 1 month -> Feb 28/29).
 */
export function addMonthsToPlainDate(isoDate, months) {
  if (!isoDate) return '';
  if (typeof globalThis.Temporal !== 'undefined') {
    return globalThis.Temporal.PlainDate.from(isoDate)
      .add({ months }, { overflow: 'constrain' })
      .toString();
  }
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  const day = Number(dStr);
  const targetMonthIndex = monthIndex + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

/**
 * Extracts YYYY-MM-DD from a timestamptz or ISO string in local calendar date.
 */
export function toPlainDateInput(value) {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Converts a YYYY-MM-DD calendar date to an end-of-day ISO timestamp in local timezone
 * so subscriptions remain valid through the entire selected calendar day.
 */
export function plainDateToEndOfDayIso(isoDate) {
  if (!isoDate) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const localEnd = new Date(y, m - 1, d, 23, 59, 59, 999);
  return localEnd.toISOString();
}

/**
 * Converts a YYYY-MM-DD calendar date to start-of-day ISO timestamp in local timezone.
 */
export function plainDateToStartOfDayIso(isoDate) {
  if (!isoDate) return new Date().toISOString();
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return new Date().toISOString();
  const localStart = new Date(y, m - 1, d, 0, 0, 0, 0);
  return localStart.toISOString();
}
