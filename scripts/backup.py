"""
Back up the database (pg_dump, custom format) and media/ uploads into a
single timestamped directory. Cross-platform (used from local Windows dev
and the Docker deployment alike) since it shells out to pg_dump rather than
relying on a bash-specific tar/gzip pipeline.

Usage:
    python scripts/backup.py [--out-dir backups]

Restore:
    pg_restore --clean --if-exists -d otc_geoportal backups/<timestamp>/db.dump
    # then copy media/ back from backups/<timestamp>/media/
"""

import argparse
import os
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_database_url() -> str:
    env_path = BASE_DIR / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith("DATABASE_URL="):
                return line.split("=", 1)[1].strip()
    url = os.environ.get("DATABASE_URL")
    if not url:
        sys.exit("DATABASE_URL not found in .env or the environment.")
    return url


def _find_pg_dump() -> str:
    candidates = ["pg_dump", r"C:\Program Files\PostgreSQL\18\bin\pg_dump.exe"]
    for c in candidates:
        if shutil.which(c) or Path(c).exists():
            return c
    sys.exit("pg_dump not found. Set PATH or edit scripts/backup.py's candidate list.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out-dir", default="backups")
    args = parser.parse_args()

    db_url = _load_database_url()
    parsed = urlparse(db_url.replace("postgis://", "postgresql://"))

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    out_dir = BASE_DIR / args.out_dir / timestamp
    out_dir.mkdir(parents=True, exist_ok=True)

    pg_dump = _find_pg_dump()
    dump_path = out_dir / "db.dump"
    env = os.environ.copy()
    if parsed.password:
        env["PGPASSWORD"] = parsed.password

    cmd = [
        pg_dump,
        "-h", parsed.hostname or "localhost",
        "-p", str(parsed.port or 5432),
        "-U", parsed.username or "postgres",
        "-Fc",  # custom format -- compressed, restorable with pg_restore
        "-f", str(dump_path),
        (parsed.path or "/").lstrip("/"),
    ]
    print(f"Running: {' '.join(cmd)}")
    subprocess.run(cmd, env=env, check=True)
    print(f"Database dumped to {dump_path} ({dump_path.stat().st_size:,} bytes)")

    media_src = BASE_DIR / "media"
    if media_src.exists():
        media_dst = out_dir / "media"
        shutil.copytree(media_src, media_dst)
        print(f"Media copied to {media_dst}")

    print(f"\nBackup complete: {out_dir}")
    print(f"Restore with: pg_restore --clean --if-exists -d otc_geoportal {dump_path}")


if __name__ == "__main__":
    main()
