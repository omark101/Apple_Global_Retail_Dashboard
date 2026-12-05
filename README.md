# Global Retail Dashboard

> **University project.** Final project for **DSAI 203 – Data Integration and Visualization**,
> Zewail City of Science, Technology and Innovation, Fall 2026.
> Built for educational purposes only. It is not affiliated with, endorsed by or connected to Apple Inc.


An interactive business-intelligence dashboard for a multinational retail company. Raw CSV files are cleaned
and integrated into a SQLite database, served as JSON by a Flask API, and visualised with amCharts 5 across five
tabs: Overview, Sales, Products, Stores and Warranty.

---

## Dataset

**Apple Global Retail Analytics**: https://github.com/Pranamchand/APPLE-GLOBAL-RETAIL-ANALYTICS

An educational, **simulated** dataset. The figures are not real Apple company data.

| File | Rows | Content |
|---|---:|---|
| `sales.csv` | 1,040,200 | One row per transaction, Jan 2020 to 12 Nov 2024 |
| `products.csv` | 89 | Product name, category, launch date, list price |
| `stores.csv` | 75 | Store name, city, country (19 countries) |
| `category.csv` | 10 | Product categories |
| `warranty.csv` | 30,000 | Warranty claims filed in 2024, with repair status |

Revenue is calculated as **units sold × list price (USD)**, because the sales file has no price column.

---

## Features

- **5 dashboard tabs, 17 charts**, each answering one business question (hover the ⓘ next to a chart title)
- **Global filters**: year, country, store and category apply to every chart
- **Click to filter**: click a country bar, a map country or a store bar
- **KPIs with context**: each headline number is compared with the previous year or the yearly average
- **Settings menu (⚙)**:
  - Theme: Light, Dark or System
  - Colours: Standard or **Colour-blind safe** (Okabe-Ito palette, with ⚠ markers that do not rely on colour)
  - Numbers: short (`$6.17B`) or full (`$6,166,293,030`)
  - Reset everything
- **Honest handling of incomplete data**: November 2024 and the year 2024 are marked as incomplete instead
  of being shown as a drop
- Loading, empty and error states on every chart; responsive down to phone width

---

## Tech stack

| Layer | Tools |
|---|---|
| Data cleaning and integration | Python, pandas |
| Database | SQLite (tables, keys, indexes, views) |
| Backend | Flask (JSON API) |
| Frontend | HTML, CSS, JavaScript |
| Charts | amCharts 5 |
| Diagrams | draw.io (ERD) |

---

## How to run

### 1. Requirements

- **Python 3.10 or newer**: check with `python --version`
- **Git**
- **An internet connection** while viewing the dashboard (the amCharts library loads from a CDN)

### 2. Get the code

```bash
git clone https://github.com/<your-github-user>/<your-repo>.git
cd <your-repo>
```

### 3. Create a virtual environment and install packages

**Windows (PowerShell):**
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

If PowerShell refuses to run the activation script, run this once and try again:
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

### 4. Build the database

The five raw CSV files are already in `data/raw/`. One command profiles, cleans, loads and validates them:

```bash
python etl/build_all.py
```

It takes about 30 seconds and should end with:

```
14 of 14 checks passed - report written to reports/validation.md
Build complete
```

This creates `database/apple_retail.db` (~170 MB). The database file is not stored in Git, so this step is
needed once on every new computer.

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
| `The database file is open in another program` | Close DB Browser for SQLite or disconnect PyCharm's database view |
| KPI numbers appear but charts stay empty | Check the internet connection (amCharts loads from a CDN) |
| Page still looks old after an update | Hard-refresh with **Ctrl+Shift+R**, or open it in an incognito window |
| `ModuleNotFoundError: flask` | Activate the virtual environment (step 3) before running |

---

## How it works

```
data/raw/*.csv  →  etl/ (pandas)  →  database/apple_retail.db (SQLite)  →  app/ (Flask API, JSON)  →  browser (amCharts 5)
```

1. **`etl/profile_data.py`**: inspects the raw files (rows, types, missing values, duplicates, join keys) →
   `reports/data_profile.md`
