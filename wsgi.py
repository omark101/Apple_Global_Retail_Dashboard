"""
wsgi.py - entry point for the web server on PythonAnywhere.

The server imports the variable 'application' from this file.
"""
from app import create_app

application = create_app()