from pathlib import Path
from flask import Flask

ROOT = Path(__file__).resolve().parents[1]


def create_app():
    app = Flask(__name__)
    app.config["DATABASE"] = ROOT / "database" / "apple_retail.db"
    app.json.sort_keys = False

    app.config["AMCHARTS_BASE"] = "https://cdn.jsdelivr.net/npm/@amcharts/amcharts5@5.23.0/dist"

    from . import db
    db.init_app(app)

    from .api import api
    from .pages import pages
    app.register_blueprint(api)
    app.register_blueprint(pages)
    return app
