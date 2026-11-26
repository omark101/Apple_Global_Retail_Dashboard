"""
validate_db.py - Step 4 of the ETL pipeline.

Proves the database is correct by comparing it with the RAW CSV files,
calculated independently with pandas. Writes reports/validation.md and
prints PASS / FAIL for every check. Exits with code 1 if anything fails.

Run from the project root:  python etl/validate_db.py
"""
from pathlib import Path
import sqlite3
import sys
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
DB_PATH = ROOT / "database" / "apple_retail.db"
REPORT = ROOT / "reports" / "validation.md"


def main():
    if not DB_PATH.exists():
        raise SystemExit("Database not found - run etl/load_db.py first.")

    # --- Expected values, straight from the raw CSVs (independent of the ETL) ---
    sales = pd.read_csv(RAW / "sales.csv")
    products = pd.read_csv(RAW / "products.csv")
    warranty = pd.read_csv(RAW / "warranty.csv")
    expected_revenue = (sales.merge(products, left_on="product_id", right_on="Product_ID")
                        .eval("quantity * Price").sum())

    con = sqlite3.connect(DB_PATH)
    one = lambda sql: con.execute(sql).fetchone()[0]      # run a query, return one value

    # (check name, value in raw CSV, value in database)
    checks = [
        ("Categories row count",  len(pd.read_csv(RAW / "category.csv")), one("SELECT COUNT(*) FROM categories")),
        ("Products row count",    len(products),                           one("SELECT COUNT(*) FROM products")),
        ("Stores row count",      len(pd.read_csv(RAW / "stores.csv")),    one("SELECT COUNT(*) FROM stores")),
        ("Sales row count",       len(sales),                              one("SELECT COUNT(*) FROM sales")),
        ("Warranty row count",    len(warranty),                           one("SELECT COUNT(*) FROM warranty")),
        ("Total units (sales)",   int(sales["quantity"].sum()),            one("SELECT SUM(quantity) FROM sales")),
        ("Total revenue (sales)", int(expected_revenue),                   int(one("SELECT SUM(revenue) FROM sales"))),
        ("Revenue: sales_monthly = sales",       int(expected_revenue),  int(one("SELECT SUM(revenue) FROM sales_monthly"))),
        ("Units: sales_monthly = sales",         int(sales["quantity"].sum()), one("SELECT SUM(units) FROM sales_monthly")),
        ("Transactions: sales_monthly = sales",  sales["sale_id"].nunique(),  one("SELECT SUM(transactions) FROM sales_monthly")),
        ("Revenue: v_sales_enriched = sales",    int(expected_revenue),  int(one("SELECT SUM(revenue) FROM v_sales_enriched"))),
        ("Claims in v_warranty_enriched",        len(warranty),          one("SELECT COUNT(*) FROM v_warranty_enriched")),
        ("Foreign key violations",               0,                      len(con.execute("PRAGMA foreign_key_check").fetchall())),
        ("SQLite integrity check",               "ok",                   one("PRAGMA integrity_check")),
    ]
    con.close()

    # --- Print and save results ---
    lines = ["# Database validation", "",
             "Raw CSV values are calculated with pandas, independently of the ETL scripts.", "",
             "| Check | Raw CSV | Database | Result |", "| --- | --- | --- | --- |"]
    failed = 0
    for name, expected, actual in checks:
        ok = expected == actual
        failed += not ok
        result = "PASS" if ok else "FAIL"
        fmt = lambda v: f"{v:,}" if isinstance(v, int) else str(v)
        print(f"{result}  {name:<38} csv={fmt(expected):>15}  db={fmt(actual):>15}")
        lines.append(f"| {name} | {fmt(expected)} | {fmt(actual)} | {result} |")

    summary = f"{len(checks) - failed} of {len(checks)} checks passed"
    lines += ["", f"**{summary}**"]
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"\n{summary} - report written to {REPORT.relative_to(ROOT)}")

    if failed:
        sys.exit(1)        # non-zero exit code tells build_all.py something is wrong


if __name__ == "__main__":
    main()