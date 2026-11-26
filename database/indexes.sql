-- =====================================================================
-- indexes.sql  -  speed up the filters and joins the dashboard uses.
-- Run by etl/load_db.py AFTER the data is loaded (bulk loading is faster
-- without indexes, and each index is then built once).
-- Primary keys and UNIQUE columns already have automatic indexes.
-- =====================================================================

-- sales: filtered by year/month, joined to stores and products
CREATE INDEX idx_sales_year_month   ON sales (year, month);
CREATE INDEX idx_sales_store        ON sales (store_id);
CREATE INDEX idx_sales_product      ON sales (product_id);

-- sales_monthly: the table most dashboard charts read
CREATE INDEX idx_monthly_year       ON sales_monthly (year);
CREATE INDEX idx_monthly_store      ON sales_monthly (store_id);
CREATE INDEX idx_monthly_product    ON sales_monthly (product_id);

-- warranty: claims per month (sale_id is UNIQUE, so it is indexed already)
CREATE INDEX idx_warranty_month     ON warranty (claim_month);

-- products: joined to categories for category charts
CREATE INDEX idx_products_category  ON products (category_id);