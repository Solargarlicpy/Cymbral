"""
Claude API event extractor.
Sends text chunks to Claude and returns structured TimelineEvent data.
"""
import json
import os
import anthropic
from models.timeline import TimelineEventCreate
from datetime import datetime, timezone
import dateparser

_client: anthropic.Anthropic | None = None

SYSTEM_PROMPT = """You are a cyber incident analyst. Extract all security-relevant events from the provided text.

For each event, output a JSON object with these exact fields:
- timestamp_raw: the exact date/time string from the source (e.g. "2024-03-10 02:47 UTC")
- event_type: short category such as "login", "alert", "malware", "exfiltration", "email", "lateral_movement", "persistence", "discovery", "initial_access", "containment", "remediation", "other"
- description: 1-2 sentence factual summary of the event
- severity: one of "low", "medium", "high", "critical"
- confidence: float 0.0-1.0 indicating how certain you are this is a real security event

Return ONLY a valid JSON array of these objects. If no security events are found, return [].
Do not include any other text, markdown, or explanation."""


def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        _client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
    return _client


def _parse_timestamp(raw: str) -> datetime | None:
    if not raw:
        return None
    dt = dateparser.parse(raw, settings={"RETURN_AS_TIMEZONE_AWARE": True})
    if dt:
        return dt.astimezone(timezone.utc)
    return None


def extract_events_from_chunk(
    chunk: str,
    incident_id: str,
    source_file: str,
    source_type: str,
) -> list[TimelineEventCreate]:
    """Send one text chunk to Claude and parse returned events."""
    client = _get_client()

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=4096,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": chunk}],
    )

    raw_json = response.content[0].text.strip()

    try:
        items = json.loads(raw_json)
    except json.JSONDecodeError:
        # Try to extract JSON array from response if there's surrounding text
        start = raw_json.find("[")
        end = raw_json.rfind("]") + 1
        if start != -1 and end > start:
            try:
                items = json.loads(raw_json[start:end])
            except json.JSONDecodeError:
                return []
        else:
            return []

    events = []
    for item in items:
        if not isinstance(item, dict):
            continue
        ts_raw = item.get("timestamp_raw", "")
        ts = _parse_timestamp(ts_raw)
        if ts is None:
            continue  # skip events with no parseable timestamp

        events.append(TimelineEventCreate(
            incident_id=incident_id,
            timestamp=ts,
            timestamp_raw=ts_raw,
            event_type=item.get("event_type", "other"),
            description=item.get("description", ""),
            severity=item.get("severity", "medium"),
            source_file=source_file,
            source_type=source_type,
            confidence=float(item.get("confidence", 0.8)),
        ))

    return events


def extract_events(
    text: str,
    chunks: list[str],
    incident_id: str,
    source_file: str,
    source_type: str,
) -> list[TimelineEventCreate]:
    """Extract events from all chunks, deduplicate by (timestamp, description similarity)."""
    all_events: list[TimelineEventCreate] = []

    for chunk in chunks:
        if not chunk.strip():
            continue
        chunk_events = extract_events_from_chunk(chunk, incident_id, source_file, source_type)
        all_events.extend(chunk_events)

    return _deduplicate(all_events)


def _deduplicate(events: list[TimelineEventCreate]) -> list[TimelineEventCreate]:
    """Remove near-duplicate events (same timestamp within 1 min + similar description)."""
    seen: list[TimelineEventCreate] = []
    for event in events:
        duplicate = False
        for s in seen:
            time_diff = abs((event.timestamp - s.timestamp).total_seconds())
            desc_overlap = _jaccard(event.description, s.description)
            if time_diff < 60 and desc_overlap > 0.6:
                duplicate = True
                break
        if not duplicate:
            seen.append(event)
    return seen


def _jaccard(a: str, b: str) -> float:
    set_a = set(a.lower().split())
    set_b = set(b.lower().split())
    if not set_a or not set_b:
        return 0.0
    return len(set_a & set_b) / len(set_a | set_b)
