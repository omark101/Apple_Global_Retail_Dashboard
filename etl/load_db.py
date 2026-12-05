from pathlib import Path
import sqlite3
import time
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
PROCESSED = ROOT / "data" / "processed"
DB_DIR = ROOT / "database"
DB_PATH = DB_DIR / "apple_retail.db"

TABLES = ["categories", "products", "stores", "sales", "warranty"]

TEXT_COLUMNS = {"category_id", "product_id", "store_id", "sale_id", "claim_id"}


def run_sql_file(con, filename):
    con.executescript((DB_DIR / filename).read_text(encoding="utf-8"))


def insert_table(con, table):
    df = pd.read_csv(PROCESSED / f"{table}.csv",
                     dtype={c: str for c in TEXT_COLUMNS})
    columns = list(df.columns)
    placeholders = ", ".join("?" for _ in columns)
    sql = f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders})"

    rows = df.astype(object).where(df.notna(), None).values.tolist()
    con.executemany(sql, rows)
    return len(rows)


def build_sales_monthly(con):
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

    try:
        DB_PATH.unlink(missing_ok=True)
    except PermissionError:
        raise SystemExit("The database file is open in another program "
                         "(DB Browser or PyCharm). Close it and run again.")

    con = sqlite3.connect(DB_PATH)
    try:
        con.execute("PRAGMA foreign_keys = ON")

        run_sql_file(con, "schema.sql")
        print("Tables created from schema.sql")

        with con:
            for table in TABLES:
                n = insert_table(con, table)
                print(f"  {table:<14} {n:>10,} rows inserted")

            n = build_sales_monthly(con)
            print(f"  {'sales_monthly':<14} {n:>10,} rows aggregated")

        run_sql_file(con, "indexes.sql")
        run_sql_file(con, "views.sql")
        con.execute("ANALYZE")
        print("Indexes and views created")

        problems = con.execute("PRAGMA foreign_key_check").fetchall()
        print(f"Foreign key violations: {len(problems)}")
    finally:
        con.close()

    size_mb = DB_PATH.stat().st_size / 1_000_000
    print(f"Done: {DB_PATH.relative_to(ROOT)} ({size_mb:.0f} MB) in {time.time() - start:.0f} s")


if __name__ == "__main__":
    main()