2. **`etl/clean_transform.py`**: standardises columns, validates every rule, adds `revenue`, `year`, `month` and
   the `is_valid` flag → `data/processed/`, `reports/data_quality.md`
3. **`etl/load_db.py`**: creates the schema, loads the data with foreign keys on, builds the `sales_monthly`
   summary table, the indexes and the views
4. **`etl/validate_db.py`**: recalculates the totals from the raw CSVs and compares them with the database →
   `reports/validation.md`
5. **`app/`**: Flask validates every filter and runs parameterised SQL (no SQL injection), returning JSON
6. **`app/static/js/`**: fetches the JSON and draws every chart with amCharts 5

### Database

Star schema: `sales` (fact) with `products`, `categories` and `stores` (dimensions); `warranty` links to
individual sales (at most one claim per sale). `sales_monthly` is a pre-aggregated copy of `sales` so filtered
charts stay fast. Four views hold the reusable joins. See `docs/ERD.png`.

### API endpoints

All endpoints accept the optional filters `?year=&country=&store=&category=`. An invalid value returns
HTTP 400 with a JSON error message.

| Endpoint | Returns |
|---|---|
| `/api/health` | Server and database status |
| `/api/filters` | Valid years, countries, stores and categories |
| `/api/kpis` | Revenue, units, transactions, revenue per sale, warranty claims |
| `/api/sales/monthly` · `/api/sales/yearly` | Revenue and units over time |
| `/api/sales/countries` | Revenue, units, store count, revenue per store by country |
| `/api/products/top` · `/api/products/categories` · `/api/products/price-units` | Product and category performance |
| `/api/stores/ranking` | Stores ranked by revenue (top or bottom) |
| `/api/warranty/summary` · `/status` · `/monthly` · `/rates` | Claims, status split, monthly trend, claim rates |

---

## Project structure

```
├── app/                    Flask application
│   ├── __init__.py         app factory
│   ├── db.py               read-only SQLite connection per request
│   ├── filters.py          filter validation → safe SQL
│   ├── queries.py          every SQL query, one function per chart
│   ├── api.py              JSON endpoints
│   ├── pages.py            serves the dashboard page
│   ├── templates/          index.html
│   └── static/             css/, js/ (charts, filters, settings, tabs/), fonts/
├── data/
│   ├── raw/                original CSV files (never edited)
│   └── processed/          cleaned CSVs (generated, not in Git)
├── database/               schema.sql, indexes.sql, views.sql (+ generated apple_retail.db)
├── etl/                    profile → clean → load → validate, and build_all.py
├── reports/                data profile, data quality and validation reports
├── docs/                   ERD, screenshots, final report
├── run.py                  start locally
├── wsgi.py                 entry point for hosting
└── requirements.txt
```

---

## Data notes and limitations

- **Simulated data**: very even distributions (for example, every store earns within 6% of every other), so the
  insights describe this dataset, not real retail behaviour.
- **List prices**: revenue uses the current product price; the data has no historical prices, discounts or costs,
  so profit cannot be calculated.
- **Incomplete last period**: data stops on 12 November 2024. November 2024 is left out of trend lines, and 2024 is
  marked as incomplete.
- **Warranty**: claims were filed in 2024 but belong to sales from 2020–2024. Claim rate = valid claims per
  100 sales. 2,687 claims dated before their own sale are flagged and excluded from rates.
- **Launch dates are unreliable**: 47% of sales happen before the product's launch date, so launch dates are
  not used in any analysis.

All issues and decisions are documented in `reports/data_quality.md`.

---

## Acknowledgements

- Dataset: [Apple Global Retail Analytics](https://github.com/Pranamchand/APPLE-GLOBAL-RETAIL-ANALYTICS) by Pranamchand
- Charts: [amCharts 5](https://www.amcharts.com/) (free version, with attribution)
- Typeface: Schibsted Grotesk (SIL Open Font License, see `app/static/fonts/OFL-LICENSE.txt`)

This project was created for academic coursework. All product and company names belong to their respective owners.
