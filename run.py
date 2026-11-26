"""
run.py - start the dashboard on your own computer.

    python run.py      then open http://127.0.0.1:5000
"""
from app import create_app

app = create_app()

if __name__ == "__main__":
    app.run(debug=True)        # debug=True: auto-reload on code changes (local only)