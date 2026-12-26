// Every piece of data from the app is checked here before it touches the database.
const { z, objectId } = require('./utils/validators');
const { PAYMENT_METHODS, ACCOUNT_TYPES } = require('./constants');

const optText = (max) => z.string().trim().max(max).optional().default('');

const register = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const login = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required').max(128),
});

const account = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  type: z.enum(ACCOUNT_TYPES),
  openingBalance: z.number().int().min(-1e12).max(1e12).default(0), // paise
});

const category = z.object({
  type: z.enum(['expense', 'income']),
  name: z.string().trim().min(1, 'Name is required').max(60),
  icon: z.string().trim().min(1).max(8).default('📦'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid colour').default('#94A3B8'),
  subcategories: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
});

const transaction = z.object({
  type: z.enum(['income', 'expense', 'transfer']),
  amount: z.number().int('Amount must be in paise (whole number)').positive('Amount must be greater than 0').max(1e12),
  date: z.coerce.date().optional(),
  category: objectId.nullable().optional(),
  subcategory: optText(60),
  account: objectId,
  toAccount: objectId.nullable().optional(),
  merchant: optText(100),
  description: optText(200),
  notes: optText(1000),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).optional().default([]),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default('other'),
});

const budget = z
  .object({
    category: objectId.nullable().optional(),
    period: z.enum(['monthly', 'weekly', 'custom']).default('monthly'),
    amount: z.number().int().positive('Budget must be greater than 0').max(1e12),
    startDate: z.coerce.date().nullable().optional(),
    endDate: z.coerce.date().nullable().optional(),
  })
  .refine((d) => d.period !== 'custom' || (d.startDate && d.endDate && d.endDate >= d.startDate), {
    message: 'Custom budgets need a start date and an end date after it',
  });

module.exports = { register, login, account, category, transaction, budget };
