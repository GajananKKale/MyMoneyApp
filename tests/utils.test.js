// Run with:  npm test   (no database or extra packages needed)
const assert = require('assert');
const { paiseToString } = require('../src/utils/money');
const R = require('../src/utils/dateRanges');

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  - ' + name); };
const ist = (y, m, d, h = 0, mi = 0) => new Date(Date.UTC(y, m - 1, d, h, mi) - R.IST_MS);

// ---- money ----
ok('paiseToString basic', () => {
  assert.strictEqual(paiseToString(85050), '850.50');
  assert.strictEqual(paiseToString(5), '0.05');
  assert.strictEqual(paiseToString(-12345), '-123.45');
  assert.strictEqual(paiseToString(0), '0.00');
});

// ---- ranges: "now" = Monday 15 March 2027, 10:00 IST ----
const now = ist(2027, 3, 15, 10, 0);
const eq = (a, b) => assert.strictEqual(a.toISOString(), b.toISOString());

ok('today', () => { const r = R.getRange('today', {}, now); eq(r.from, ist(2027, 3, 15)); eq(r.to, ist(2027, 3, 16)); });
ok('yesterday', () => { const r = R.getRange('yesterday', {}, now); eq(r.from, ist(2027, 3, 14)); eq(r.to, ist(2027, 3, 15)); });
ok('this week starts Monday', () => { const r = R.getRange('this_week', {}, now); eq(r.from, ist(2027, 3, 15)); eq(r.to, ist(2027, 3, 22)); });
ok('last week', () => { const r = R.getRange('last_week', {}, now); eq(r.from, ist(2027, 3, 8)); eq(r.to, ist(2027, 3, 15)); });
ok('this month', () => { const r = R.getRange('this_month', {}, now); eq(r.from, ist(2027, 3, 1)); eq(r.to, ist(2027, 4, 1)); });
ok('last month', () => { const r = R.getRange('last_month', {}, now); eq(r.from, ist(2027, 2, 1)); eq(r.to, ist(2027, 3, 1)); });
ok('this quarter (Jan-Mar)', () => { const r = R.getRange('this_quarter', {}, now); eq(r.from, ist(2027, 1, 1)); eq(r.to, ist(2027, 4, 1)); });
ok('last quarter (Oct-Dec)', () => { const r = R.getRange('last_quarter', {}, now); eq(r.from, ist(2026, 10, 1)); eq(r.to, ist(2027, 1, 1)); });
ok('last 6 months', () => { const r = R.getRange('last_6_months', {}, now); eq(r.from, ist(2026, 10, 1)); eq(r.to, ist(2027, 4, 1)); });
ok('this year / last year', () => {
  const a = R.getRange('this_year', {}, now); eq(a.from, ist(2027, 1, 1)); eq(a.to, ist(2028, 1, 1));
  const b = R.getRange('last_year', {}, now); eq(b.from, ist(2026, 1, 1)); eq(b.to, ist(2027, 1, 1));
});
ok('financial year in March belongs to the year that started LAST April', () => {
  const r = R.getRange('financial_year', {}, now); eq(r.from, ist(2026, 4, 1)); eq(r.to, ist(2027, 4, 1));
  assert.strictEqual(r.label, 'FY 2026-27');
});
ok('financial year in April starts a new FY', () => {
  const r = R.getRange('financial_year', {}, ist(2027, 4, 2)); eq(r.from, ist(2027, 4, 1)); eq(r.to, ist(2028, 4, 1));
});
ok('last financial year', () => {
  const r = R.getRange('last_financial_year', {}, now); eq(r.from, ist(2025, 4, 1)); eq(r.to, ist(2026, 4, 1));
});
ok('custom range includes the whole end day', () => {
  const r = R.getRange('custom', { from: '2027-01-10', to: '2027-01-12' }, now);
  eq(r.from, ist(2027, 1, 10)); eq(r.to, ist(2027, 1, 13));
});
ok('custom range rejects bad input', () => {
  assert.strictEqual(R.getRange('custom', { from: '2027-01-12', to: '2027-01-10' }, now), null);
  assert.strictEqual(R.getRange('custom', {}, now), null);
  assert.strictEqual(R.getRange('nonsense', {}, now), null);
});
ok('all time has no bounds', () => { const r = R.getRange('all', {}, now); assert.strictEqual(r.from, null); assert.strictEqual(r.to, null); });
ok('a transaction at 11:30 PM IST stays on the same IST day', () => {
  const tx = ist(2027, 3, 14, 23, 30); // that is 18:00 UTC on the 14th
  assert.strictEqual(R.dayKey(tx), '2027-03-14');
  const late = ist(2027, 3, 15, 0, 30); // 19:00 UTC on the 14th, but IST is the 15th
  assert.strictEqual(R.dayKey(late), '2027-03-15');
});

// ---- previous ranges ----
ok('previous of this month = last month', () => {
  const r = R.getRange('this_month', {}, now); const p = R.getPreviousRange('this_month', r);
  eq(p.from, ist(2027, 2, 1)); eq(p.to, ist(2027, 3, 1));
});
ok('previous of this week = last week', () => {
  const r = R.getRange('this_week', {}, now); const p = R.getPreviousRange('this_week', r);
  eq(p.from, ist(2027, 3, 8)); eq(p.to, ist(2027, 3, 15));
});
ok('previous of this year = last year', () => {
  const r = R.getRange('this_year', {}, now); const p = R.getPreviousRange('this_year', r);
  eq(p.from, ist(2026, 1, 1)); eq(p.to, ist(2027, 1, 1));
});
ok('previous of FY = earlier FY', () => {
  const r = R.getRange('financial_year', {}, now); const p = R.getPreviousRange('financial_year', r);
  eq(p.from, ist(2025, 4, 1)); eq(p.to, ist(2026, 4, 1));
});
ok('previous of custom range = same length before', () => {
  const r = R.getRange('custom', { from: '2027-01-10', to: '2027-01-12' }, now); const p = R.getPreviousRange('custom', r);
  eq(p.from, ist(2027, 1, 7)); eq(p.to, ist(2027, 1, 10));
});
ok('no previous range for all time', () => {
  assert.strictEqual(R.getPreviousRange('all', R.getRange('all', {}, now)), null);
});

// ---- buckets ----
ok('month buckets', () => {
  const r = R.getRange('last_6_months', {}, now);
  assert.deepStrictEqual(R.bucketKeys(r.from, r.to, 'month'), ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03']);
});
ok('day buckets', () => {
  const r = R.getRange('this_week', {}, now);
  assert.strictEqual(R.bucketKeys(r.from, r.to, 'day').length, 7);
});

console.log(`\nAll ${n} checks passed`);
