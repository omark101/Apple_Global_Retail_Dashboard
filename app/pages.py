from flask import Blueprint, current_app, render_template

pages = Blueprint("pages", __name__)


@pages.get("/")
def index():
    return render_template("index.html", amcharts_base=current_app.config["AMCHARTS_BASE"])
