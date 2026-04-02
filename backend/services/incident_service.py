"""
Orchestrates the full pipeline:
  upload files → parse → NLP chunk → Claude extract → sort → store
"""
import os
import shutil
import tempfile
from pathlib import Path

from db.database import SessionLocal
from db import crud
from parsers import parse_file
from processing.nlp import preprocess
from processing.extractor import extract_events


UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)


async def process_files(incident_id: str, saved_paths: list[str]):
    """Background task: parse each file, extract events, save to DB."""
    async with SessionLocal() as db:
        try:
            all_events = []

            for file_path in saved_paths:
                source_file = Path(file_path).name
                try:
                    source_type, text = parse_file(file_path)
                except ValueError as e:
                    print(f"[WARN] Skipping {source_file}: {e}")
                    continue

                if not text.strip():
                    continue

                chunks = preprocess(text)
                events = extract_events(
                    text=text,
                    chunks=chunks,
                    incident_id=incident_id,
                    source_file=source_file,
                    source_type=source_type,
                )
                all_events.extend(events)

            # Sort all events chronologically before saving
            all_events.sort(key=lambda e: e.timestamp)

            if all_events:
                await crud.add_events(db, all_events)

            await crud.update_incident_status(db, incident_id, "complete")

        except Exception as e:
            print(f"[ERROR] Processing incident {incident_id}: {e}")
            await crud.update_incident_status(db, incident_id, "error")

        finally:
            # Clean up uploaded files
            for path in saved_paths:
                try:
                    os.remove(path)
                except OSError:
                    pass


def save_upload(file_bytes: bytes, filename: str, incident_id: str) -> str:
    """Save uploaded file bytes to disk, return path."""
    dest_dir = UPLOAD_DIR / incident_id
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / filename
    dest.write_bytes(file_bytes)
    return str(dest)
