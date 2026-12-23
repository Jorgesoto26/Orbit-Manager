import { createClient } from '@supabase/supabase-js';

/**
 * Helpers for Tenderito subscription dates, formatting, and subscription_payments schema.
 */

export function getDaysInactive(store) {
  const ref = store?.last_activity_at || store?.created_at;
  if (!ref) return null;
  const past = new Date(ref);
  if (Number.isNaN(past.getTime())) return null;
  const diffMs = Date.now() - past.getTime();
  return Math.max(0, Math.floor(diffMs / 86400000));
}

export function getInactivityMeta(days) {
  if (days === null || days === undefined) {
    return { label: 'Sin dato', badgeVariant: 'secondary', textClass: 'text-slate-400' };
  }
  if (days === 0) {
    return { label: 'Activa hoy', badgeVariant: 'success', textClass: 'text-emerald-600' };
  }
  if (days < 7) {
    return { label: `Hace ${days}d`, badgeVariant: 'success', textClass: 'text-emerald-600' };
  }
  if (days < 30) {
    return { label: `Sin mov. ${days}d`, badgeVariant: 'secondary', textClass: 'text-slate-400' };
  }
  if (days < 180) {
    return { label: `Sin mov. ${days}d`, badgeVariant: 'warning', textClass: 'text-amber-600' };
  }
  if (days < 365) {
    return { label: `Inactiva ${days}d (+6m)`, badgeVariant: 'warning', textClass: 'text-orange-600' };
  }
  return { label: `Inactiva ${days}d (+12m)`, badgeVariant: 'destructive', textClass: 'text-red-600' };
}

export const REFERRALS_SQL = `-- Ejecutar en el SQL Editor de tu proyecto Supabase de Tenderito
create table if not exists public.referrers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  document_number text not null unique,
  phone text not null,
  bank_account_type text not null default 'Ahorros',
  bank_account_number text not null,
  referral_code text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.referral_records (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.referrers(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  commission_amount numeric(12, 2) not null default 10000 check (commission_amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid')),
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  unique (store_id)
);

create index if not exists idx_referral_records_referrer_status
  on public.referral_records(referrer_id, status, created_at desc);

alter table public.referrers enable row level security;
alter table public.referral_records enable row level security;

drop policy if exists "support_superadmin_all" on public.referrers;
create policy "support_superadmin_all"
  on public.referrers
  for all
  to authenticated
  using (public.is_support_admin())
  with check (public.is_support_admin());

drop policy if exists "support_superadmin_all" on public.referral_records;
create policy "support_superadmin_all"
  on public.referral_records
  for all
  to authenticated
  using (public.is_support_admin())
  with check (public.is_support_admin());`;

export const PLAN_PERIODICITY_SQL = `-- Ejecutar en el SQL Editor de tu proyecto Supabase de Tenderito
alter table public.subscription_plans
  add column if not exists billing_period text not null default 'monthly';

alter table public.subscription_plans
  drop constraint if exists subscription_plans_billing_period_check;

alter table public.subscription_plans
  add constraint subscription_plans_billing_period_check
    check (billing_period in ('monthly', 'quarterly', 'annual', 'lifetime'));`;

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

export const UPDATE_USER_EMAIL_SQL = `-- Ejecutar en el SQL Editor de tu proyecto Supabase de Tenderito
create or replace function public.orbit_update_user_email(
  p_user_id uuid,
  p_new_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_clean_email text := lower(trim(p_new_email));
  v_existing_id uuid;
begin
  if not public.is_support_admin() then
    raise exception 'No autorizado: se requiere rol support_superadmin';
  end if;

  if v_clean_email = '' or v_clean_email not like '%@%.%' then
    raise exception 'El correo electrónico ingresado no es válido';
  end if;

  select id into v_existing_id
  from auth.users
  where lower(email) = v_clean_email
    and id <> p_user_id
  limit 1;

  if v_existing_id is not null then
    raise exception 'Ya existe otro usuario registrado con el correo "%"', v_clean_email;
  end if;

  update auth.users
  set email = v_clean_email,
      email_confirmed_at = coalesce(email_confirmed_at, now()),
      raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('email', v_clean_email),
      updated_at = now()
  where id = p_user_id;

  if not found then
    raise exception 'No se encontró el usuario en auth.users con ID %', p_user_id;
  end if;

  update auth.identities
  set identity_data = jsonb_set(coalesce(identity_data, '{}'::jsonb), '{email}', to_jsonb(v_clean_email)),
      updated_at = now()
  where user_id = p_user_id;

  update public.customers
  set email = v_clean_email
  where user_id = p_user_id;

  return jsonb_build_object('success', true, 'user_id', p_user_id, 'email', v_clean_email);
end;
$$;

revoke all on function public.orbit_update_user_email(uuid, text) from public;
grant execute on function public.orbit_update_user_email(uuid, text) to authenticated;`;

/**
 * Updates a user's registered login email in Supabase Auth.
 * Attempts RPC 'orbit_update_user_email' first.
 */
export async function updateAuthUserEmail({
  supabaseClient,
  activeProject,
  userId,
  newEmail,
}) {
  if (!supabaseClient) throw new Error('Cliente Supabase no disponible');
  if (!userId) throw new Error('ID de usuario requerido para actualizar el correo de inicio de sesión');

  const cleanEmail = (newEmail || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('El correo electrónico no es válido');
  }

  // 1. Intentar mediante RPC security definer de Superadmin
  try {
    const { data, error } = await supabaseClient.rpc('orbit_update_user_email', {
      p_user_id: userId,
      p_new_email: cleanEmail,
    });

    if (!error) {
      return { success: true, email: cleanEmail, method: 'rpc', data };
    }

    // Si el RPC no existe aún en la base de datos
    if (error.code === 'PGRST202' || error.message?.includes('orbit_update_user_email')) {
      // Intentar método 2 con Service Role si está configurado en el proyecto
      if (activeProject?.serviceRoleKey && activeProject?.supabaseUrl) {
        const adminClient = createClient(activeProject.supabaseUrl, activeProject.serviceRoleKey);
        const { data: adminData, error: adminErr } = await adminClient.auth.admin.updateUserById(
          userId,
          { email: cleanEmail, email_confirm: true }
        );
        if (adminErr) throw adminErr;
        return { success: true, email: cleanEmail, method: 'service_role', data: adminData };
      }

      throw new Error(
        'Para actualizar el correo de inicio de sesión en Supabase Auth ejecuta la migración SQL "27_orbit_update_user_email.sql" en el Editor SQL de Supabase.'
      );
    }

    throw error;
  } catch (err) {
    throw err;
  }
}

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
