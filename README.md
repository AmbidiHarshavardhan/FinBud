# FinBud: your AI money buddy

FinBud tracks every balance, card, loan, investment, employer benefit and expense in one place. It does the math, tells you whether you're on the positive or negative side each month, explains every number with charts, reminds you before payments are due, and coaches you with an AI agent that runs real simulations on your data.

![Dashboard](docs/screenshots/dashboard.jpg)

| Dark mode | Mobile | AI coach |
|---|---|---|
| ![Dark dashboard](docs/screenshots/dashboard-dark.jpg) | ![Mobile](docs/screenshots/mobile.jpg) | ![Coach](docs/screenshots/coach.jpg) |

## Features

- **Accounts & debts**: checking, savings, wallets, investments, retirement, crypto, property; credit cards (limits, APR, utilization), loans, mortgages, student loans, BNPL, money owed.
- **Income & bills**: salaries at any frequency, recurring bills and subscriptions (essential vs. wants, autopay), employer benefits (401k match, insurance, HSA, stock plans), plus a 50/30/20 budget check.
- **Transactions**: log anything in seconds (press **N** anywhere), flag **major** and **accidental/unplanned** expenses.
- **Dashboard**: net worth and trend, monthly surplus or shortfall broken down, financial health score (0–100), cash, investments, credit use, emergency-fund months, upcoming payments, goals, biggest expenses.
- **Analytics**: 12-month income vs. spending, category heatmap, key ratios (savings rate, debt-to-income, utilization), and the true cost of accidents (share of income, days of work, 10-year opportunity cost).
- **Goals & payoff planner**: avalanche vs. snowball debt simulator with a debt-free date and interest saved; goal forecasts; savings growth projections.
- **Reminders**: calendar view of every bill and debt payment, one-click export to Apple / Google / Outlook calendars (`.ics` with repeat rules and alerts), per-event Google/Outlook links, device notifications.
- **AI coach**: chat agent with tools (debt payoff simulation, savings projection, affordability check) that can also propose reminders, goals and expenses you add with one tap. Works with **Google Gemini** by default or any OpenAI-compatible API. Without a key it answers from a built-in rules engine.
- **Accounts & security**: sign up with email verification, sign in, forgot password, **two-factor authentication** with Microsoft Authenticator (or any TOTP app), change password, sign-in history, data export, account deletion.
- **Every device**: responsive layout, light/dark themes, installable app (PWA) on iPhone, iPad, Android, Mac and Windows, with real-time sync across devices.

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (static export), React 19, Tailwind CSS 4, Recharts |
| Auth | Amazon Cognito via Amplify Gen 2 (email, verification, password reset, TOTP MFA) |
| Database | AWS AppSync + DynamoDB via Amplify Data, owner-scoped records, real-time subscriptions |
| AI | AWS Lambda (`amplify/functions/ai-coach`) calling Gemini's OpenAI-compatible API |
| Hosting | AWS Amplify Hosting (CDN), CI/CD from this repo |

```
amplify/            backend (auth, data schema, ai-coach Lambda)
src/app/            pages: landing, /app dashboard and feature pages
src/components/     UI kit, charts, app shell, sign-in
src/lib/finance/    money math engine (pure, unit tested)
src/lib/coach/      AI agent loop and tools
src/lib/store/      data layer (Amplify cloud or local demo)
tests/              unit tests
```

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000, demo mode with sample data
npm test           # unit tests for the finance engine and AI agent
npm run build      # static build in ./out
```

Without a deployed backend, FinBud runs in **demo mode**: sample data stored in your browser, no sign-in. Once `amplify_outputs.json` exists (from a sandbox or a deploy), sign-in and the cloud database switch on automatically.

## Deploy to AWS Amplify

1. **Connect the repo.** In the [AWS Amplify console](https://console.aws.amazon.com/amplify/), choose **Create new app → GitHub**, pick `FinBud` and the `main` branch. Amplify reads `amplify.yml` from the repo, so accept the detected build settings.
2. **Add the AI key as a secret.** Open the app → **Hosting → Secrets → Manage secrets**, add `AI_API_KEY` with your Gemini key from [Google AI Studio](https://aistudio.google.com/apikey). (Use the value `none` to run without AI.)
3. **Deploy.** Start the build (or choose **Redeploy this version** if the first build ran before the secret existed). Amplify creates Cognito, AppSync, DynamoDB and the Lambda, then publishes the site.
4. Open the Amplify URL, create an account, and turn on two-factor in **Settings → Security**.

Optional build environment variables (Amplify → Hosting → Environment variables):

| Variable | Default | Example |
|---|---|---|
| `AI_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta/openai` | `https://api.openai.com/v1` |
| `AI_MODEL` | `gemini-flash-latest` | `gpt-4.1-mini` |

To develop against a personal cloud backend: `npx ampx sandbox secret set AI_API_KEY`, then `npx ampx sandbox` (needs AWS credentials locally).

## Native apps

FinBud already installs as an app from the browser on every platform (Settings → Get the app). Because it's a static build, the same `out/` folder can be wrapped with Capacitor (iOS/Android store apps) or Tauri (macOS/Windows desktop apps) when you're ready to ship to app stores.

---

FinBud gives general educational guidance, not professional financial advice.
