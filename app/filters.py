from .db import query

_options = {}


class FilterError(ValueError):
    pass


def get_options():
    if not _options:
        _options["years"] = [r["year"] for r in query(
            "SELECT DISTINCT year FROM sales_monthly ORDER BY year")]
        _options["countries"] = [r["country"] for r in query(
            "SELECT DISTINCT country FROM stores ORDER BY country")]
        _options["stores"] = query(
            "SELECT store_id AS id, store_name AS name, city, country "
            "FROM stores ORDER BY country, store_name")
        _options["categories"] = [r["category_name"] for r in query(
            "SELECT category_name FROM categories ORDER BY category_name")]
    return _options


def parse_filters(args):
    opts = get_options()
    f = {}

    year = args.get("year", "").strip()
    if year:
        if not year.isdigit() or int(year) not in opts["years"]:
            raise FilterError(f"unknown year: {year}")
        f["year"] = int(year)

    country = args.get("country", "").strip()
    if country:
        if country not in opts["countries"]:
            raise FilterError(f"unknown country: {country}")
        f["country"] = country

    store = args.get("store", "").strip()
    if store:
        if store not in {s["id"] for s in opts["stores"]}:
            raise FilterError(f"unknown store: {store}")
        f["store"] = store

    category = args.get("category", "").strip()
    if category:
        if category not in opts["categories"]:
            raise FilterError(f"unknown category: {category}")
        f["category"] = category

    return f


def where(f, year_col="year"):
    parts, params = [], []
    if "year" in f:
        parts.append(f"{year_col} = ?")
        params.append(f["year"])
    if "country" in f:
        parts.append("country = ?")
        params.append(f["country"])
    if "store" in f:
        parts.append("store_id = ?")
        params.append(f["store"])
    if "category" in f:
        parts.append("category_name = ?")
        params.append(f["category"])
    return ("WHERE " + " AND ".join(parts)) if parts else "", params


def int_param(args, name, default, low, high):
    raw = args.get(name, str(default))
    if not raw.isdigit() or not low <= int(raw) <= high:
        raise FilterError(f"{name} must be a whole number from {low} to {high}")
    return int(raw)


def choice_param(args, name, default, allowed):
    value = args.get(name, default)
    if value not in allowed:
        raise FilterError(f"{name} must be one of: {', '.join(allowed)}")
    return value
