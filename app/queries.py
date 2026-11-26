"""
queries.py - every SQL query the dashboard uses, one function per chart.

Each function receives validated filters (from filters.parse_filters) and
returns plain Python lists/dicts that api.py sends as JSON.

Sources:
  v_sales_enriched     monthly sales + store, product, category columns
  v_warranty_enriched  claims + the product, category, store of their sale

Metric definitions (same everywhere):
  revenue       SUM(quantity * list price), calculated once in the ETL
  transactions  number of sales rows (1 row = 1 transaction)
  claim rate    valid claims / transactions * 100, for the same filters.
                Claims were filed in 2024 but belong to sales from 2020-2024,
                so the year filter on warranty data means "year of the sale".
"""
from .db import query, query_one
from .filters import where

SALES = "v_sales_enriched"
CLAIMS = "v_warranty_enriched"
SALE_YEAR = "CAST(substr(sale_date, 1, 4) AS INTEGER)"     # year of the sale behind a claim

_period = {}      # cache: first/last sale date in the data


def data_period():
    """First and last sale date, used to mark incomplete months and years."""
    if not _period:
        row = query_one("SELECT MIN(sale_date) AS first, MAX(sale_date) AS last FROM sales")
        _period.update(row)
    return _period


def _month_is_complete(last_date):
    """True if the data's last day is the last day of its month (e.g. 2024-11-30)."""
    import calendar
    y, m, d = (int(x) for x in last_date.split("-"))
    return d == calendar.monthrange(y, m)[1]


def _r(x):
    """Round money and rates to 2 decimals; None becomes 0."""
    return round(x or 0, 2)


# ---------------------------------------------------------------------------
# KPIs
# ---------------------------------------------------------------------------
def kpis(f):
    w, p = where(f)
    s = query_one(f"""SELECT SUM(revenue) AS revenue, SUM(units) AS units,
                             SUM(transactions) AS transactions
                      FROM {SALES} {w}""", p)
    wc, pc = where(f, year_col=SALE_YEAR)
    claims = query_one(f"SELECT COUNT(*) AS n FROM {CLAIMS} {wc}", pc)["n"]

    transactions = s["transactions"] or 0
    return {
        "revenue": _r(s["revenue"]),
        "units": s["units"] or 0,
        "transactions": transactions,
        "avg_revenue_per_txn": _r(s["revenue"] / transactions) if transactions else 0,
        "warranty_claims": claims,
    }


# ---------------------------------------------------------------------------
# Sales
# ---------------------------------------------------------------------------
def sales_monthly(f):
    w, p = where(f)
    rows = query(f"""SELECT month, SUM(revenue) AS revenue, SUM(units) AS units,
                            SUM(transactions) AS transactions
                     FROM {SALES} {w}
                     GROUP BY month ORDER BY month""", p)
    last = data_period()["last"]
    partial_month = None if _month_is_complete(last) else last[:7]
    for r in rows:
        r["revenue"] = _r(r["revenue"])
        r["partial"] = r["month"] == partial_month
    return rows


def sales_yearly(f):
    w, p = where(f)
    rows = query(f"""SELECT year, SUM(revenue) AS revenue, SUM(units) AS units,
                            SUM(transactions) AS transactions
                     FROM {SALES} {w}
                     GROUP BY year ORDER BY year""", p)
    last = data_period()["last"]
    for r in rows:
        r["revenue"] = _r(r["revenue"])
        r["complete"] = r["year"] < int(last[:4]) or last.endswith("-12-31")
    return rows


def sales_countries(f, limit):
    w, p = where(f)
    rows = query(f"""SELECT country,
                            SUM(revenue)                          AS revenue,
                            SUM(units)                            AS units,
                            COUNT(DISTINCT store_id)              AS stores,
                            SUM(revenue) / COUNT(DISTINCT store_id) AS revenue_per_store
                     FROM {SALES} {w}
                     GROUP BY country
                     ORDER BY revenue DESC
                     LIMIT ?""", p + [limit])
    for r in rows:
        r["revenue"] = _r(r["revenue"])
        r["revenue_per_store"] = _r(r["revenue_per_store"])
    return rows


# ---------------------------------------------------------------------------
# Products
# ---------------------------------------------------------------------------
def products_top(f, metric, limit):
    w, p = where(f)
    # 'metric' is safe to place in the SQL text: filters.choice_param only allows
    # the two fixed words 'revenue' or 'units'. User values still go through ?.
    rows = query(f"""SELECT product_id, product_name AS product, category_name AS category,
                            SUM(revenue) AS revenue, SUM(units) AS units
                     FROM {SALES} {w}
                     GROUP BY product_id
                     ORDER BY {metric} DESC
                     LIMIT ?""", p + [limit])
    for r in rows:
        r["revenue"] = _r(r["revenue"])
    return rows


