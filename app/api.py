"""
api.py - the JSON API. Every chart in the dashboard gets its data from here.

All endpoints accept the shared filters ?year=&country=&store=&category=
Invalid input returns HTTP 400 with {"error": "..."}.
"""
from flask import Blueprint, jsonify, request

from . import queries as q
from .db import query_one
from .filters import FilterError, choice_param, get_options, int_param, parse_filters

api = Blueprint("api", __name__, url_prefix="/api")


@api.errorhandler(FilterError)
def bad_request(err):
    return jsonify(error=str(err)), 400


@api.errorhandler(RuntimeError)
def server_error(err):
    return jsonify(error=str(err)), 500


# --- General -----------------------------------------------------------------
@api.get("/health")
def health():
    rows = query_one("SELECT COUNT(*) AS n FROM sales")["n"]
    return jsonify(status="ok", sales_rows=rows)


@api.get("/filters")
def filters():
    return jsonify(get_options())


@api.get("/kpis")
def kpis():
    return jsonify(q.kpis(parse_filters(request.args)))


# --- Sales -------------------------------------------------------------------
@api.get("/sales/monthly")
def sales_monthly():
    return jsonify(q.sales_monthly(parse_filters(request.args)))


@api.get("/sales/yearly")
def sales_yearly():
    return jsonify(q.sales_yearly(parse_filters(request.args)))


@api.get("/sales/countries")
def sales_countries():
    f = parse_filters(request.args)
    limit = int_param(request.args, "limit", 25, 1, 100)
    return jsonify(q.sales_countries(f, limit))


# --- Products ----------------------------------------------------------------
@api.get("/products/top")
def products_top():
    f = parse_filters(request.args)
    metric = choice_param(request.args, "metric", "revenue", ["revenue", "units"])
    limit = int_param(request.args, "limit", 10, 1, 100)
    return jsonify(q.products_top(f, metric, limit))


@api.get("/products/categories")
def products_categories():
    return jsonify(q.products_categories(parse_filters(request.args)))


@api.get("/products/price-units")
def products_price_units():
    return jsonify(q.products_price_units(parse_filters(request.args)))


# --- Stores ------------------------------------------------------------------
@api.get("/stores/ranking")
def stores_ranking():
    f = parse_filters(request.args)
    order = choice_param(request.args, "order", "top", ["top", "bottom"])
    limit = int_param(request.args, "limit", 10, 1, 100)
    return jsonify(q.stores_ranking(f, order, limit))


# --- Warranty ----------------------------------------------------------------
@api.get("/warranty/summary")
def warranty_summary():
    return jsonify(q.warranty_summary(parse_filters(request.args)))


@api.get("/warranty/status")
def warranty_status():
    return jsonify(q.warranty_status(parse_filters(request.args)))


@api.get("/warranty/monthly")
def warranty_monthly():
    return jsonify(q.warranty_monthly(parse_filters(request.args)))


@api.get("/warranty/rates")
def warranty_rates():
    f = parse_filters(request.args)
    by = choice_param(request.args, "by", "product", ["product", "category"])
    limit = int_param(request.args, "limit", 10, 1, 100)
    return jsonify(q.warranty_rates(f, by, limit))