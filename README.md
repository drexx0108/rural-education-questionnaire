# Teachers' Survey Platform

**Unified Two-Survey Website — Survey 01 & Survey 02 + Google Forms / Sheets + Live Results Dashboards + GitHub Pages**

By **Teacher Chegrouche Abderrazak**.

---

## Surveys Included

| Survey | Title | Palette | Questions | Storage |
|---|---|---|---|---|
| **Survey 01** | Challenges of Teaching in the Countryside | Blue / Indigo | 13 questions across 4 sections | Existing Google Form & Sheet (untouched) |
| **Survey 02** | Technology Use in Schools | Teal / Green | 12 questions across 3 sections (+ required Respondent Name & `"Other"` text option) | Dedicated new Google Form & Sheet |

## User Flow

1. Enter **Respondent Name** (required, trimmed, preserved across the selected survey).
2. Choose **Survey 01** or **Survey 02** from the homepage.
3. Complete the single-page questionnaire with expandable sections and live progress tracking.
4. Submit to the corresponding survey's Google Form (with duplicate-submission protection and backend confirmation).
5. View real aggregated statistics and charts under **Results & Statistics** by switching between **Survey 01 Results** and **Survey 02 Results**.

## Privacy & Security

- Each survey writes strictly to its own Google Form and dedicated spreadsheet.
- Public dashboards display only aggregated counts, percentages, submission history dates, and anonymized Q11/Q12 written responses — **Respondent Names are never exposed publicly**.
- Backend IDs and Apps Script source stay outside the public GitHub repository (`backend/` is excluded from GitHub Pages).

## Local Structure

```text
rural-education-questionnaire/
├── index.html                  # Homepage selector, Survey 01, Survey 02, Confirmation, Dashboard
├── css/style.css               # Dual-survey design system (Poppins + Inter)
├── js/
│   ├── api.js                  # Cross-origin JSONP & hidden-iframe POST client
│   ├── app.js                  # View switching, Respondent Name validation & nav
│   ├── validation.js           # Client validation for Survey 01 & Survey 02
│   ├── questionnaire.js        # Expandable sections, progress, Other field, submit flow
│   ├── charts.js               # Chart.js v4 builders for both surveys + written cards
│   └── dashboard.js            # Survey selector tabs, KPIs, manual refresh & 60s sync
├── assets/                     # Editorial photos, SVG icons & illustrations
├── backend/                    # Deploy separately to Google Apps Script (NOT GitHub Pages)
│   ├── appsscript.json
│   ├── Configuration.gs
│   ├── ValidationService.gs
│   ├── FormService.gs
│   ├── SpreadsheetService.gs
│   ├── AnalyticsService.gs
│   └── Code.gs
└── .github/workflows/pages.yml # Publishes ONLY frontend files to GitHub Pages
```

## Backend Setup & Deployment (Google Apps Script)

1. Copy all 6 `.gs` files (and `appsscript.json`) from `backend/` into your Google Apps Script project.
2. Run `setupSurvey02()` once to create and link Survey 02's dedicated Google Form and Spreadsheet (idempotent — refuses to duplicate if already created).
3. Run `verifyBackendSetup()` to verify both `survey01` and `survey02` mappings with zero warnings or errors.
4. Deploy as a **Web app** (`Execute as: Me`, `Who has access: Anyone`). When updating an existing deployment, choose **Manage deployments → Edit → New version** to keep the same `/exec` URL.

## GitHub Pages Deployment

The included `.github/workflows/pages.yml` workflow automatically publishes only `index.html`, `.nojekyll`, `css/`, `js/`, and `assets/` to GitHub Pages on every push to `main`.
