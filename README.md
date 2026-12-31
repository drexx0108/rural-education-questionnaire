# Challenges of Teaching in the Countryside

**Rural Education Homework Questionnaire + Live Analytics Dashboard + Google Forms / Sheets Integration + GitHub Pages**

A homework questionnaire website by **Teacher Chegrouche Abderrazak** that extends an **existing** Google Forms questionnaire with a modern, colorful, responsive one-page interface and a live, privacy-preserving analytics dashboard.

---

## Project Structure

```text
rural-education-questionnaire/
│
├── index.html
│
├── css/
│   └── style.css
│
├── js/
│   ├── app.js               # Navigation, mobile drawer, scroll-spy, icons
│   ├── questionnaire.js     # 4 expandable sections, progress bar, submit flow
│   ├── validation.js        # Client-side validation mirroring server rules
│   ├── api.js               # Cross-origin JSONP reads + hidden-iframe POST + status polling
│   ├── dashboard.js         # Live 60s refresh, manual refresh, honest empty/error states
│   └── charts.js            # Chart.js builder for all 13 question charts
│
├── assets/
│   ├── images/              # Cohesive editorial photography (6 images)
│   ├── icons/               # Custom SVG favicon, touch icon & leaf accent
│   └── illustrations/       # Custom SVG illustrations (success & empty states)
│
├── backend/                 # Deploy separately to Google Apps Script (NOT GitHub Pages)
│   ├── appsscript.json      # Apps Script V8 manifest & least-privilege OAuth scopes
│   ├── Configuration.gs     # Existing Form ID, Spreadsheet ID, Item IDs, canonical questions
│   ├── ValidationService.gs # Server validation, normalization, rate-limiting, honeypot
│   ├── FormService.gs       # Official FormApp response creation & submission
│   ├── SpreadsheetService.gs# Read-only access to the linked Google Sheets responses
│   ├── AnalyticsService.gs  # Aggregated KPI & per-question statistics calculation
│   └── Code.gs              # doGet (JSONP), doPost (hidden iframe), verifyBackendSetup()
│
├── .github/workflows/
│   └── pages.yml            # GitHub Actions workflow deploying ONLY the frontend
├── .nojekyll
├── .gitignore
└── README.md
```

> **Note for GitHub Pages:** Only the frontend files (`index.html`, `css/`, `js/`, `assets/`) are served by GitHub Pages. You do not need to publish credentials in the repository — `backend/*.gs` stays in Google Apps Script.

---

## Required Existing IDs (Configuration Needed)

During local workspace inspection, no existing project files or Google Workspace IDs were found on this computer. To connect this website to your **existing** form and spreadsheet (without creating duplicates), you will need:

1. **Existing Google Form ID** — from `https://docs.google.com/forms/d/<FORM_ID>/edit`
2. **Existing linked Google Sheets Spreadsheet ID** — from `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`
3. **Optional Google Form Item IDs** — automatically retrieved by running `inspectExistingForm()` in Apps Script (if left `null`, `FormService.gs` automatically matches items by exact normalized title)
4. **Deployed Google Apps Script Web App URL** — ends in `/exec`, pasted into `js/api.js`

---

## Step 1: Deploy the Google Apps Script Backend

