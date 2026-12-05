import sqlite3
from flask import current_app, g


def get_db():
    if "db" not in g:
        path = current_app.config["DATABASE"]
        if not path.exists():
            raise RuntimeError("Database not found - run: python etl/build_all.py")
        g.db = sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


def close_db(exc=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def query(sql, params=()):
    return [dict(row) for row in get_db().execute(sql, params).fetchall()]


def query_one(sql, params=()):
    row = get_db().execute(sql, params).fetchone()
    return dict(row) if row else {}


def init_app(app):
    app.teardown_appcontext(close_db)
