"""
app package - the Flask web application.

create_app() is an "application factory": it builds and configures the Flask
app. run.py (local) and wsgi.py (PythonAnywhere) both call it.
"""
from pathlib import Path
from flask import Flask

ROOT = Path(__file__).resolve().parents[1]


def create_app():
    app = Flask(__name__)
    app.config["DATABASE"] = ROOT / "database" / "apple_retail.db"
    app.json.sort_keys = False          # keep JSON keys in the order we write them

    # amCharts 5 scripts, pinned to one version so the charts never change unexpectedly
    app.config["AMCHARTS_BASE"] = "https://cdn.jsdelivr.net/npm/@amcharts/amcharts5@5.23.0/dist"

    from . import db
    db.init_app(app)                    # open/close the database per request

    from .api import api
    from .pages import pages
    app.register_blueprint(api)         # /api/...  -> JSON
    app.register_blueprint(pages)       # /         -> dashboard page
    return app