1. Open [Google Apps Script](https://script.google.com/) and open your existing Apps Script project (or create one bound/standalone project connected to your existing Form & Sheet).
2. Copy all 6 files from `backend/` into the Apps Script editor with exact names:
   - `Configuration.gs`
   - `ValidationService.gs`
   - `FormService.gs`
   - `SpreadsheetService.gs`
   - `AnalyticsService.gs`
   - `Code.gs`
3. In `Configuration.gs`, replace:
   - `FORM_ID`: your existing Google Form ID
   - `SPREADSHEET_ID`: your existing linked Google Sheets ID
4. Select `inspectExistingForm` in the top toolbar and click **Run** (authorize Form & Sheets read permissions).
   - Check **Execution log** to confirm the form title, `destinationSpreadsheetId`, and all 13 question item IDs.
   - Copy the numeric item IDs into `CONFIG.ITEM_IDS` in `Configuration.gs` for strict ID-based mapping (recommended).
5. Run `verifyBackendSetup()` to verify Form ID, Spreadsheet ID, linked destination match, all 13 question mappings, and option choice parity in one click. Optionally run `testServerStats()` to preview aggregated JSON counts safely.
6. Click **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Click **Deploy** and copy the resulting **Web app URL** (`https://script.google.com/macros/s/.../exec`).

> **Security note:** Keeping `Execute as: Me` allows the Google Sheets spreadsheet to remain **completely private**. Public visitors only receive aggregated counts and percentages through `doGet?action=stats` — never individual rows, personal data, spreadsheet links, or credentials.

---

## Step 2: Connect the Frontend

Open `js/api.js` and paste your deployed Web App URL into `APPS_SCRIPT_URL`:

```js
APPS_SCRIPT_URL: 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec',
```

Do **not** place Form IDs, Spreadsheet IDs, OAuth tokens, or API keys in any frontend file.

---

## Step 3: Deploy to GitHub Pages

1. Create a GitHub repository (e.g., `rural-education-questionnaire`).
2. Push or upload the repository files (including `.github/workflows/pages.yml` and `.nojekyll`).
   - The included GitHub Actions workflow automatically stages **only** `index.html`, `.nojekyll`, `css/`, `js/`, and `assets/` — keeping `backend/` out of the deployed GitHub Pages site.
3. Go to **Settings → Pages**:
   - Source: **GitHub Actions** (recommended with the included workflow), or **Deploy from a branch** → `main` / `/ (root)`.
4. Wait ~1–2 minutes and open `https://<your-username>.github.io/<repo-name>/`.

---

## Cross-Origin Communication Architecture

Because GitHub Pages (`github.io`) and Google Apps Script (`script.google.com`) run on different domains and Apps Script redirects responses via `script.googleusercontent.com`:

- **Reading statistics (`doGet?action=stats`)**: Verified **JSONP** endpoint returning aggregated statistics only, with strict callback-name sanitization (`/^[a-zA-Z_$][0-9a-zA-Z_$.]{0,63}$/`).
- **Submitting responses (`doPost`)**: Hidden `<iframe>` + form-encoded `POST` carrying a JSON `payload` and unique `requestId` (UUID v4).
- **Confirmation (`doGet?action=status&requestId=...`)**: The frontend polls the backend status endpoint (and accepts matching `postMessage` notifications) and **only** displays the confirmation message after `FormApp`'s `formResponse.submit()` explicitly succeeds and caches `{ status: "success" }`.
- **Duplicate prevention**: `LockService.getScriptLock()` + `CacheService` idempotency keyed by `requestId`, disabled submit button during submission, honeypot field (`website_url`), and sliding-window rate limiting.

---

## Charts & Statistical Methodology

| Question | Chart Type | Notes |
|---|---|---|
| Q1 — Teaching Experience | Doughnut | Single choice, valid responses only |
| Q2 — Subjects Taught | Horizontal Bar | Case-insensitive frequency grouping |
| Q3 — School Location | Doughnut | Single choice, valid responses only |
| Q4 — Grades Taught | Horizontal Bar | Multiple selection (counted independently, can exceed 100%) |
| Q5 — Main Teaching Difficulties | Horizontal Bar | Multiple selection (counted independently, can exceed 100%) |
| Q6 — Access to Teaching Materials | Doughnut | Single choice |
| Q7 — Pupils' Learning Difficulties | Doughnut | Single choice |
| Q8 — Rural Environment & Performance | Doughnut | Single choice |
| Q9 — Internet Connection | Doughnut | Single choice |
| Q10 — Classroom Equipment | Doughnut | Single choice |
| Q11 — Access to Technological Tools | Doughnut | Single choice |
| Q12 — Working Conditions | Doughnut | Single choice |
| Q13 — Suggested Improvements | Horizontal Bar | Multiple selection (counted independently, can exceed 100%) |

- The dashboard automatically refreshes every **60 seconds** with overlap prevention and includes a manual **Refresh Data** button and last-updated timestamp.
- **No fabricated statistics** are ever shown. When unconfigured or empty, the dashboard displays an honest awaiting-data state.

---

## Privacy & Security

- Individual teacher responses are never exposed publicly.
- Google Sheets spreadsheet remains private (no public sharing link needed).
- No OAuth tokens, credentials, or API keys are committed to GitHub.
- Client-side **and** server-side validation enforce all 13 required questions and canonical options.
- Hidden honeypot input and sliding-window rate limiting help deter automated abuse.

---

## Optional: Converting Images to WebP

All images in `assets/images/` are currently optimized JPEG files for universal compatibility. If you would like smaller WebP copies, run with `cwebp` or Pillow (`pip install pillow`):

```bash
cwebp -q 82 assets/images/hero-rural-school.jpg -o assets/images/hero-rural-school.webp
```

Update the corresponding `src` paths in `index.html` after conversion.
