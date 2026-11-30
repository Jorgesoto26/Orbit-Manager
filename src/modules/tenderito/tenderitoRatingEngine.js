import { formatCurrency } from '@/lib/utils';

const RATING_DAY_MS = 86_400_000;

export function parseDayStartMs(dateStr) {
  if (!dateStr) return null;
  const raw = String(dateStr).trim();
  if (!raw || raw.toLowerCase().includes('infinity')) return null;

  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (ymdMatch) {
    const d = new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]));
    return Number.isNaN(d.getTime()) ? null : d.getTime();
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  parsed.setHours(0, 0, 0, 0);
  return parsed.getTime();
}

function getSettledPunctualityWeight(daysLate) {
  if (daysLate <= 2) return 1.0;
  if (daysLate <= 7) return 0.7;
  if (daysLate <= 15) return 0.4;
  if (daysLate <= 30) return 0.15;
  return 0;
}

export function getStoreBalance(store, allCredits = [], allPayments = []) {
  const storeId = store?.store_id;
  const rawBal = Number(store?.current_balance ?? 0);

  const storeCredits = (allCredits || []).filter(
    (c) =>
      (c.store_id === storeId || (!c.store_id && !storeId)) &&
      c.status !== 'cancelled' &&
      c.status !== 'anulado',
  );
  const storePayments = (allPayments || []).filter(
    (p) =>
      (p.store_id === storeId || (!p.store_id && !storeId)) &&
      p.status !== 'cancelled' &&
      p.status !== 'anulado',
  );

  const totalCredits = storeCredits.reduce((sum, c) => sum + Number(c.amount || 0), 0);
  const totalPayments = storePayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const computedBal = Math.max(0, totalCredits - totalPayments);

  if (rawBal > 0) return rawBal;
  return computedBal;
}

const TIER_STYLES = {
  excellent: {
    label: 'Excelente pagador',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    barColor: '#10b981',
    accentText: 'text-emerald-400',
    bgHex: '#064e3b',
    borderHex: '#10b981',
  },
  good: {
    label: 'Buen pagador',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    barColor: '#0ea5e9',
    accentText: 'text-sky-400',
    bgHex: '#0c4a6e',
    borderHex: '#0ea5e9',
  },
  fair: {
    label: 'Pago irregular',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    barColor: '#f59e0b',
    accentText: 'text-amber-400',
    bgHex: '#78350f',
    borderHex: '#f59e0b',
  },
  risk: {
    label: 'Riesgo de mora',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    barColor: '#ef4444',
    accentText: 'text-rose-400',
    bgHex: '#7f1d1d',
    borderHex: '#ef4444',
  },
  none: {
    label: 'Sin historial',
    badgeClass: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
    barColor: '#64748b',
    accentText: 'text-slate-400',
    bgHex: '#1e293b',
    borderHex: '#64748b',
  },
};

/**
 * Calcula la calificación del cliente en orden cronológico (pagando primero las deudas más antiguas),
 * diferenciando entre mora con fecha límite y deudas sin fecha límite según su antigüedad.
 */
