// Run with:  npm test   (needs no database)
const assert = require('assert');
const schemas = require('../src/schemas');
const { levelFor } = require('../src/utils/budgetLevels');
const { csvCell } = require('../src/utils/csv');
const { hasOperatorKeys } = require('../src/middleware/noSqlGuard');
const { hasDatabaseName } = require('../src/utils/uri');
const { isObjectId, escapeRegex } = require('../src/utils/validators');

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  - ' + name); };
const rejects = (schema, input) => assert.strictEqual(schema.safeParse(input).success, false, JSON.stringify(input));
const accepts = (schema, input) => { const r = schema.safeParse(input); assert.ok(r.success, r.error && r.error.message); return r.data; };

const ID1 = '64b7f0c2a1b2c3d4e5f60718';
const ID2 = '64b7f0c2a1b2c3d4e5f60719';
const tx = { type: 'expense', amount: 85050, category: ID1, account: ID2 };

// ---------- money must be whole paise ----------
ok('valid expense accepted', () => accepts(schemas.transaction, tx));
ok('decimal amount rejected (no float money)', () => rejects(schemas.transaction, { ...tx, amount: 850.5 }));
ok('string amount rejected', () => rejects(schemas.transaction, { ...tx, amount: '85050' }));
ok('zero / negative amount rejected', () => { rejects(schemas.transaction, { ...tx, amount: 0 }); rejects(schemas.transaction, { ...tx, amount: -100 }); });
ok('absurd amount rejected', () => rejects(schemas.transaction, { ...tx, amount: 1e15 }));
ok('NaN / Infinity rejected', () => { rejects(schemas.transaction, { ...tx, amount: NaN }); rejects(schemas.transaction, { ...tx, amount: Infinity }); });

// ---------- users can never set who owns a record ----------
ok('extra fields such as "user" are stripped', () => {
  const d = accepts(schemas.transaction, { ...tx, user: ID1, _id: ID1, isAdmin: true });
  assert.ok(!('user' in d) && !('_id' in d) && !('isAdmin' in d));
});
ok('same for accounts, categories, budgets', () => {
  assert.ok(!('user' in accepts(schemas.account, { name: 'x', type: 'bank', user: ID1 })));
  assert.ok(!('user' in accepts(schemas.category, { type: 'expense', name: 'x', user: ID1 })));
  assert.ok(!('user' in accepts(schemas.budget, { amount: 100, user: ID1 })));
});

// ---------- injection ----------
ok('operator objects are rejected as ids', () => {
  rejects(schemas.transaction, { ...tx, category: { $ne: null } });
  rejects(schemas.transaction, { ...tx, account: { $gt: '' } });
  rejects(schemas.transaction, { ...tx, account: 'not-an-id' });
});
ok('operator objects rejected as login credentials', () => {
  rejects(schemas.login, { email: { $ne: null }, password: { $ne: null } });
  rejects(schemas.login, { email: 'a@b.com', password: { $ne: '' } });
});
ok('isObjectId only accepts 24 hex characters', () => {
  assert.ok(isObjectId(ID1));
  assert.ok(!isObjectId('123') && !isObjectId({ $gt: '' }) && !isObjectId(undefined) && !isObjectId(ID1 + 'z'));
});
ok('guard blocks $operators and dotted keys anywhere in the request', () => {
  assert.ok(hasOperatorKeys({ a: { $gt: 1 } }));
  assert.ok(hasOperatorKeys({ list: [{ ok: 1 }, { $where: 'x' }] }));
  assert.ok(hasOperatorKeys({ 'a.b': 1 }));
  assert.ok(!hasOperatorKeys({ merchant: 'Big Bazaar', tags: ['a', 'b'], nested: { amount: 5 } }));
  assert.ok(!hasOperatorKeys(undefined) && !hasOperatorKeys(null) && !hasOperatorKeys('text'));
});
ok('search text is regex-escaped', () => {
  assert.strictEqual(escapeRegex('a.b*c(d)'), 'a\\.b\\*c\\(d\\)');
  assert.ok(new RegExp(escapeRegex('(((')).test('(((')); // would throw if not escaped
});

// ---------- accounts / limits ----------
ok('register rules', () => {
  rejects(schemas.register, { name: 'A', email: 'a@b.com', password: 'short' });
  rejects(schemas.register, { name: 'A', email: 'not-an-email', password: 'longenough1' });
  rejects(schemas.register, { name: '', email: 'a@b.com', password: 'longenough1' });
  const d = accepts(schemas.register, { name: ' Asha ', email: '  ASHA@Example.COM ', password: 'longenough1' });
  assert.strictEqual(d.email, 'asha@example.com');
  assert.strictEqual(d.name, 'Asha');
});
ok('tags and text length limits', () => {
  rejects(schemas.transaction, { ...tx, tags: Array(11).fill('t') });
  rejects(schemas.transaction, { ...tx, notes: 'x'.repeat(1001) });
  rejects(schemas.transaction, { ...tx, type: 'gift' });
  rejects(schemas.transaction, { ...tx, paymentMethod: 'bitcoin' });
});
ok('category colour must be a hex value', () => {
  rejects(schemas.category, { type: 'expense', name: 'x', color: 'red; DROP' });
  accepts(schemas.category, { type: 'expense', name: 'x', color: '#aabbcc' });
});
ok('custom budget needs valid dates', () => {
  rejects(schemas.budget, { amount: 100, period: 'custom' });
  rejects(schemas.budget, { amount: 100, period: 'custom', startDate: '2027-02-01', endDate: '2027-01-01' });
  accepts(schemas.budget, { amount: 100, period: 'custom', startDate: '2027-01-01', endDate: '2027-01-31' });
  accepts(schemas.budget, { amount: 100 });
});

// ---------- csv ----------
ok('CSV export neutralises formulas and quotes', () => {
  assert.strictEqual(csvCell('=HYPERLINK("http://evil")'), '"\'=HYPERLINK(""http://evil"")"');
  assert.strictEqual(csvCell('+91 98765'), '"\'+91 98765"');
  assert.strictEqual(csvCell('say "hi"'), '"say ""hi"""');
  assert.strictEqual(csvCell(null), '""');
  assert.strictEqual(csvCell('Big Bazaar, Pune'), '"Big Bazaar, Pune"');
});

// ---------- budget alert thresholds ----------
ok('budget alert levels at 50 / 75 / 90 / 100 %', () => {
  const t = [[0, 'ok'], [49.9, 'ok'], [50, 'notice'], [74.9, 'notice'], [75, 'warning'], [89.9, 'warning'], [90, 'critical'], [99.9, 'critical'], [100, 'exceeded'], [250, 'exceeded']];
  for (const [p, l] of t) assert.strictEqual(levelFor(p), l, `${p}%`);
});

// ---------- atlas url ----------
ok('connection string database detection', () => {
  assert.ok(hasDatabaseName('mongodb+srv://u:p@c0.abc.mongodb.net/mymoney?retryWrites=true&w=majority'));
  assert.ok(hasDatabaseName('mongodb://localhost:27017/mymoney'));
  assert.ok(!hasDatabaseName('mongodb+srv://u:p@c0.abc.mongodb.net/?retryWrites=true&w=majority'));
  assert.ok(!hasDatabaseName('mongodb+srv://u:p@c0.abc.mongodb.net'));
});

console.log(`\nAll ${n} security checks passed`);
