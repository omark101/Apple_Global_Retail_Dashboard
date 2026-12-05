# Apple Global Retail Dashboard

> **University project:** final project for **DSAI 203 – Data Integration and Visualization**
> at **Zewail City of Science, Technology and Innovation**, Fall 2026.
> Made for educational purposes only. Not affiliated with, endorsed by or connected to Apple Inc.

**Team:** Omar Ayman Mohamed Kamal · _Second member_

**Repository:** https://github.com/omark101/Apple_Global_Retail_Dashboard

An interactive business-intelligence dashboard for a multinational retail company. Five raw CSV files are
cleaned and integrated into a SQLite database, served as JSON by a Flask API, and visualised with amCharts 5
across five tabs: **Overview, Sales, Products, Stores and Warranty**.

---

## Features

- **5 tabs, 17 charts**: each chart answers one business question (hover the ⓘ next to its title)
- **Global filters**: year, country, store and category apply to every chart
- **Click to filter**: click a country bar, a map country or a store bar
- **KPIs with context**: each headline number is compared with the previous year or the yearly average
- **Settings menu (⚙)**
  - Theme: Light, Dark or System
  - Colours: Standard or **Colour-blind safe** (Okabe-Ito palette, plus ⚠ markers that do not rely on colour)
  - Numbers: short (`$6.17B`) or full (`$6,166,293,030`)
  - Reset everything
- **Honest handling of incomplete data**: the last, partial month and year are marked instead of shown as a drop
- Loading, empty and error states on every chart; works down to phone width

---

## Dataset

**Apple Global Retail Analytics**: https://github.com/Pranamchand/APPLE-GLOBAL-RETAIL-ANALYTICS

An educational, **simulated** dataset. The figures are not real Apple company data.

| File | Rows | Content |
|---|---:|---|
| `sales.csv` | 1,040,200 | One row per transaction, 1 Jan 2020 to 12 Nov 2024 |
| `products.csv` | 89 | Product name, category, launch date, list price |
| `stores.csv` | 75 | Store name, city, country (19 countries) |
| `category.csv` | 10 | Product categories |
| `warranty.csv` | 30,000 | Warranty claims filed in 2024, with repair status |

Revenue = **units sold × list price (USD)**, because the sales file has no price column.

---

## Tech stack

| Layer | Tools |
|---|---|
| Data cleaning and integration | Python, pandas |
| Database | SQLite (tables, keys, indexes, views) |
| Backend | Flask (JSON API) |
| Frontend | HTML, CSS, JavaScript |
| Charts | amCharts 5 |
| Design | draw.io (ERD) |

---

## How to run

### 1. Requirements

- **Python 3.10 or newer**: check with `python --version`
- **Git**
- **An internet connection** while viewing the dashboard (amCharts loads from a CDN)

### 2. Get the code

```bash
git clone https://github.com/omark101/Apple_Global_Retail_Dashboard.git
cd Apple_Global_Retail_Dashboard
```

The repository is private: ask the owner to add you as a collaborator first.

### 3. Create a virtual environment and install the packages

**Windows (PowerShell)**
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

If PowerShell blocks the activation script, run this once, then try again:
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

### 4. Build the database

The raw CSV files are already in `data/raw/`. One command profiles, cleans, loads and validates them:

```bash
python etl/build_all.py
```

It takes about 30 seconds and ends with:

```
14 of 14 checks passed - report written to reports/validation.md
Build complete
```

This creates `database/apple_retail.db` (about 170 MB). The database is not stored in Git, so run this step
once on every new computer.

> On Windows, close DB Browser for SQLite first: an open database file is locked and cannot be rebuilt.

### 5. Start the dashboard

```bash
python run.py
```

Open **http://127.0.0.1:5000** in your browser. Stop the server with **Ctrl+C**.

### Troubleshooting

| Problem | Fix |
|---|---|
| `Database not found` | Run `python etl/build_all.py` first |
| `The database file is open in another program` | Close DB Browser for SQLite, or disconnect PyCharm's database view |
| KPI numbers show but charts stay empty | Check the internet connection (amCharts loads from a CDN) |
| The page still looks old after an update | Hard-refresh with **Ctrl+Shift+R**, or open it in an incognito window |
| `ModuleNotFoundError: flask` | Activate the virtual environment (step 3) before running |

