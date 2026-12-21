/**
 * Billing cutoff helpers for Zenda (cutoffs on the 28th of each month, billed in arrears).
 */

/**
 * Returns the last closed 28th cutoff and the next 28th cutoff for a given reference date.
 */
export function getBillingCutoffContext(referenceDate = new Date()) {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const day = referenceDate.getDate();

  let lastCutoff;
  let nextCutoff;

  if (day >= 28) {
    lastCutoff = new Date(year, month, 28, 23, 59, 59, 999);
    nextCutoff = new Date(year, month + 1, 28, 23, 59, 59, 999);
  } else {
    lastCutoff = new Date(year, month - 1, 28, 23, 59, 59, 999);
    nextCutoff = new Date(year, month, 28, 23, 59, 59, 999);
  }

  return {
    lastCutoff,
    nextCutoff,
  };
}

/**
 * Classifies an organization's routes into:
 * - billableRoutes: created on or before lastCutoff (included in current billing)
 * - nextCycleRoutes: created after lastCutoff (included in next month's billing)
 */
export function classifyRoutesByCutoff(routes = [], lastCutoff) {
  const billableRoutes = [];
  const nextCycleRoutes = [];

  for (const r of routes) {
    const createdAt = r.created_at ? new Date(r.created_at) : null;
    if (createdAt && !Number.isNaN(createdAt.getTime()) && createdAt > lastCutoff) {
      nextCycleRoutes.push(r);
    } else {
      billableRoutes.push(r);
    }
  }

  return { billableRoutes, nextCycleRoutes };
}
