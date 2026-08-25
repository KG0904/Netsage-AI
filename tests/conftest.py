"""
conftest.py – pytest fixtures and path setup for NetSage AI tests.
"""
import sys
import os

# Ensure the backend module is importable from tests/
BACKEND_DIR = os.path.join(os.path.dirname(__file__), '..', 'backend')
sys.path.insert(0, os.path.abspath(BACKEND_DIR))