---

## How it works

```
data/raw/*.csv → etl/ (pandas) → database/apple_retail.db (SQLite) → app/ (Flask, JSON) → browser (amCharts 5)
```

| Step | File | Output |
|---|---|---|
| 1. Profile | `etl/profile_data.py` | `reports/data_profile.md`: rows, types, missing values, duplicates, join checks |
| 2. Clean and transform | `etl/clean_transform.py` | `data/processed/`, `reports/data_quality.md`: adds revenue, year, month, `is_valid` |
| 3. Load | `etl/load_db.py` | SQLite tables with foreign keys, `sales_monthly` summary, indexes, views |
| 4. Validate | `etl/validate_db.py` | `reports/validation.md`: raw CSV totals = database totals |
| 5. Serve | `app/` | Flask validates filters and runs parameterised SQL (no SQL injection), returns JSON |
| 6. Draw | `app/static/js/` | Fetches the JSON and renders every chart with amCharts 5 |

### Database

A star schema: `sales` (fact table) with `products`, `categories` and `stores` (dimensions). `warranty` links to
individual sales (at most one claim per sale). `sales_monthly` is a pre-aggregated copy of `sales`, so filtered
charts stay fast. Four views hold the reusable joins.

### API

Every endpoint accepts the optional filters `?year=&country=&store=&category=`. An invalid value returns
HTTP 400 with a JSON error message.

| Endpoint | Returns |
|---|---|
| `/api/health` | Server and database status |
| `/api/filters` | Valid years, countries, stores and categories |
| `/api/kpis` | Revenue, units, transactions, revenue per sale, warranty claims |
| `/api/sales/monthly`, `/api/sales/yearly` | Revenue and units over time |
| `/api/sales/countries` | Revenue, units, store count and revenue per store by country |
| `/api/products/top`, `/api/products/categories`, `/api/products/price-units` | Product and category performance |
| `/api/stores/ranking` | Stores ranked by revenue (top or bottom) |
| `/api/warranty/summary`, `/status`, `/monthly`, `/rates` | Claims, status split, monthly trend, claim rates |

---

## Project structure

```
Apple_Global_Retail_Dashboard/
├── app/                 Flask application
│   ├── __init__.py      app factory
│   ├── db.py            read-only SQLite connection per request
│   ├── filters.py       filter validation → safe SQL
│   ├── queries.py       all SQL queries
│   ├── api.py           JSON endpoints
│   ├── pages.py         serves the dashboard page
│   ├── templates/       index.html
│   └── static/          css/, js/ (charts, filters, settings, tabs/), fonts/
├── data/
│   ├── raw/             original CSV files (never edited)
│   └── processed/       cleaned CSVs (generated, not in Git)
├── database/            schema.sql, indexes.sql, views.sql (+ generated apple_retail.db)
├── etl/                 profile → clean → load → validate, run together by build_all.py
├── reports/             data profile, data quality and validation reports
├── docs/                ERD, screenshots, final report
├── run.py               starts the dashboard locally
├── wsgi.py              entry point for web hosting
└── requirements.txt     flask, pandas, pytest
```

---

## Data notes and limitations

- **Simulated data:** very even distributions (every store earns within about 6% of every other), so the insights
  describe this dataset, not real retail behaviour.
- **List prices only:** no historical prices, discounts or costs, so profit cannot be calculated.
- **Incomplete last period:** the data stops on 12 November 2024. November 2024 is left out of trend lines, and
  2024 is marked as incomplete.
- **Warranty:** claims were filed in 2024 but belong to sales from 2020–2024. Claim rate = valid claims per
  100 sales. 2,687 claims dated before their own sale are flagged and excluded from rates.
- **Unreliable launch dates:** 47% of sales happen before the product's launch date, so launch dates are not used.

Every issue and the decision taken are listed in `reports/data_quality.md`.

---

## Acknowledgements

- Dataset: [Apple Global Retail Analytics](https://github.com/Pranamchand/APPLE-GLOBAL-RETAIL-ANALYTICS) by Pranamchand
- Charts: [amCharts 5](https://www.amcharts.com/) (free version, with attribution)
- Typeface: Schibsted Grotesk (SIL Open Font License, `app/static/fonts/OFL-LICENSE.txt`)

Created for academic coursework. All product and company names belong to their respective owners.
