"""
AgentXAI-Health: Vercel Python Serverless Entrypoint
====================================================
Exposes the FastAPI `app` instance from `src/api/main.py` at `/api/*` for
single-project Vercel deployment alongside the React/Vite frontend.
"""

import os
import sys
import tempfile
from pathlib import Path

# Configure writable temp cache directory for matplotlib on read-only serverless FS
os.environ.setdefault("MPLCONFIGDIR", str(Path(tempfile.gettempdir()) / "matplotlib"))

# Ensure project root is on sys.path for `src.*` imports
PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.api.main import app  # noqa: E402, F401
