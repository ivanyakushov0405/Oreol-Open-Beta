import os
from pathlib import Path


def load_env_file(path: Path) -> None:
    """Load .env when running without Docker (python -m backend.main). Real environment variables win."""
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_env_file(PROJECT_ROOT / ".env")

LK_SERVER_URL = os.getenv("LK_SERVER_URL", "ws://127.0.0.1:7880")
LK_API_URL = os.getenv("LK_API_URL", LK_SERVER_URL.replace("wss://", "https://").replace("ws://", "http://"))
LK_API_KEY = os.getenv("LK_API_KEY")
LK_API_SECRET = os.getenv("LK_API_SECRET")
DB_NAME = os.getenv("DB_NAME", "chat.db")
