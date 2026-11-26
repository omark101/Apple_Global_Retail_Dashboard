from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "processed"
REPORT = ROOT / "reports" / "data_quality.md"

VALID_STATUSES = {"Pending", "In Progress", "Completed", "Rejected"}

rejected = []
issues = []



def standardise(df):
    df = df.copy()
    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
    for col in df.select_dtypes(include=["object", "string"]).columns:
        df[col] = df[col].str.strip()
    return df


def reject(df, mask, table, key, reason):
    bad = df[mask]
    if len(bad):
        rejected.append(pd.DataFrame({"table": table, "record_id": bad[key], "reason": reason}))
        issues.append([table, reason, len(bad), "Row removed, listed in rejected_rows.csv"])
    return df[~mask].copy()


def clean_dates(df, col, table, key):
    parsed = pd.to_datetime(df[col], errors="coerce")
    df = reject(df, parsed.isna(), table, key, f"Invalid or missing {col}")
    df[col] = parsed[parsed.notna()].dt.strftime("%Y-%m-%d")
    return df


def drop_duplicate_keys(df, key, table):
    return reject(df, df[key].duplicated(keep="first"), table, key, f"Duplicate {key}")



def clean_categories():
    df = standardise(pd.read_csv(RAW / "category.csv"))
    df = drop_duplicate_keys(df, "category_id", "categories")
    return df[["category_id", "category_name"]]


def clean_products(categories):
    df = standardise(pd.read_csv(RAW / "products.csv"))
    df = drop_duplicate_keys(df, "product_id", "products")
    df = reject(df, ~df["category_id"].isin(categories["category_id"]),
                "products", "product_id", "Unknown category_id")
    df["price"] = pd.to_numeric(df["price"], errors="coerce")
    df = reject(df, ~(df["price"] > 0), "products", "product_id", "Missing or non-positive price")
    df = clean_dates(df, "launch_date", "products", "product_id")

    dup_names = df[df["product_name"].duplicated(keep=False)]["product_name"].unique()
    if len(dup_names):
        issues.append(["products", f"Same name on several product IDs: {', '.join(dup_names)}",
                       int(df["product_name"].isin(dup_names).sum()),
                       "Kept; always group by product_id, label with the ID"])
    return df[["product_id", "product_name", "category_id", "launch_date", "price"]]


def clean_stores():
    df = standardise(pd.read_csv(RAW / "stores.csv"))
    df = drop_duplicate_keys(df, "store_id", "stores")
    dup = df["store_name"].duplicated(keep=False).sum()
    if dup:
        issues.append(["stores", "Store names shared by several store IDs", int(dup),
                       "Kept; always group by store_id, show city with the name"])
    return df[["store_id", "store_name", "city", "country"]]


def clean_sales(products, stores):
    df = standardise(pd.read_csv(RAW / "sales.csv"))
    df = drop_duplicate_keys(df, "sale_id", "sales")
    df = clean_dates(df, "sale_date", "sales", "sale_id")
    df["quantity"] = pd.to_numeric(df["quantity"], errors="coerce")
    df = reject(df, ~(df["quantity"] > 0), "sales", "sale_id", "Missing or non-positive quantity")
    df = reject(df, ~df["store_id"].isin(stores["store_id"]), "sales", "sale_id", "Unknown store_id")
    df = reject(df, ~df["product_id"].isin(products["product_id"]), "sales", "sale_id", "Unknown product_id")

    # Derived columns: revenue is calculated ONCE here, so every chart uses the same figure.
    price = products.set_index("product_id")["price"]
    df["quantity"] = df["quantity"].astype(int)
    df["unit_price"] = df["product_id"].map(price)
    df["revenue"] = df["quantity"] * df["unit_price"]
    df["year"] = df["sale_date"].str[:4].astype(int)
    df["month"] = df["sale_date"].str[:7]

    # Documented, not removed: the launch dates contradict the sales dates.
    launch = df["product_id"].map(products.set_index("product_id")["launch_date"])
    before_launch = int((df["sale_date"] < launch).sum())
    issues.append(["sales", "Sales dated before the product's launch_date", before_launch,
                   "Kept; launch_date treated as unreliable and not used in analysis"])

    last_day = df["sale_date"].max()
    issues.append(["sales", f"Data ends on {last_day}, so the last month is incomplete",
                   int((df["month"] == last_day[:7]).sum()),
                   "Kept; month marked 'partial' on charts, last year shown as year-to-date"])

    return df[["sale_id", "sale_date", "year", "month", "store_id", "product_id",
               "quantity", "unit_price", "revenue"]]


def clean_warranty(sales):
    df = standardise(pd.read_csv(RAW / "warranty.csv"))
    df = drop_duplicate_keys(df, "claim_id", "warranty")
    df = clean_dates(df, "claim_date", "warranty", "claim_id")
    df = reject(df, ~df["sale_id"].isin(sales["sale_id"]), "warranty", "claim_id", "Unknown sale_id")
    df = reject(df, ~df["repair_status"].isin(VALID_STATUSES), "warranty", "claim_id", "Unknown repair_status")
    df = reject(df, df["sale_id"].duplicated(keep="first"), "warranty", "claim_id",
                "Second claim for the same sale_id")

    # Flag (do not drop) claims dated before their own sale: impossible, so excluded from rates.
    sale_date = df["sale_id"].map(sales.set_index("sale_id")["sale_date"])
    df["is_valid"] = (df["claim_date"] >= sale_date).astype(int)
    issues.append(["warranty", "Claims dated before their sale", int((df["is_valid"] == 0).sum()),
                   "Kept with is_valid = 0; excluded from claim rates"])
    df["claim_month"] = df["claim_date"].str[:7]

    issues.append(["warranty", f"Claims only cover {df['claim_date'].min()} to {df['claim_date'].max()}",
                   len(df), "Claim rates use sales from the same period only"])
    return df[["claim_id", "claim_date", "claim_month", "sale_id", "repair_status", "is_valid"]]


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def write_report(tables):
    lines = ["# Data quality report", "",
             "Generated by `etl/clean_transform.py`.", "",
             "## Rows written per table", "",
             "| Table | Clean rows |", "| --- | --- |"]
    lines += [f"| {name} | {len(df):,} |" for name, df in tables.items()]
    lines += ["", f"Rejected rows: **{sum(len(r) for r in rejected):,}** (see `data/processed/rejected_rows.csv`)",
              "", "## Issues found and decisions", "",
              "| Table | Issue | Rows affected | Decision |", "| --- | --- | --- | --- |"]
    lines += [f"| {t} | {i} | {n:,} | {d} |" for t, i, n, d in issues]
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    rejected.clear()
    issues.clear()
    OUT.mkdir(parents=True, exist_ok=True)

    # Parents first, so children can be checked against them.
    categories = clean_categories()
    products = clean_products(categories)
    stores = clean_stores()
    sales = clean_sales(products, stores)
    warranty = clean_warranty(sales)

    tables = {"categories": categories, "products": products, "stores": stores,
              "sales": sales, "warranty": warranty}
    for name, df in tables.items():
        df.to_csv(OUT / f"{name}.csv", index=False)
        print(f"{name:<11} {len(df):>10,} rows -> data/processed/{name}.csv")

    rej = pd.concat(rejected) if rejected else pd.DataFrame(columns=["table", "record_id", "reason"])
    rej.to_csv(OUT / "rejected_rows.csv", index=False)
    print(f"{'rejected':<11} {len(rej):>10,} rows -> data/processed/rejected_rows.csv")

    write_report(tables)
    print(f"Report written to {REPORT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()