"""
db.py - one SQLite connection per web request.

The dashboard only READS data, so the database is opened in read-only mode:
even a bug in an endpoint cannot change or delete data.
"""
import sqlite3
from flask import current_app, g


def get_db():
    """Return this request's connection, opening it on first use."""
    if "db" not in g:
        path = current_app.config["DATABASE"]
        if not path.exists():
            raise RuntimeError("Database not found - run: python etl/build_all.py")
        g.db = sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)
        g.db.row_factory = sqlite3.Row            # rows behave like dicts: row["revenue"]
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


def close_db(exc=None):
    """Called automatically by Flask when the request ends."""
    db = g.pop("db", None)
    if db is not None:
        db.close()


def query(sql, params=()):
    """Run a SELECT and return a list of plain dicts (ready for JSON)."""
    return [dict(row) for row in get_db().execute(sql, params).fetchall()]


def query_one(sql, params=()):
    """Run a SELECT that returns one row; return it as a dict."""
    row = get_db().execute(sql, params).fetchone()
    return dict(row) if row else {}


def init_app(app):
    app.teardown_appcontext(close_db)