def products_categories(f):
    w, p = where(f)
    rows = query(f"""SELECT category_name AS category, SUM(revenue) AS revenue, SUM(units) AS units
                     FROM {SALES} {w}
                     GROUP BY category_name
                     ORDER BY revenue DESC""", p)
    total = sum(r["revenue"] for r in rows) or 1
    for r in rows:
        r["share"] = _r(r["revenue"] / total * 100)      # % of revenue
        r["revenue"] = _r(r["revenue"])
    return rows


def products_price_units(f):
    w, p = where(f)
    rows = query(f"""SELECT product_id, product_name AS product, category_name AS category,
                            price, SUM(units) AS units, SUM(revenue) AS revenue
                     FROM {SALES} {w}
                     GROUP BY product_id
                     ORDER BY price""", p)
    for r in rows:
        r["revenue"] = _r(r["revenue"])
    return rows


# ---------------------------------------------------------------------------
# Stores
# ---------------------------------------------------------------------------
def stores_ranking(f, order, limit):
    w, p = where(f)
    direction = "DESC" if order == "top" else "ASC"      # fixed words only, see products_top
    rows = query(f"""SELECT store_id, store_name AS store, city, country,
                            SUM(revenue) AS revenue, SUM(units) AS units
                     FROM {SALES} {w}
                     GROUP BY store_id
                     ORDER BY revenue {direction}
                     LIMIT ?""", p + [limit])
    for r in rows:
        r["revenue"] = _r(r["revenue"])
    return rows


# ---------------------------------------------------------------------------
# Warranty
# ---------------------------------------------------------------------------
def warranty_summary(f):
    wc, pc = where(f, year_col=SALE_YEAR)
    c = query_one(f"""SELECT COUNT(*) AS claims, SUM(is_valid) AS valid_claims,
                             MIN(claim_date) AS first_claim, MAX(claim_date) AS last_claim
                      FROM {CLAIMS} {wc}""", pc)
    w, p = where(f)
    transactions = query_one(f"SELECT SUM(transactions) AS n FROM {SALES} {w}", p)["n"] or 0
    valid = c["valid_claims"] or 0
    return {
        "claims": c["claims"],
        "valid_claims": valid,
        "excluded": c["claims"] - valid,                  # claims dated before their sale
        "transactions": transactions,
        "claim_rate": _r(valid / transactions * 100) if transactions else 0,
        "first_claim": c["first_claim"],
        "last_claim": c["last_claim"],
    }


def warranty_status(f):
    wc, pc = where(f, year_col=SALE_YEAR)
    rows = query(f"""SELECT repair_status AS status, COUNT(*) AS claims
                     FROM {CLAIMS} {wc}
                     GROUP BY repair_status
                     ORDER BY claims DESC""", pc)
    total = sum(r["claims"] for r in rows) or 1
    for r in rows:
        r["share"] = _r(r["claims"] / total * 100)
    return rows


def warranty_monthly(f):
    wc, pc = where(f, year_col=SALE_YEAR)
    return query(f"""SELECT claim_month AS month, COUNT(*) AS claims
                     FROM {CLAIMS} {wc}
                     GROUP BY claim_month ORDER BY claim_month""", pc)


def warranty_rates(f, by, limit):
    """Valid claims per 100 transactions, by product or by category."""
    key, label = ("product_id", "product_name") if by == "product" else ("category_id", "category_name")

    wc, pc = where(f, year_col=SALE_YEAR)
    valid_sql = f"{wc} AND is_valid = 1" if wc else "WHERE is_valid = 1"
    claims = {r["k"]: r["claims"] for r in query(
        f"SELECT {key} AS k, COUNT(*) AS claims FROM {CLAIMS} {valid_sql} GROUP BY {key}", pc)}

    w, p = where(f)
    rows = query(f"""SELECT {key} AS id, {label} AS name, SUM(transactions) AS transactions
                     FROM {SALES} {w} GROUP BY {key}""", p)
    for r in rows:
        r["claims"] = claims.get(r["id"], 0)
        r["rate_per_100"] = _r(r["claims"] / r["transactions"] * 100) if r["transactions"] else 0
    rows.sort(key=lambda r: r["rate_per_100"], reverse=True)
    return rows[:limit]