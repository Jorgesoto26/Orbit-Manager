const CACHE_KEY = 'zenda_cop_exchange_rates_v1';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutos

export const SUPPORTED_CURRENCIES = [
  { code: 'COP', name: 'Peso Colombiano', symbol: '$', locale: 'es-CO' },
  { code: 'BRL', name: 'Real Brasileño', symbol: 'R$', locale: 'pt-BR' },
  { code: 'USD', name: 'Dólar Estadounidense', symbol: 'US$', locale: 'en-US' },
  { code: 'MXN', name: 'Peso Mexicano', symbol: 'MX$', locale: 'es-MX' },
  { code: 'PEN', name: 'Sol Peruano', symbol: 'S/', locale: 'es-PE' },
  { code: 'CLP', name: 'Peso Chileno', symbol: 'CLP$', locale: 'es-CL' },
  { code: 'ARS', name: 'Peso Argentino', symbol: 'AR$', locale: 'es-AR' },
  { code: 'EUR', name: 'Euro', symbol: '€', locale: 'es-ES' },
  { code: 'DOP', name: 'Peso Dominicano', symbol: 'RD$', locale: 'es-DO' },
  { code: 'BOB', name: 'Boliviano', symbol: 'Bs', locale: 'es-BO' },
  { code: 'PYG', name: 'Guaraní Paraguayo', symbol: '₲', locale: 'es-PY' },
  { code: 'GTQ', name: 'Quetzal Guatemalteco', symbol: 'Q', locale: 'es-GT' },
  { code: 'CRC', name: 'Colón Costarricense', symbol: '₡', locale: 'es-CR' },
  { code: 'VES', name: 'Bolívar Venezolano', symbol: 'Bs.', locale: 'es-VE' },
];

export function getCurrencyMeta(code = 'COP') {
  const upper = String(code || 'COP').toUpperCase();
  return (
    SUPPORTED_CURRENCIES.find((c) => c.code === upper) || {
      code: upper,
      name: upper,
      symbol: `${upper} `,
      locale: 'es-CO',
    }
  );
}

/**
 * Obtiene tasas de cambio en tiempo real tomando COP como moneda base.
 * Usa open.er-api.com y fallback a jsdelivr currency-api, con caché en localStorage.
 */
export async function fetchCopExchangeRates(forceRefresh = false) {
  if (!forceRefresh) {
    try {
      const cachedRaw = localStorage.getItem(CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached?.rates && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
          return cached;
        }
      }
    } catch {}
  }

  let rates = null;
  let updatedAt = new Date().toISOString();

  // Proveedor principal: open.er-api.com
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/COP');
    if (res.ok) {
      const json = await res.json();
      if (json?.result === 'success' && json?.rates) {
        rates = json.rates;
        updatedAt = json.time_last_update_utc || updatedAt;
      }
    }
  } catch {}

  // Fallback: fawazahmed0 currency-api vía jsdelivr
  if (!rates) {
    try {
      const res = await fetch(
        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/cop.json'
      );
      if (res.ok) {
        const json = await res.json();
        if (json?.cop) {
          const upperRates = {};
          Object.entries(json.cop).forEach(([k, v]) => {
            upperRates[k.toUpperCase()] = v;
          });
          rates = upperRates;
          updatedAt = json.date || updatedAt;
        }
      }
    } catch {}
  }

  if (rates) {
    rates.COP = 1;
    const payload = { rates, updatedAt, fetchedAt: Date.now() };
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch {}
    return payload;
  }

  // Último recurso: caché expirada si existe
  try {
    const cachedRaw = localStorage.getItem(CACHE_KEY);
    if (cachedRaw) return JSON.parse(cachedRaw);
  } catch {}

  return { rates: { COP: 1 }, updatedAt: null, fetchedAt: Date.now() };
}

/**
 * Convierte un monto en COP a la divisa destino usando el mapa de tasas.
 */
export function convertFromCop(amountCop, targetCurrency = 'COP', rates = {}) {
  const num = Number(amountCop || 0);
  const code = String(targetCurrency || 'COP').toUpperCase();
  if (code === 'COP') return num;
  const rate = Number(rates?.[code]);
  if (!rate || isNaN(rate)) return null;
  return num * rate;
}

/**
 * Formatea un monto en la divisa indicada.
 */
export function formatCurrencyAmount(amount, currencyCode = 'COP') {
  if (amount === null || amount === undefined || isNaN(amount)) return '—';
  const code = String(currencyCode || 'COP').toUpperCase();
  const meta = getCurrencyMeta(code);
  const isZeroDecimal = code === 'COP' || code === 'CLP' || code === 'PYG';
  try {
    return new Intl.NumberFormat(meta.locale || 'es-CO', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: isZeroDecimal ? 0 : 2,
      maximumFractionDigits: isZeroDecimal ? 0 : 2,
    }).format(amount);
  } catch {
    return `${meta.symbol} ${Number(amount).toFixed(isZeroDecimal ? 0 : 2)} ${code}`;
  }
}
