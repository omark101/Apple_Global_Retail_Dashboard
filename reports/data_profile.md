# Data profile - raw CSV files

## sales.csv
- Rows: **1,040,200**  |  Columns: **5**
- Fully duplicated rows: **0**
- Duplicated primary key `sale_id`: **0**

| Column | Type | Missing | Range / distinct |
| --- | --- | --- | --- |
| sale_id | str | 0 | 1,040,200 distinct |
| sale_date | str | 0 | 2020-01-01 to 2024-11-12 (0 unparseable) |
| store_id | str | 0 | 75 distinct |
| product_id | str | 0 | 89 distinct |
| quantity | int64 | 0 | 1 to 10 |

## products.csv
- Rows: **89**  |  Columns: **5**
- Fully duplicated rows: **0**
- Duplicated primary key `Product_ID`: **0**

| Column | Type | Missing | Range / distinct |
| --- | --- | --- | --- |
| Product_ID | str | 0 | 89 distinct |
| Product_Name | str | 0 | 88 distinct |
| Category_ID | str | 0 | 10 distinct |
| Launch_Date | str | 0 | 2020-01-01 to 2024-11-04 (0 unparseable) |
| Price | int64 | 0 | 231 to 1965 |

## stores.csv
- Rows: **75**  |  Columns: **4**
- Fully duplicated rows: **0**
- Duplicated primary key `Store_ID`: **0**

| Column | Type | Missing | Range / distinct |
| --- | --- | --- | --- |
| Store_ID | str | 0 | 75 distinct |
| Store_Name | str | 0 | 69 distinct |
| City | str | 0 | 47 distinct |
| Country | str | 0 | 19 distinct |

## category.csv
- Rows: **10**  |  Columns: **2**
- Fully duplicated rows: **0**
- Duplicated primary key `category_id`: **0**

| Column | Type | Missing | Range / distinct |
| --- | --- | --- | --- |
| category_id | str | 0 | 10 distinct |
| category_name | str | 0 | 10 distinct |

## warranty.csv
- Rows: **30,000**  |  Columns: **4**
- Fully duplicated rows: **0**
- Duplicated primary key `claim_id`: **0**

| Column | Type | Missing | Range / distinct |
| --- | --- | --- | --- |
| claim_id | str | 0 | 30,000 distinct |
| claim_date | str | 0 | 2024-01-01 to 2024-11-12 (0 unparseable) |
| sale_id | str | 0 | 30,000 distinct |
| repair_status | str | 0 | 4 distinct |

## Relationship checks
| Foreign key | Unmatched rows |
| --- | --- |
| sales.store_id -> stores.Store_ID | 0 |
| sales.product_id -> products.Product_ID | 0 |
| products.Category_ID -> category | 0 |
| warranty.sale_id -> sales.sale_id | 0 |

## Business-rule checks
| Check | Result |
| --- | --- |
| Sales dated before the product's launch date | 493,143 |
| Warranty claims dated before their sale | 2,687 |
| Product names used by more than one Product_ID | HomePod mini |
| Warranty repair_status values | Completed, In Progress, Pending, Rejected |
| Countries in stores.csv | 19 |