export function auditCustomerPaymentHabit(stores = [], credits = [], payments = []) {
  const activeCredits = (credits || []).filter(
    (c) => c.status !== 'cancelled' && c.status !== 'anulado',
  );
  const activePayments = (payments || []).filter(
    (p) => p.status !== 'cancelled' && p.status !== 'anulado',
  );

  const totalCreditsAmount = activeCredits.reduce((sum, c) => sum + Number(c.amount || 0), 0);
  const totalPaymentsAmount = activePayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const storeMap = new Map();
  const storeBalances = new Map();
  let totalBalance = 0;
  let storesPaidCount = 0;

  (stores || []).forEach((s) => {
    const key = s?.store_id ? String(s.store_id) : '__default__';
    storeMap.set(key, s);
    const bal = getStoreBalance(s, activeCredits, activePayments);
    if (s?.store_id) {
      storeBalances.set(String(s.store_id), bal);
    }
    totalBalance += bal;
    if (bal === 0) storesPaidCount += 1;
  });

  const creditsCount = activeCredits.length;
  const paymentsCount = activePayments.length;
  const storesCount = (stores || []).length;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayMs = todayStart.getTime();

  const hasHistory = creditsCount > 0 || paymentsCount > 0 || totalBalance > 0;
  if (!hasHistory) {
    return {
      tier: 'none',
      score: null,
      uncappedScore: null,
      label: 'Sin historial',
      description: 'Aún no registra fiados ni abonos en tiendas de Tenderito.',
      tierStyle: TIER_STYLES.none,
      isRecentHistoryRule: false,
      safetyCap: { applied: false, reason: null },
      metrics: {
        totalCreditsAmount: 0,
        totalPaymentsAmount: 0,
        totalBalance: 0,
        paymentPercentage: 0,
        creditsCount: 0,
        paymentsCount: 0,
        overdueCount: 0,
        maxOverdueDays: 0,
        maxOpenDaysNoDue: 0,
        openBalance: 0,
        overdueBalance: 0,
        staleNoDueBalance: 0,
        storesCount,
        storesPaidCount,
      },
      breakdown: null,
      storeLedgers: [],
      recommendations: [
        'El cliente aún no tiene movimientos registrados. Su puntaje empezará a calcularse cuando haga su primer fiado o abono.',
      ],
    };
  }

  let paymentRatio = 0;
  if (totalCreditsAmount > 0) {
    paymentRatio = Math.min(1, totalPaymentsAmount / totalCreditsAmount);
  } else if (totalBalance > 0) {
    const inferredTotal = totalBalance + totalPaymentsAmount;
    paymentRatio = inferredTotal > 0 ? Math.min(1, totalPaymentsAmount / inferredTotal) : 0;
  } else if (totalPaymentsAmount > 0) {
    paymentRatio = 1;
  }
  const paymentPercentage = Math.round(paymentRatio * 100);

  const creditsByStore = new Map();
  const paymentsByStore = new Map();

  activeCredits.forEach((c) => {
    const key = c.store_id ? String(c.store_id) : '__default__';
    if (!creditsByStore.has(key)) creditsByStore.set(key, []);
    creditsByStore.get(key).push(c);
  });

  let lastPaymentMs = null;
  activePayments.forEach((p) => {
    const key = p.store_id ? String(p.store_id) : '__default__';
    if (!paymentsByStore.has(key)) paymentsByStore.set(key, []);
    paymentsByStore.get(key).push(p);

    const pMs = parseDayStartMs(p.payment_date) ?? parseDayStartMs(p.created_at);
    if (pMs !== null && (lastPaymentMs === null || pMs > lastPaymentMs)) {
      lastPaymentMs = pMs;
    }
  });

  const allStoreKeys = new Set([...creditsByStore.keys(), ...paymentsByStore.keys()]);

  let overdueCount = 0;
  let maxOverdueDays = 0;
  let maxOpenDaysNoDue = 0;
  let openBalance = 0;
  let overdueBalance = 0;
  let staleNoDueBalance = 0;
  let maturedCreditsAmount = 0;
  let settledWeightedScoreSum = 0;
  let settledWeightSum = 0;

  let settledCount = 0;
  let onTimeSettledCount = 0;
  let lateTotalCount = 0;

  const storeLedgers = [];

  allStoreKeys.forEach((storeKey) => {
    const storeCredits = [...(creditsByStore.get(storeKey) || [])].sort((a, b) => {
      const aMs = parseDayStartMs(a.created_at) ?? 0;
      const bMs = parseDayStartMs(b.created_at) ?? 0;
      return aMs - bMs;
    });

    const storePayments = [...(paymentsByStore.get(storeKey) || [])].sort((a, b) => {
      const aMs = parseDayStartMs(a.payment_date) ?? parseDayStartMs(a.created_at) ?? 0;
      const bMs = parseDayStartMs(b.payment_date) ?? parseDayStartMs(b.created_at) ?? 0;
      return aMs - bMs;
    });

    const ledger = storeCredits.map((c) => {
      const amount = Number(c.amount || 0);
      const createdMs = parseDayStartMs(c.created_at);
      const explicitDueMs = parseDayStartMs(c.due_date);

      return {
        id: c.id,
        description: c.concept || c.description || c.title || 'Fiado registrado',
        amount,
        remaining: amount,
        status: c.status,
        created_at: c.created_at,
        due_date: c.due_date,
        createdMs,
        explicitDueMs,
        settledMs: null,
      };
    });

    storePayments.forEach((p) => {
      let payRemaining = Number(p.amount || 0);
      const pMs = parseDayStartMs(p.payment_date) ?? parseDayStartMs(p.created_at) ?? todayMs;

      for (const item of ledger) {
        if (payRemaining <= 0) break;
        if (item.remaining <= 0) continue;

        const applied = Math.min(item.remaining, payRemaining);
        item.remaining -= applied;
        payRemaining -= applied;

        if (item.remaining <= 0.01) {
          item.remaining = 0;
          item.settledMs = pMs;
        }
      }
    });

    const reportedStoreBal = storeBalances.get(storeKey);
    if (reportedStoreBal !== undefined && reportedStoreBal <= 0) {
      ledger.forEach((item) => {
        if (item.remaining > 0) {
          item.remaining = 0;
          if (item.settledMs === null) {
            item.settledMs = lastPaymentMs ?? item.explicitDueMs ?? item.createdMs;
          }
        }
      });
    }

    const auditedItems = ledger.map((item) => {
      const isPaid = item.remaining <= 0 || item.status === 'paid';
      const isMatured =
        isPaid ||
        (item.explicitDueMs !== null && item.explicitDueMs <= todayMs) ||
        (item.createdMs !== null && todayMs - item.createdMs >= 15 * RATING_DAY_MS);

      if (isMatured) {
        maturedCreditsAmount += item.amount;
      }

      let auditStatus = 'current';
      let auditLabel = 'Al día';
      let daysLate = 0;
      let openDays = 0;

      if (!isPaid) {
        openBalance += item.remaining;
        const isExplicitOverdue =
          (item.explicitDueMs !== null && item.explicitDueMs < todayMs) ||
          item.status === 'overdue';

        if (isExplicitOverdue) {
          overdueCount += 1;
          overdueBalance += item.remaining;
          if (item.explicitDueMs !== null && item.explicitDueMs < todayMs) {
            daysLate = Math.max(1, Math.floor((todayMs - item.explicitDueMs) / RATING_DAY_MS));
            if (daysLate > maxOverdueDays) maxOverdueDays = daysLate;
          }
          auditStatus = 'overdue';
          auditLabel = daysLate > 0 ? `Vencido hace ${daysLate} días` : 'Vencido';
        } else if (item.explicitDueMs === null && item.createdMs !== null) {
          openDays = Math.max(0, Math.floor((todayMs - item.createdMs) / RATING_DAY_MS));
          if (openDays > maxOpenDaysNoDue) maxOpenDaysNoDue = openDays;
          if (openDays >= 16) staleNoDueBalance += item.remaining;

          if (openDays > 30) {
            auditStatus = 'stale';
            auditLabel = `Sin fecha límite · lleva ${openDays} días abierto`;
          } else {
            auditStatus = 'current';
            auditLabel = openDays === 0 ? 'Reciente (hoy)' : `Sin fecha límite · ${openDays} días`;
          }
        } else {
          auditStatus = 'current';
          auditLabel = 'Dentro del plazo';
        }
      } else {
        settledCount += 1;
        if (item.explicitDueMs !== null && item.settledMs !== null) {
          daysLate = Math.max(0, Math.floor((item.settledMs - item.explicitDueMs) / RATING_DAY_MS));
          const punctualityScore = getSettledPunctualityWeight(daysLate);
          const isRecent = todayMs - item.settledMs <= 180 * RATING_DAY_MS;
          const recencyWeight = isRecent ? 1.5 : 1.0;

          settledWeightedScoreSum += punctualityScore * recencyWeight;
          settledWeightSum += recencyWeight;

          if (daysLate <= 2) {
            onTimeSettledCount += 1;
            auditStatus = 'paid_on_time';
            auditLabel = 'Pagado a tiempo';
          } else {
            lateTotalCount += 1;
            auditStatus = 'paid_late';
            auditLabel = `Pagado con ${daysLate} días de demora`;
          }
        } else {
          onTimeSettledCount += 1;
          auditStatus = 'paid_on_time';
          auditLabel = 'Pagado';
        }
      }

      return {
        ...item,
        isPaid,
        daysLate,
        openDays,
        auditStatus,
        auditLabel,
      };
    });

    const storeInfo = storeMap.get(storeKey);
    storeLedgers.push({
      store_id: storeKey,
      store_name: storeInfo?.store_name || 'Tienda',
      current_balance: reportedStoreBal ?? openBalance,
      paymentsCount: storePayments.length,
      items: auditedItems,
    });
  });

  const daysSinceLastPayment =
    lastPaymentMs !== null ? Math.max(0, Math.floor((todayMs - lastPaymentMs) / RATING_DAY_MS)) : null;
  const hasRecentPayment = daysSinceLastPayment !== null && daysSinceLastPayment <= 15;

  const effectiveStoresCount = storesCount > 0 ? storesCount : storeLedgers.length;
  const effectiveTotalBalance = storesCount > 0 ? totalBalance : openBalance;
  totalBalance = effectiveTotalBalance;

  const metrics = {
    totalCreditsAmount,
    totalPaymentsAmount,
    totalBalance: effectiveTotalBalance,
    paymentPercentage,
    creditsCount,
    paymentsCount,
    overdueCount,
    maxOverdueDays,
    maxOpenDaysNoDue,
    openBalance,
    overdueBalance,
    staleNoDueBalance,
    storesCount: effectiveStoresCount,
    storesPaidCount,
  };

  if (
    paymentsCount === 0 &&
    overdueCount === 0 &&
    totalBalance > 0 &&
    creditsCount <= 2 &&
    maxOpenDaysNoDue <= 15
  ) {
    return {
      tier: 'good',
      score: 70,
      uncappedScore: 70,
      label: 'Historial reciente',
      description: 'Tiene fiados recientes y está dentro del plazo normal sin atrasos.',
      tierStyle: TIER_STYLES.good,
      isRecentHistoryRule: true,
      safetyCap: { applied: false, reason: null },
      metrics,
      breakdown: {
        currentMora: {
          pts: 40,
          max: 40,
          explanation: 'No tiene deudas vencidas ni atrasadas.',
        },
        historicalPunctuality: {
          pts: 20,
          max: 25,
          explanation: 'Aún no termina de pagar su primer fiado, pero va al día.',
        },
        paymentRhythm: {
          pts: 10,
          max: 20,
          explanation: 'Todavía no hace su primer abono, pero su deuda es reciente.',
        },
        exigibleCoverage: {
          pts: 0,
          max: 15,
          explanation: 'Puntaje inicial de bienvenida (70/100) mientras cumple su primer plazo.',
        },
      },
      storeLedgers,
      recommendations: [
        'Hacer su primer abono antes de que venza el plazo subirá su calificación a Excelente pagador.',
      ],
    };
  }

  // 1. ¿Está al día con sus pagos? (40 pts)
  let explicitMoraPenalty = 0;
  if (overdueCount > 0) {
    const overdueRatio = openBalance > 0 ? Math.min(1, overdueBalance / openBalance) : 1;
    let rawPenalty = 0;
    if (maxOverdueDays <= 3) rawPenalty = overdueCount * 4 + maxOverdueDays * 2;
    else if (maxOverdueDays <= 15) rawPenalty = overdueCount * 6 + 6 + (maxOverdueDays - 3) * 1.5;
    else if (maxOverdueDays <= 30) rawPenalty = overdueCount * 7 + 24 + (maxOverdueDays - 15) * 0.8;
    else rawPenalty = overdueCount * 8 + 36 + Math.min(10, (maxOverdueDays - 30) * 0.3);
    explicitMoraPenalty = rawPenalty * (0.5 + 0.5 * overdueRatio);
  }

  let staleNoDuePenalty = 0;
  if (maxOpenDaysNoDue > 15) {
    if (maxOpenDaysNoDue <= 30) staleNoDuePenalty = 4;
    else if (maxOpenDaysNoDue <= 60) staleNoDuePenalty = 12;
    else if (maxOpenDaysNoDue <= 90) staleNoDuePenalty = 22;
    else staleNoDuePenalty = 30;

    if (hasRecentPayment) staleNoDuePenalty = Math.round(staleNoDuePenalty * 0.5);
    const staleRatio = openBalance > 0 ? Math.min(1, staleNoDueBalance / openBalance) : 1;
    staleNoDuePenalty = staleNoDuePenalty * (0.6 + 0.4 * staleRatio);
  }

  const currentMoraPts = Math.max(0, Math.round(40 - explicitMoraPenalty - staleNoDuePenalty));
  let moraExplanation = '¡Está al día! No tiene fiados vencidos ni deudas antiguas pendientes.';
  if (overdueCount > 0 && maxOpenDaysNoDue > 15) {
    moraExplanation = `Tiene ${overdueCount} fiado${overdueCount === 1 ? '' : 's'} con fecha vencida (hasta ${maxOverdueDays} días) y deuda sin fecha límite de hace ${maxOpenDaysNoDue} días.`;
  } else if (overdueCount > 0) {
    moraExplanation = `Tiene ${overdueCount} fiado${overdueCount === 1 ? '' : 's'} vencido${overdueCount === 1 ? '' : 's'} por ${formatCurrency(overdueBalance)} (atraso máximo de ${maxOverdueDays} días).`;
  } else if (maxOpenDaysNoDue > 15) {
    moraExplanation = hasRecentPayment
      ? `No tiene fecha límite, pero una deuda lleva ${maxOpenDaysNoDue} días abierta (se redujo el impacto a la mitad porque abonó hace ${daysSinceLastPayment} días).`
      : `Aunque no tiene fecha límite puesta por el tendero, una deuda lleva ${maxOpenDaysNoDue} días abierta sin saldarse.`;
  }

  // 2. ¿Ha pagado a tiempo sus fiados anteriores? (25 pts)
  let historicalPunctualityPts = 20;
  let punctualityExplanation = 'Aún no termina de pagar sus fiados anteriores, pero no tiene atrasos.';
  if (settledWeightSum > 0) {
    historicalPunctualityPts = Math.round((settledWeightedScoreSum / settledWeightSum) * 25);
    punctualityExplanation = `De ${settledCount} fiado${settledCount === 1 ? '' : 's'} ya pagados, cumplió a tiempo en ${onTimeSettledCount}${lateTotalCount > 0 ? ` y se demoró en ${lateTotalCount}` : ''}.`;
  } else if (overdueCount > 0) {
    historicalPunctualityPts = Math.max(0, 15 - overdueCount * 5);
    punctualityExplanation = 'Aún no termina de pagar fiados anteriores y actualmente tiene pagos vencidos.';
  }

  // 3. ¿Qué tan seguido abona? (20 pts)
  let rhythmPts = 0;
  let rhythmExplanation = '';
  if (totalBalance === 0 && paymentsCount > 0) {
    rhythmPts = 20;
    rhythmExplanation = `Debe $0 actualmente y ha hecho ${paymentsCount} abono${paymentsCount === 1 ? '' : 's'}.`;
  } else if (paymentsCount === 0) {
    rhythmPts = overdueCount === 0 && maxOpenDaysNoDue <= 15 ? 10 : 0;
    rhythmExplanation =
      overdueCount === 0 && maxOpenDaysNoDue <= 15
        ? 'No ha hecho abonos todavía, pero sus fiados son recientes.'
        : 'No registra abonos y ya tiene deuda atrasada.';
  } else {
    const recencyDays = daysSinceLastPayment ?? 999;
    let recencyPts = 1;
    if (recencyDays <= 7) recencyPts = 12;
    else if (recencyDays <= 15) recencyPts = 10;
    else if (recencyDays <= 30) recencyPts = 7;
    else if (recencyDays <= 45) recencyPts = 4;

    const frequencyPts = Math.min(8, Math.round((paymentsCount / Math.max(1, creditsCount)) * 8));
    rhythmPts = recencyPts + frequencyPts;
    rhythmExplanation = `Su último abono fue hace ${recencyDays} día${recencyDays === 1 ? '' : 's'} y ha realizado ${paymentsCount} abonos para ${creditsCount} fiados.`;
  }

  // 4. ¿Cuánto ha pagado de sus deudas? (15 pts)
  const exigibleRatio =
    maturedCreditsAmount > 0 ? Math.min(1, totalPaymentsAmount / maturedCreditsAmount) : 1;
  const coveragePts = Math.round(exigibleRatio * 15);
  const coverageExplanation =
    maturedCreditsAmount > 0
      ? `Ha abonado ${formatCurrency(totalPaymentsAmount)} de ${formatCurrency(maturedCreditsAmount)} en deudas que ya cumplieron plazo (${Math.round(exigibleRatio * 100)}%).`
      : 'Sus fiados son muy recientes todavía, por eso no se le resta puntaje aquí.';

  const uncappedScore = Math.max(
    5,
    Math.min(100, currentMoraPts + historicalPunctualityPts + rhythmPts + coveragePts),
  );
  let score = uncappedScore;

  const isStaleCritical = maxOpenDaysNoDue > 90 && (daysSinceLastPayment === null || daysSinceLastPayment > 30);
  const safetyCap = { applied: false, reason: null };
  if (maxOverdueDays > 30 || overdueCount >= 3 || isStaleCritical) {
    if (score > 34) {
      safetyCap.applied = true;
      if (maxOverdueDays > 30) {
        safetyCap.reason = `La nota máxima permitida baja a 34/100 porque tiene un fiado vencido hace más de 30 días (${maxOverdueDays} días).`;
      } else if (overdueCount >= 3) {
        safetyCap.reason = `La nota máxima permitida baja a 34/100 porque acumula ${overdueCount} fiados vencidos al mismo tiempo.`;
      } else {
        safetyCap.reason = `La nota máxima permitida baja a 34/100 porque tiene una deuda de hace ${maxOpenDaysNoDue} días sin abonos recientes.`;
      }
    }
    score = Math.min(score, 34);
  }

  let tier = 'risk';
  let label = 'Riesgo de mora';
  let description = 'Tiene fiados vencidos o lleva mucho tiempo sin abonar a sus deudas.';

  const blockedFromExcellentByAging = maxOpenDaysNoDue > 30 && !hasRecentPayment;
  if (score >= 80 && overdueCount === 0 && !blockedFromExcellentByAging) {
    tier = 'excellent';
    label = 'Excelente pagador';
    description = 'Paga a tiempo, abona con frecuencia y mantiene sus cuentas al día.';
  } else if (score >= 60 && overdueCount <= 1 && maxOverdueDays <= 7) {
    tier = 'good';
    label = 'Buen pagador';
    description = 'Mantiene un buen hábito de pagos y abonos constantes.';
  } else if (score >= 35 && maxOverdueDays <= 30) {
    tier = 'fair';
    label = 'Pago irregular';
    description = 'Tiene algunos atrasos en sus fechas o lleva tiempo sin abonar.';
  }

  const recommendations = [];
  if (overdueCount > 0) {
    recommendations.push(
      `Ponerse al día pagando los ${formatCurrency(overdueBalance)} vencidos subirá su puntaje de inmediato (+${40 - currentMoraPts} puntos posibles).`,
    );
  } else if (maxOpenDaysNoDue > 15) {
    recommendations.push(
      `Abonar a la deuda que lleva ${maxOpenDaysNoDue} días abierta ayudará a que su calificación suba rápidamente.`,
    );
  }
  if (daysSinceLastPayment !== null && daysSinceLastPayment > 15 && openBalance > 0) {
    recommendations.push(
      'Hacer abonos más seguidos (cada 7 a 15 días, aunque sean pequeños) mejora bastante su calificación.',
    );
  }
  if (lateTotalCount > 0) {
    recommendations.push(
      'Pagando sus próximos fiados antes de la fecha límite, los atrasos viejos irán perdiendo peso automáticamente.',
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      '¡Excelente trabajo! Seguir pagando a tiempo mantendrá su calificación en lo más alto.',
    );
  }

  return {
    tier,
    score,
    uncappedScore,
    label,
    description,
    tierStyle: TIER_STYLES[tier],
    isRecentHistoryRule: false,
    safetyCap,
    metrics,
    breakdown: {
      currentMora: {
        pts: currentMoraPts,
        max: 40,
        explanation: moraExplanation,
      },
      historicalPunctuality: {
        pts: historicalPunctualityPts,
        max: 25,
        explanation: punctualityExplanation,
      },
      paymentRhythm: {
        pts: rhythmPts,
        max: 20,
        explanation: rhythmExplanation,
      },
      exigibleCoverage: {
        pts: coveragePts,
        max: 15,
        explanation: coverageExplanation,
      },
    },
    storeLedgers,
    recommendations,
  };
}

