import json
import csv
from pathlib import Path


def extract_text(file_path: str) -> str:
    path = Path(file_path)
    if path.suffix.lower() == ".json":
        return _parse_json(file_path)
    return _parse_csv(file_path)


def _parse_json(file_path: str) -> str:
    with open(file_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, list):
        lines = [json.dumps(item) for item in data]
    else:
        lines = [json.dumps(data)]
    return "\n".join(lines)


def _parse_csv(file_path: str) -> str:
    lines = []
    with open(file_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            lines.append(str(dict(row)))
    return "\n".join(lines)
