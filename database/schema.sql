CREATE TABLE categories (
    category_id    TEXT PRIMARY KEY,
    category_name  TEXT NOT NULL UNIQUE
);

CREATE TABLE products (
    product_id     TEXT PRIMARY KEY,
    product_name   TEXT NOT NULL,
    category_id    TEXT NOT NULL REFERENCES categories(category_id),
    launch_date    TEXT,
    price          REAL NOT NULL CHECK (price > 0)
);

CREATE TABLE stores (
    store_id       TEXT PRIMARY KEY,
    store_name     TEXT NOT NULL,
    city           TEXT NOT NULL,
    country        TEXT NOT NULL
);

CREATE TABLE sales (
    sale_id        TEXT PRIMARY KEY,
    sale_date      TEXT NOT NULL,
    year           INTEGER NOT NULL,
    month          TEXT NOT NULL,
    store_id       TEXT NOT NULL REFERENCES stores(store_id),
    product_id     TEXT NOT NULL REFERENCES products(product_id),
    quantity       INTEGER NOT NULL CHECK (quantity > 0),
    unit_price     REAL NOT NULL CHECK (unit_price > 0),
    revenue        REAL NOT NULL CHECK (revenue > 0)
);

CREATE TABLE warranty (
    claim_id       TEXT PRIMARY KEY,
    claim_date     TEXT NOT NULL,
    claim_month    TEXT NOT NULL,
    sale_id        TEXT NOT NULL UNIQUE REFERENCES sales(sale_id),
    repair_status  TEXT NOT NULL
                   CHECK (repair_status IN ('Pending', 'In Progress', 'Completed', 'Rejected')),
    is_valid       INTEGER NOT NULL CHECK (is_valid IN (0, 1))
);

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