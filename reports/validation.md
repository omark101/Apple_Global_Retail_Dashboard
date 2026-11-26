# Database validation

Raw CSV values are calculated with pandas, independently of the ETL scripts.

| Check | Raw CSV | Database | Result |
| --- | --- | --- | --- |
| Categories row count | 10 | 10 | PASS |
| Products row count | 89 | 89 | PASS |
| Stores row count | 75 | 75 | PASS |
| Sales row count | 1,040,200 | 1,040,200 | PASS |
| Warranty row count | 30,000 | 30,000 | PASS |
| Total units (sales) | 5,721,344 | 5,721,344 | PASS |
| Total revenue (sales) | 6,166,293,030 | 6,166,293,030 | PASS |
| Revenue: sales_monthly = sales | 6,166,293,030 | 6,166,293,030 | PASS |
| Units: sales_monthly = sales | 5,721,344 | 5,721,344 | PASS |
| Transactions: sales_monthly = sales | 1,040,200 | 1,040,200 | PASS |
| Revenue: v_sales_enriched = sales | 6,166,293,030 | 6,166,293,030 | PASS |
| Claims in v_warranty_enriched | 30,000 | 30,000 | PASS |
| Foreign key violations | 0 | 0 | PASS |
| SQLite integrity check | ok | ok | PASS |

**14 of 14 checks passed**
