CREATE VIEW v_sales_enriched AS
SELECT  m.month,
        m.year,
        m.store_id,
        s.store_name,
        s.city,
        s.country,
        m.product_id,
        p.product_name,
        p.price,
        p.category_id,
        c.category_name,
        m.units,
        m.revenue,
        m.transactions
FROM sales_monthly m
JOIN stores     s ON s.store_id    = m.store_id
JOIN products   p ON p.product_id  = m.product_id
JOIN categories c ON c.category_id = p.category_id;

CREATE VIEW v_country_performance AS
SELECT  s.country,
        COUNT(DISTINCT s.store_id)                       AS stores,
        SUM(m.revenue)                                   AS revenue,
        SUM(m.units)                                     AS units,
        SUM(m.transactions)                              AS transactions,
        SUM(m.revenue) / COUNT(DISTINCT s.store_id)      AS revenue_per_store
FROM sales_monthly m
JOIN stores s ON s.store_id = m.store_id
GROUP BY s.country;

CREATE VIEW v_store_performance AS
SELECT  s.store_id,
        s.store_name,
        s.city,
        s.country,
        SUM(m.revenue)       AS revenue,
        SUM(m.units)         AS units,
        SUM(m.transactions)  AS transactions
FROM sales_monthly m
JOIN stores s ON s.store_id = m.store_id
GROUP BY s.store_id;

CREATE VIEW v_warranty_enriched AS
SELECT  w.claim_id,
        w.claim_date,
        w.claim_month,
        w.repair_status,
        w.is_valid,
        w.sale_id,
        sa.sale_date,
        sa.product_id,
        p.product_name,
        p.category_id,
        c.category_name,
        sa.store_id,
        st.store_name,
        st.country
FROM warranty w
JOIN sales      sa ON sa.sale_id     = w.sale_id
JOIN products   p  ON p.product_id   = sa.product_id
JOIN categories c  ON c.category_id  = p.category_id
JOIN stores     st ON st.store_id    = sa.store_id;