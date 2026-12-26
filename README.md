# MyMoney Backend (Node.js + Express + MongoDB Atlas)

REST API for the MyMoney app. You only need to paste your MongoDB Atlas URL.
Money is stored as whole paise (1 rupee = 100 paise, so 85050 means Rs 850.50).

## 1. Install

    cd finance-backend
    npm install

## 2. Create a free MongoDB Atlas database (about 5 minutes)

1. Sign up at https://www.mongodb.com/cloud/atlas
2. Create a project, then a cluster. Choose the free **M0** tier.
3. **Database Access** > Add New Database User. Pick a username and a password.
   Use letters and numbers only for the password (special characters must be URL-encoded).
4. **Network Access** > Add IP Address > **Allow access from anywhere** (0.0.0.0/0).
5. **Database** > your cluster > **Connect** > **Drivers**. Copy the connection string:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`

## 3. Paste it into .env

    cp .env.example .env        (Windows: copy .env.example .env)

Open `.env` and replace the `MONGODB_URI=` line with your string. Put your real password in place of
PASSWORD. If the string has no database name, the database `mymoney` is used automatically.

That is the only required setting. The secret key for login tokens is generated automatically
the first time the server starts and is saved in your database. Nothing else to configure.

## 4. Run

    npm run dev

You should see `MongoDB connected` and `API running on port 5000`.
Check http://localhost:5000/api/health in a browser.

Run the tests (no database needed): `npm test`

## 5. See your data in Atlas

Atlas > **Database** > **Browse Collections** > database **mymoney**:

| Collection | What is inside |
|---|---|
| users | name, email, hashed password (never the real password) |
| accounts | cash / bank / wallet accounts |
| categories | each user's categories and subcategories |
| transactions | every income, expense and transfer (amount in paise) |
| budgets | budget limits |
| app_config | the auto-generated token secret. Never share or edit this one. |

Every record has a `user` field, the id of the person who owns it.

## 6. Use it from your phone

Same Wi-Fi as your PC. In the app's `.env`: `EXPO_PUBLIC_API_URL=http://YOUR-PC-IP:5000/api`
(find the IP with `ipconfig`). Allow Node.js through the Windows firewall if it cannot connect.

## 7. Deploy for free (needed for an APK your friends use)

1. Push this folder to GitHub (`.env` is git-ignored).
2. On https://render.com create a **Web Service** from the repo. Build: `npm install`. Start: `npm start`.
3. In Render's Environment tab add one variable: `MONGODB_URI` (your Atlas string).
4. Use the https URL Render gives you, plus `/api`, as `EXPO_PUBLIC_API_URL` in the app.

Free instances sleep when idle, so the first request after a break can take up to a minute.

## How your data is protected

- Passwords are hashed with bcrypt and never stored or returned in plain text.
- Every route except register / login / health requires a valid login token (checked on each request).
- Every database query is filtered by the logged-in user's id, so a user can never read, change or
  delete another user's records. Ids sent by the app are re-checked against the user.
- All input is validated; unknown fields (like `user`) are dropped; amounts must be whole paise.
- Requests containing MongoDB operators (`$ne`, `$gt` ...) are rejected, search text is escaped.
- Login and register are rate limited; all other routes have a flood limit too.
- CSV export neutralises spreadsheet formulas.
- Use HTTPS when you deploy (Render provides it) so data is encrypted in transit.
- Never share your `.env`, your Atlas password or the `app_config` collection.

## API overview (all except /auth need `Authorization: Bearer <token>`)

| Method | Path | What it does |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Sign up / log in |
| GET | /api/auth/me | Current user |
| GET/POST/PUT/DELETE | /api/accounts | Accounts with live balances |
| GET/POST/PUT/DELETE | /api/categories | Categories and subcategories |
| GET/POST/PUT/DELETE | /api/transactions | Income, expense, transfer (filters: type, category, account, search, preset, from, to, minAmount, maxAmount, page, limit) |
| GET/POST/PUT/DELETE | /api/budgets | Budgets with spent / remaining / percent / alert level |
| GET | /api/reports/summary, /by-category, /trend, /dashboard | Analytics for a period |
| GET | /api/data/export.csv, /api/data/backup | CSV export and full JSON backup |

Periods: today, yesterday, this_week, last_week, this_month, last_month, this_quarter, last_quarter,
last_6_months, this_year, last_year, financial_year, last_financial_year, custom (from/to as YYYY-MM-DD), all.
Weeks start Monday, quarters are calendar quarters, the financial year runs April to March, all in India time.

## Not built yet

Recurring transactions, financial goals, net worth screen, CSV/Excel import, restore from backup,
receipt uploads, PDF reports.
