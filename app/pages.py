"""pages.py - serves the dashboard page itself (the charts load their data from /api)."""
from flask import Blueprint, current_app, render_template

pages = Blueprint("pages", __name__)


@pages.get("/")
def index():
    return render_template("index.html", amcharts_base=current_app.config["AMCHARTS_BASE"])