/**
 * Construye el mensaje claro y amigable (sin términos técnicos) para enviar por WhatsApp al cliente.
 */
export function buildWhatsAppRatingMessage(customer, audit) {
  const firstName = (customer?.name || 'cliente').trim().split(' ')[0];
  if (!audit || audit.score === null) {
    return `Hola ${firstName}, te saludamos de *Tenderito* 👋\n\nRevisamos tu perfil y actualmente apareces *Sin historial* porque todavía no tienes fiados ni abonos registrados. Cuando empieces a usar Tenderito y pagues a tiempo, tu calificación irá subiendo automáticamente.`;
  }

  const lines = [
    `Hola ${firstName}, te saludamos de *Tenderito* 👋`,
    ``,
    `Te compartimos el resumen visual y la explicación de tu calificación actual:`,
    `📊 *Tu puntaje:* ${audit.score} / 100 (*${audit.label}*)`,
    ``,
    `*¿Por qué tienes esta calificación?*`,
  ];

  if (audit.breakdown) {
    lines.push(`1️⃣ *Pagos al día:* ${audit.breakdown.currentMora.pts}/${audit.breakdown.currentMora.max} pts — ${audit.breakdown.currentMora.explanation}`);
    lines.push(`2️⃣ *Pagos anteriores a tiempo:* ${audit.breakdown.historicalPunctuality.pts}/${audit.breakdown.historicalPunctuality.max} pts — ${audit.breakdown.historicalPunctuality.explanation}`);
    lines.push(`3️⃣ *Frecuencia de abonos:* ${audit.breakdown.paymentRhythm.pts}/${audit.breakdown.paymentRhythm.max} pts — ${audit.breakdown.paymentRhythm.explanation}`);
    lines.push(`4️⃣ *Total abonado a tus cuentas:* ${audit.breakdown.exigibleCoverage.pts}/${audit.breakdown.exigibleCoverage.max} pts — ${audit.breakdown.exigibleCoverage.explanation}`);
  }

  if (audit.metrics.totalBalance > 0) {
    lines.push(``, `💰 *Saldo pendiente por pagar:* ${formatCurrency(audit.metrics.totalBalance)}`);
  }

  if (audit.recommendations?.length > 0) {
    lines.push(``, `*¿Cómo puedes mejorar o mantener tu puntaje?*`);
    audit.recommendations.slice(0, 2).forEach((rec) => {
      lines.push(`✅ ${rec}`);
    });
  }

  lines.push(``, `Si tienes alguna duda sobre algún fiado o abono, ¡escríbenos y lo revisamos juntos!`);
  return lines.join('\n');
}

