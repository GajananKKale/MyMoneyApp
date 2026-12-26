// Date range helpers. India has no daylight saving, so IST is a fixed UTC+05:30.
// Ranges are { from: Date|null, to: Date|null, label } where `from` is inclusive
// and `to` is EXCLUSIVE (use $gte / $lt).

const IST_MS = 330 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

const toIST = (d) => new Date(d.getTime() + IST_MS); // read with getUTC*()
const fromIST = (y, m, d = 1) => new Date(Date.UTC(y, m, d) - IST_MS);

function startOfDayIST(date) {
  const t = toIST(date);
  return fromIST(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
}

function parseDateIST(value) {
  // Accepts "YYYY-MM-DD" (treated as an IST calendar day) or a full ISO string.
  if (typeof value !== 'string') return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return fromIST(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : startOfDayIST(d);
}

const PRESETS = [
  'today', 'yesterday', 'this_week', 'last_week', 'this_month', 'last_month',
  'this_quarter', 'last_quarter', 'last_6_months', 'this_year', 'last_year',
  'financial_year', 'last_financial_year', 'custom', 'all',
];

function getRange(preset = 'this_month', opts = {}, now = new Date()) {
  const t = toIST(now);
  const y = t.getUTCFullYear();
  const m = t.getUTCMonth();
  const sod = startOfDayIST(now);

  switch (preset) {
    case 'today':
      return { from: sod, to: new Date(sod.getTime() + DAY), label: 'Today' };
    case 'yesterday':
      return { from: new Date(sod.getTime() - DAY), to: sod, label: 'Yesterday' };
    case 'this_week':
    case 'last_week': {
      const diff = (t.getUTCDay() + 6) % 7; // weeks start on Monday
      const start = new Date(sod.getTime() - diff * DAY);
      if (preset === 'this_week') return { from: start, to: new Date(start.getTime() + 7 * DAY), label: 'This week' };
      return { from: new Date(start.getTime() - 7 * DAY), to: start, label: 'Last week' };
    }
    case 'this_month':
      return { from: fromIST(y, m, 1), to: fromIST(y, m + 1, 1), label: 'This month' };
    case 'last_month':
      return { from: fromIST(y, m - 1, 1), to: fromIST(y, m, 1), label: 'Last month' };
    case 'this_quarter': {
      const q = Math.floor(m / 3) * 3;
      return { from: fromIST(y, q, 1), to: fromIST(y, q + 3, 1), label: 'This quarter' };
    }
    case 'last_quarter': {
      const q = Math.floor(m / 3) * 3;
      return { from: fromIST(y, q - 3, 1), to: fromIST(y, q, 1), label: 'Last quarter' };
    }
    case 'last_6_months':
      return { from: fromIST(y, m - 5, 1), to: fromIST(y, m + 1, 1), label: 'Last 6 months' };
    case 'this_year':
      return { from: fromIST(y, 0, 1), to: fromIST(y + 1, 0, 1), label: 'This year' };
    case 'last_year':
      return { from: fromIST(y - 1, 0, 1), to: fromIST(y, 0, 1), label: 'Last year' };
    case 'financial_year':
    case 'last_financial_year': {
      // Indian financial year: 1 April to 31 March
      let startYear = m >= 3 ? y : y - 1;
      if (preset === 'last_financial_year') startYear -= 1;
      return {
        from: fromIST(startYear, 3, 1),
        to: fromIST(startYear + 1, 3, 1),
        label: `FY ${startYear}-${String(startYear + 1).slice(2)}`,
      };
    }
    case 'custom': {
      const from = parseDateIST(opts.from);
      const toDay = parseDateIST(opts.to);
      if (!from || !toDay) return null;
      if (toDay < from) return null;
      return { from, to: new Date(toDay.getTime() + DAY), label: 'Custom range' };
    }
    case 'all':
      return { from: null, to: null, label: 'All time' };
    default:
      return null;
  }
}

function shiftMonths(date, n) {
  const t = toIST(date);
  return fromIST(t.getUTCFullYear(), t.getUTCMonth() + n, t.getUTCDate());
}

/** The period right before `range`, used for "vs previous" comparisons. */
function getPreviousRange(preset, range) {
  if (!range || !range.from || !range.to) return null;
  const monthsByPreset = {
    this_month: 1, last_month: 1, this_quarter: 3, last_quarter: 3,
    last_6_months: 6, this_year: 12, last_year: 12, financial_year: 12, last_financial_year: 12,
  };
  const n = monthsByPreset[preset];
  if (n) {
    return { from: shiftMonths(range.from, -n), to: shiftMonths(range.to, -n), label: 'Previous period' };
  }
  const len = range.to.getTime() - range.from.getTime(); // days, weeks, custom
  return { from: new Date(range.from.getTime() - len), to: range.from, label: 'Previous period' };
}

const pad2 = (n) => String(n).padStart(2, '0');
const dayKey = (date) => {
  const t = toIST(date);
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
};
const monthKey = (date) => dayKey(date).slice(0, 7);

/** Every bucket key ('YYYY-MM-DD' or 'YYYY-MM') between from and to (exclusive). */
function bucketKeys(from, to, granularity) {
  const keys = [];
  if (!from || !to || to <= from) return keys;
  if (granularity === 'day') {
    for (let d = startOfDayIST(from); d < to && keys.length < 400; d = new Date(d.getTime() + DAY)) {
      keys.push(dayKey(d));
    }
  } else {
    const f = toIST(from);
    let y = f.getUTCFullYear();
    let m = f.getUTCMonth();
    for (let d = fromIST(y, m, 1); d < to && keys.length < 400; d = fromIST(y, ++m, 1)) {
      keys.push(monthKey(d));
    }
  }
  return keys;
}

module.exports = {
  IST_MS, DAY, PRESETS, toIST, fromIST, startOfDayIST, parseDateIST,
  getRange, getPreviousRange, bucketKeys, dayKey, monthKey,
};
