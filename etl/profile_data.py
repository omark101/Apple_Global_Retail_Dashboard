from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]          # project root folder
RAW = ROOT / "data" / "raw"
REPORT = ROOT / "reports" / "data_profile.md"

FILES = {
    "sales.csv":    ("sale_id",     ["sale_date"]),
    "products.csv": ("Product_ID",  ["Launch_Date"]),
    "stores.csv":   ("Store_ID",    []),
    "category.csv": ("category_id", []),
    "warranty.csv": ("claim_id",    ["claim_date"]),
}


def md_table(headers, rows):
    lines = ["| " + " | ".join(headers) + " |",
             "| " + " | ".join("---" for _ in headers) + " |"]
    lines += ["| " + " | ".join(str(v) for v in row) + " |" for row in rows]
    return "\n".join(lines)


def profile_file(name, df, key, date_cols):
    out = [f"## {name}",
           f"- Rows: **{len(df):,}**  |  Columns: **{df.shape[1]}**",
           f"- Fully duplicated rows: **{df.duplicated().sum():,}**",
           f"- Duplicated primary key `{key}`: **{df[key].duplicated().sum():,}**", ""]

    rows = []
    for col in df.columns:
        s = df[col]
        if col in date_cols:
            d = pd.to_datetime(s, errors="coerce")
            rng = f"{d.min().date()} to {d.max().date()} ({d.isna().sum() - s.isna().sum()} unparseable)"
        elif pd.api.types.is_numeric_dtype(s):
            rng = f"{s.min()} to {s.max()}"
        else:
            rng = f"{s.nunique():,} distinct"
        rows.append([col, s.dtype, s.isna().sum(), rng])
    out.append(md_table(["Column", "Type", "Missing", "Range / distinct"], rows))
    return "\n".join(out)


def relationship_checks(t):
    checks = [
        ("sales.store_id -> stores.Store_ID",       t["sales.csv"]["store_id"],       t["stores.csv"]["Store_ID"]),
        ("sales.product_id -> products.Product_ID", t["sales.csv"]["product_id"],     t["products.csv"]["Product_ID"]),
        ("products.Category_ID -> category",        t["products.csv"]["Category_ID"], t["category.csv"]["category_id"]),
        ("warranty.sale_id -> sales.sale_id",       t["warranty.csv"]["sale_id"],     t["sales.csv"]["sale_id"]),
    ]
    rows = [[label, (~child.isin(parent)).sum()] for label, child, parent in checks]
    return "## Relationship checks\n" + md_table(["Foreign key", "Unmatched rows"], rows)


def business_rule_checks(t):
    sales, products, warranty = t["sales.csv"], t["products.csv"], t["warranty.csv"]

    sp = sales.merge(products, left_on="product_id", right_on="Product_ID")
    before_launch = (pd.to_datetime(sp["sale_date"]) < pd.to_datetime(sp["Launch_Date"])).sum()

    ws = warranty.merge(sales[["sale_id", "sale_date"]], on="sale_id")
    claim_before_sale = (pd.to_datetime(ws["claim_date"]) < pd.to_datetime(ws["sale_date"])).sum()

    dup_names = products[products["Product_Name"].duplicated(keep=False)]["Product_Name"].unique()

    rows = [
        ["Sales dated before the product's launch date", f"{before_launch:,}"],
        ["Warranty claims dated before their sale", f"{claim_before_sale:,}"],
        ["Product names used by more than one Product_ID", ", ".join(dup_names) or "none"],
        ["Warranty repair_status values", ", ".join(sorted(warranty["repair_status"].unique()))],
        ["Countries in stores.csv", t["stores.csv"]["Country"].nunique()],
    ]
    return "## Business-rule checks\n" + md_table(["Check", "Result"], rows)


def main():
    tables = {name: pd.read_csv(RAW / name) for name in FILES}
    sections = ["# Data profile - raw CSV files", ""]
    for name, (key, dates) in FILES.items():
        sections += [profile_file(name, tables[name], key, dates), ""]
    sections += [relationship_checks(tables), "", business_rule_checks(tables), ""]

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(sections), encoding="utf-8")
    print(f"Profile written to {REPORT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()