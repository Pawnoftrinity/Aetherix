# Aetherix

Personal trading assistant. Paper trading first.

## What is here (M1a: foundation)

| Folder | Contents |
| --- | --- |
| `web/` | React + Vite app: six-tab shell, light (Sorbet) and dark (Amethyst) |
| `api/` | Cloudflare Worker: checks the Access token, serves the app and `/api/me` |
| `db/migrations/` | D1 schema (users, settings, audit log) |
| `.github/workflows/` | Checks every pull request; deploys `main` to Cloudflare |

One Worker serves everything at `aetherix.bluehexion.com`. The `workers.dev` and
preview addresses are off. Without valid Access settings the Worker refuses every request.

## Setup (all from a phone browser, in this order)

Never put a token, key or secret in this repository or in a chat.

### 1. Protect the address with Cloudflare Access
Cloudflare dashboard → **Zero Trust → Access controls → Applications → Create new application → Self-hosted**.
- Public hostname: subdomain `aetherix`, domain `bluehexion.com`
- Policy: action **Allow**, include **Emails** → your address only
- Login method: **One-time PIN** (if it is not listed, add it first under Zero Trust → Integrations → Identity providers)
- Session duration: **1 month**

After saving, edit the application and copy the **Application Audience (AUD) Tag**
(under Additional settings). You need it in step 4.

### 2. Give GitHub permission to deploy
Cloudflare → **API Tokens → Create Token**, start from **Edit Cloudflare Workers**, then:
- add the permission **Account → D1 → Edit**
- limit it to your account and the `bluehexion.com` zone

Copy the token once. Copy your **Account ID** too (Workers & Pages overview).

GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

### 3. Deploy
Merge the pull request. Watch the **Actions** tab until both jobs are green.
`aetherix.bluehexion.com` must not already have a DNS record; the deploy creates it.

### 4. Tell the Worker who may enter
Cloudflare → **Workers & Pages → aetherix → Settings → Variables and Secrets**.
Add three entries, each with type **Secret**:

| Name | Value |
| --- | --- |
| `ACCESS_TEAM_DOMAIN` | `<your-team-name>.cloudflareaccess.com` |
| `ACCESS_AUD` | the AUD tag from step 1 |
| `ALLOWED_EMAIL` | your email address |

Save and deploy. Secrets stay in place across later deploys.

### 5. Test
Open `https://aetherix.bluehexion.com` on your phone, enter the emailed code, and
check that Home shows **Signed in as …** and **Database OK**.

GitHub and Google sign-in are added after this works.

## Troubleshooting

| You see | Meaning |
| --- | --- |
| `Sign-in is not configured yet.` | A secret from step 4 is missing or misnamed |
| `Not signed in.` | The Access application does not cover this hostname |
| `Your session is invalid or has expired.` | Reload; if it stays, recheck the team domain and AUD tag |
| `This account is not allowed.` | The email differs from `ALLOWED_EMAIL` |
| `Database not reachable` | Check the migration step in the Actions log |

## Local development

```
npm install
npm run typecheck
npm test
npm run build
```
