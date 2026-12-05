CREATE INDEX idx_sales_year_month   ON sales (year, month);
CREATE INDEX idx_sales_store        ON sales (store_id);
CREATE INDEX idx_sales_product      ON sales (product_id);

CREATE INDEX idx_monthly_year       ON sales_monthly (year);
CREATE INDEX idx_monthly_store      ON sales_monthly (store_id);
CREATE INDEX idx_monthly_product    ON sales_monthly (product_id);

CREATE INDEX idx_warranty_month     ON warranty (claim_month);

CREATE INDEX idx_products_category  ON products (category_id);