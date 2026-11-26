-- =====================================================================
-- schema.sql  -  Apple Global Retail Dashboard (DSAI 203)
-- Creates every table with primary keys, foreign keys and CHECK rules.
-- Run by etl/load_db.py on a fresh, empty database file.
-- Parent tables are created before the tables that reference them.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Dimension: product categories (10 rows)
-- ---------------------------------------------------------------------
CREATE TABLE categories (
    category_id    TEXT PRIMARY KEY,               -- e.g. 'CAT-1'
    category_name  TEXT NOT NULL UNIQUE            -- e.g. 'Laptop'
);

-- ---------------------------------------------------------------------
-- Dimension: products (89 rows)
-- price = list price, used to calculate revenue (sales.csv has no price)
-- ---------------------------------------------------------------------
CREATE TABLE products (
    product_id     TEXT PRIMARY KEY,               -- e.g. 'P-1'
    product_name   TEXT NOT NULL,                  -- not unique: 'HomePod mini' appears twice
    category_id    TEXT NOT NULL REFERENCES categories(category_id),
    launch_date    TEXT,                           -- ISO date; unreliable, not used in analysis
    price          REAL NOT NULL CHECK (price > 0)
);

-- ---------------------------------------------------------------------
-- Dimension: stores (75 rows, 19 countries)
-- store_name is not unique (69 distinct names), so always group by store_id
-- ---------------------------------------------------------------------
CREATE TABLE stores (
    store_id       TEXT PRIMARY KEY,               -- e.g. 'ST-1'
    store_name     TEXT NOT NULL,
    city           TEXT NOT NULL,
    country        TEXT NOT NULL
);

-- ---------------------------------------------------------------------
-- Fact: sales (1 row = 1 transaction, 1,040,200 rows)
-- year, month, unit_price and revenue are added by the ETL so every
-- chart uses exactly the same revenue figure.
-- ---------------------------------------------------------------------
CREATE TABLE sales (
    sale_id        TEXT PRIMARY KEY,
    sale_date      TEXT NOT NULL,                  -- 'YYYY-MM-DD'
    year           INTEGER NOT NULL,               -- 2020..2024
    month          TEXT NOT NULL,                  -- 'YYYY-MM'
    store_id       TEXT NOT NULL REFERENCES stores(store_id),
    product_id     TEXT NOT NULL REFERENCES products(product_id),
    quantity       INTEGER NOT NULL CHECK (quantity > 0),
    unit_price     REAL NOT NULL CHECK (unit_price > 0),
    revenue        REAL NOT NULL CHECK (revenue > 0)   -- quantity * unit_price
);

-- ---------------------------------------------------------------------
-- Fact: warranty claims (30,000 rows, 2024 only, max 1 claim per sale)
-- is_valid = 0 when the claim is dated before its own sale (impossible);
-- such claims are kept for transparency but excluded from claim rates.
-- ---------------------------------------------------------------------
CREATE TABLE warranty (
    claim_id       TEXT PRIMARY KEY,
    claim_date     TEXT NOT NULL,                  -- 'YYYY-MM-DD'
    claim_month    TEXT NOT NULL,                  -- 'YYYY-MM'
    sale_id        TEXT NOT NULL UNIQUE REFERENCES sales(sale_id),
    repair_status  TEXT NOT NULL
                   CHECK (repair_status IN ('Pending', 'In Progress', 'Completed', 'Rejected')),
    is_valid       INTEGER NOT NULL CHECK (is_valid IN (0, 1))
);

-- ---------------------------------------------------------------------
-- Summary: sales pre-aggregated by month x store x product.
-- Filled from the sales table by load_db.py. The dashboard's sales charts
-- read this table because it is much smaller than sales, so filters are fast.
-- ---------------------------------------------------------------------
CREATE TABLE sales_monthly (
    month          TEXT NOT NULL,
    year           INTEGER NOT NULL,
    store_id       TEXT NOT NULL REFERENCES stores(store_id),
    product_id     TEXT NOT NULL REFERENCES products(product_id),
    units          INTEGER NOT NULL,
    revenue        REAL NOT NULL,
    transactions   INTEGER NOT NULL,
    PRIMARY KEY (month, store_id, product_id)
);