export function buildWhatsAppUrl(phone, message) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;

  let normalized = digits;
  if (digits.length === 10 && digits.startsWith('3')) {
    normalized = `57${digits}`;
  }

  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || '').split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Genera una imagen PNG nítida (2x Retina) con los gráficos de barras y el resumen
 * del rating del cliente para compartirla por WhatsApp.
 */
export async function generateRatingCardPngBlob(customer, audit) {
  const width = 920;
  const height = 820;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Fondo principal oscuro elegante
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  // Tarjeta interior
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 24);
  ctx.fillStyle = '#111827';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

  // Encabezado marca + cliente
  ctx.fillStyle = '#f97316';
  ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
  ctx.fillText('● TENDERITO · REPORTE DE CALIFICACIÓN', 56, 70);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(customer?.name || 'Cliente', 56, 108);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 15px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${customer?.document_type || 'CC'} ${customer?.document_number || ''}   •   ${audit.metrics.storesCount} tienda${audit.metrics.storesCount === 1 ? '' : 's'}`,
    56,
    134,
  );

  // Caja de Score a la derecha
  drawRoundedRect(ctx, width - 260, 52, 204, 100, 18);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = audit.tierStyle.borderHex;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
  ctx.fillText('TU PUNTAJE ACTUAL', width - 218, 76);

  ctx.fillStyle = audit.tierStyle.barColor;
  ctx.font = '900 36px system-ui, -apple-system, sans-serif';
  const scoreStr = audit.score !== null ? `${audit.score} / 100` : '—';
  ctx.fillText(scoreStr, width - 228, 118);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
  ctx.fillText(audit.label, width - 228, 140);

  // Línea divisoria
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(56, 174);
  ctx.lineTo(width - 56, 174);
  ctx.stroke();

  // 4 cajas KPIs resumen
  const kpis = [
    { label: 'TOTAL FIADO', val: formatCurrency(audit.metrics.totalCreditsAmount), color: '#ffffff' },
    { label: 'TOTAL ABONADO', val: formatCurrency(audit.metrics.totalPaymentsAmount), color: '#34d399' },
    { label: 'SALDO PENDIENTE', val: formatCurrency(audit.metrics.totalBalance), color: '#fcd34d' },
    {
      label: 'ATRASOS ACTIVOS',
      val: audit.metrics.overdueCount > 0 ? `${audit.metrics.overdueCount} vencido(s)` : 'Al día',
      color: audit.metrics.overdueCount > 0 ? '#f87171' : '#34d399',
    },
  ];

  const kpiWidth = (width - 112 - 36) / 4;
  kpis.forEach((k, idx) => {
    const kx = 56 + idx * (kpiWidth + 12);
    drawRoundedRect(ctx, kx, 194, kpiWidth, 74, 14);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(k.label, kx + 14, 218);

    ctx.fillStyle = k.color;
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(k.val, kx + 14, 248);
  });

  // Título sección gráficos
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px system-ui, -apple-system, sans-serif';
  ctx.fillText('Desglose de tu calificación (100 puntos)', 56, 310);

  if (audit.breakdown) {
    const pillars = [
      { title: '1. ¿Estás al día con tus pagos?', data: audit.breakdown.currentMora, color: '#ef4444' },
      { title: '2. ¿Pagaste a tiempo antes?', data: audit.breakdown.historicalPunctuality, color: '#0ea5e9' },
      { title: '3. ¿Qué tan seguido abonas?', data: audit.breakdown.paymentRhythm, color: '#10b981' },
      { title: '4. ¿Cuánto has pagado?', data: audit.breakdown.exigibleCoverage, color: '#f59e0b' },
    ];

    let curY = 330;
    pillars.forEach((p) => {
      drawRoundedRect(ctx, 56, curY, width - 112, 92, 14);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(p.title, 76, curY + 28);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 15px monospace';
      const ptsText = `${p.data.pts} / ${p.data.max} pts`;
      const ptsW = ctx.measureText(ptsText).width;
      ctx.fillText(ptsText, width - 76 - ptsW, curY + 28);

      // Barra de progreso
      const barX = 76;
      const barY = curY + 42;
      const barW = width - 152;
      drawRoundedRect(ctx, barX, barY, barW, 10, 5);
      ctx.fillStyle = '#1e293b';
      ctx.fill();

      const fillPct = Math.max(0.02, p.data.pts / p.data.max);
      drawRoundedRect(ctx, barX, barY, Math.round(barW * fillPct), 10, 5);
      ctx.fillStyle = p.color;
      ctx.fill();

      // Explicación corta
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 12.5px system-ui, -apple-system, sans-serif';
      const lines = wrapCanvasText(ctx, p.data.explanation, width - 152);
      ctx.fillText(lines[0] || '', 76, curY + 74);

      curY += 104;
    });
  }

  // Pie de página
  ctx.fillStyle = '#64748b';
  ctx.font = '500 12px system-ui, -apple-system, sans-serif';
  ctx.fillText('Generado desde Tenderito Soporte · Tu historial crece cuando pagas a tiempo.', 56, height - 42);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
  });
}
