"""
load_db.py - Step 3 of the ETL pipeline.

Builds database/apple_retail.db from scratch:
  1. deletes the old database file (so every run gives the same result)
  2. creates the tables from database/schema.sql
  3. inserts the clean CSVs from data/processed/ (parents before children)
  4. fills the sales_monthly summary table with one SQL statement
  5. creates the indexes (database/indexes.sql) and views (database/views.sql)

Foreign keys are switched ON, so SQLite itself refuses any row that points
to a missing store, product, category or sale.

Run from the project root:  python etl/load_db.py
Close DB Browser / disconnect PyCharm first, or Windows will lock the file.
"""
from pathlib import Path
import sqlite3
import time
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
PROCESSED = ROOT / "data" / "processed"
DB_DIR = ROOT / "database"
DB_PATH = DB_DIR / "apple_retail.db"

# Load order matters: a table must be loaded after the tables it references.
TABLES = ["categories", "products", "stores", "sales", "warranty"]

# ID columns are read as text so values like 'P-1' are never converted.
TEXT_COLUMNS = {"category_id", "product_id", "store_id", "sale_id", "claim_id"}


def run_sql_file(con, filename):
    """Execute every statement in a .sql file from the database/ folder."""
    con.executescript((DB_DIR / filename).read_text(encoding="utf-8"))


def insert_table(con, table):
    """Insert one clean CSV into its table using a parameterised INSERT."""
    df = pd.read_csv(PROCESSED / f"{table}.csv",
                     dtype={c: str for c in TEXT_COLUMNS})
    columns = list(df.columns)
    placeholders = ", ".join("?" for _ in columns)               # ?, ?, ?, ...
    sql = f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders})"

    # .tolist() turns numpy numbers into plain Python ints/floats sqlite3 understands
    rows = df.astype(object).where(df.notna(), None).values.tolist()
    con.executemany(sql, rows)
    return len(rows)


def build_sales_monthly(con):
    """Aggregate 1 row per sale into 1 row per month x store x product."""
    con.execute("""
        INSERT INTO sales_monthly (month, year, store_id, product_id, units, revenue, transactions)
        SELECT month, year, store_id, product_id,
               SUM(quantity), SUM(revenue), COUNT(*)
        FROM sales
        GROUP BY month, year, store_id, product_id
    """)
    return con.execute("SELECT COUNT(*) FROM sales_monthly").fetchone()[0]


def main():
    start = time.time()

    # 1. Fresh start
    try:
        DB_PATH.unlink(missing_ok=True)
    except PermissionError:
        raise SystemExit("The database file is open in another program "
                         "(DB Browser or PyCharm). Close it and run again.")

    con = sqlite3.connect(DB_PATH)
    try:
        con.execute("PRAGMA foreign_keys = ON")          # enforce REFERENCES rules

        # 2. Tables
        run_sql_file(con, "schema.sql")
        print("Tables created from schema.sql")

        # 3. Data - one transaction, so a failure leaves no half-loaded database
        with con:
            for table in TABLES:
                n = insert_table(con, table)
                print(f"  {table:<14} {n:>10,} rows inserted")

            # 4. Summary table
            n = build_sales_monthly(con)
            print(f"  {'sales_monthly':<14} {n:>10,} rows aggregated")

        # 5. Indexes, views, statistics for the query planner
        run_sql_file(con, "indexes.sql")
        run_sql_file(con, "views.sql")
        con.execute("ANALYZE")
        print("Indexes and views created")

        # Safety net: should always be empty because foreign keys were ON
        problems = con.execute("PRAGMA foreign_key_check").fetchall()
        print(f"Foreign key violations: {len(problems)}")
    finally:
        con.close()

    size_mb = DB_PATH.stat().st_size / 1_000_000
    print(f"Done: {DB_PATH.relative_to(ROOT)} ({size_mb:.0f} MB) in {time.time() - start:.0f} s")


if __name__ == "__main__":
    main()