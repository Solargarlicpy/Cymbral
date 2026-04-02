from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, BackgroundTasks, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from contextlib import asynccontextmanager
from typing import Optional
import os
from dotenv import load_dotenv

load_dotenv()

from db.database import init_db, get_db
from db import crud
from models.timeline import IncidentCreate, ClaimCreate, ClaimUpdate, UploadResponse
from services.incident_service import process_files, save_upload
from services.export_service import export_json, export_pdf, export_claim_json, export_claim_pdf


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(
    title="Cymbral API",
    description="Cymbral — cyber insurance claims tool. Auto-build chronological incident timelines from emails, SOC alerts, and IR reports.",
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS ───────────────────────────────────────────────────────────────────────
_allowed_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Optional API key auth ──────────────────────────────────────────────────────
_API_KEY = os.getenv("API_KEY", "")


def _check_api_key(request: Request):
    if not _API_KEY:
        return
    if request.headers.get("referer", "").startswith(tuple(_allowed_origins)):
        return
    if request.headers.get("x-api-key", "") != _API_KEY:
        raise HTTPException(status_code=401, detail="Invalid or missing API key")


# ── Claims ─────────────────────────────────────────────────────────────────────

@app.post("/claims", response_model=dict, tags=["Claims"])
async def create_claim(body: ClaimCreate, db: AsyncSession = Depends(get_db)):
    """Create a new insurance claim case."""
    claim = await crud.create_claim(db, body)
    return _claim_dict(claim)


@app.get("/claims", response_model=list[dict], tags=["Claims"])
async def list_claims(db: AsyncSession = Depends(get_db)):
    """List all claims with their linked incidents."""
    rows = await crud.list_claims(db)
    return [_claim_dict(r) for r in rows]


@app.get("/claims/{claim_id}", response_model=dict, tags=["Claims"])
async def get_claim(claim_id: str, db: AsyncSession = Depends(get_db)):
    """Get a claim with all incidents and their events."""
    row = await crud.get_claim(db, claim_id)
    if not row:
        raise HTTPException(status_code=404, detail="Claim not found")
    return _claim_dict(row, include_events=True)


@app.patch("/claims/{claim_id}", response_model=dict, tags=["Claims"])
async def update_claim(claim_id: str, body: ClaimUpdate, db: AsyncSession = Depends(get_db)):
    """Update claim status or description."""
    row = await crud.update_claim(db, claim_id, body)
    if not row:
        raise HTTPException(status_code=404, detail="Claim not found")
    return _claim_dict(row)


@app.delete("/claims/{claim_id}", tags=["Claims"])
async def delete_claim(claim_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a claim (incidents are unlinked, not deleted)."""
    deleted = await crud.delete_claim(db, claim_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Claim not found")
    return {"deleted": claim_id}


@app.post("/claims/{claim_id}/incidents/{incident_id}", tags=["Claims"])
async def assign_incident(claim_id: str, incident_id: str, db: AsyncSession = Depends(get_db)):
    """Link an existing incident to a claim."""
    incident = await crud.assign_incident_to_claim(db, incident_id, claim_id)
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    return {"incident_id": incident_id, "claim_id": claim_id}


@app.delete("/claims/{claim_id}/incidents/{incident_id}", tags=["Claims"])
async def unassign_incident(claim_id: str, incident_id: str, db: AsyncSession = Depends(get_db)):
    """Unlink an incident from a claim."""
    incident = await crud.assign_incident_to_claim(db, incident_id, None)
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    return {"incident_id": incident_id, "claim_id": None}


@app.get("/claims/{claim_id}/export", tags=["Claims"])
async def export_claim(
    claim_id: str,
    format: str = Query(default="pdf", pattern="^(json|pdf)$"),
    db: AsyncSession = Depends(get_db),
):
    """Export the full claim package (all incidents + all events) as PDF or JSON."""
    row = await crud.get_claim(db, claim_id)
    if not row:
        raise HTTPException(status_code=404, detail="Claim not found")

    if format == "pdf":
        data = export_claim_pdf(row)
        return Response(
            content=data,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="claim_{row.claim_number}.pdf"'},
        )
    else:
        data = export_claim_json(row)
        return Response(
            content=data,
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="claim_{row.claim_number}.json"'},
        )


# ── Incidents ──────────────────────────────────────────────────────────────────

@app.post("/incidents", response_model=dict, tags=["Incidents"])
async def create_incident(
    body: IncidentCreate,
    db: AsyncSession = Depends(get_db),
    _: None = Depends(_check_api_key),
):
    """Create a new incident, optionally linked to a claim."""
    incident = await crud.create_incident(db, body.name, body.claim_id)
    return {"id": incident.id, "name": incident.name, "status": incident.status,
            "created_at": incident.created_at, "claim_id": incident.claim_id}


@app.get("/incidents", response_model=list[dict], tags=["Incidents"])
async def list_incidents(db: AsyncSession = Depends(get_db)):
    rows = await crud.list_incidents(db)
    return [{"id": r.id, "name": r.name, "status": r.status,
             "created_at": r.created_at, "claim_id": r.claim_id} for r in rows]


@app.get("/incidents/{incident_id}", response_model=dict, tags=["Incidents"])
async def get_incident(incident_id: str, db: AsyncSession = Depends(get_db)):
    row = await crud.get_incident(db, incident_id)
    if not row:
        raise HTTPException(status_code=404, detail="Incident not found")
    events = sorted(row.events, key=lambda e: e.timestamp)
    return {
        "id": row.id,
        "name": row.name,
        "status": row.status,
        "created_at": row.created_at,
        "claim_id": row.claim_id,
        "events": [_event_dict(e) for e in events],
    }


@app.delete("/incidents/{incident_id}", tags=["Incidents"])
async def delete_incident(incident_id: str, db: AsyncSession = Depends(get_db)):
    from sqlalchemy import delete as sql_delete
    from db.database import IncidentRow, EventRow
    async with db.begin():
        await db.execute(sql_delete(EventRow).where(EventRow.incident_id == incident_id))
        result = await db.execute(sql_delete(IncidentRow).where(IncidentRow.id == incident_id))
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Incident not found")
    return {"deleted": incident_id}


# ── File Upload ────────────────────────────────────────────────────────────────

@app.post("/incidents/{incident_id}/upload", response_model=UploadResponse, tags=["Upload"])
async def upload_files(
    incident_id: str,
    background_tasks: BackgroundTasks,
    files: list[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
):
    """Upload artifact files. Accepted: .eml, .pdf, .docx, .json, .csv, .txt, .log"""
    row = await crud.get_incident(db, incident_id)
    if not row:
        raise HTTPException(status_code=404, detail="Incident not found")

    saved = []
    for f in files:
        content = await f.read()
        path = save_upload(content, f.filename, incident_id)
        saved.append(path)

    background_tasks.add_task(process_files, incident_id, saved)

    return UploadResponse(incident_id=incident_id, files_queued=len(saved), status="processing")


# ── Events ─────────────────────────────────────────────────────────────────────

@app.get("/incidents/{incident_id}/events", response_model=list[dict], tags=["Events"])
async def get_events(
    incident_id: str,
    severity: Optional[list[str]] = Query(default=None),
    source_type: Optional[list[str]] = Query(default=None),
    from_date: Optional[str] = Query(default=None),
    to_date: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    import dateparser
    fd = dateparser.parse(from_date) if from_date else None
    td = dateparser.parse(to_date) if to_date else None
    events = await crud.get_events(db, incident_id, severity, source_type, fd, td, search)
    return [_event_dict(e) for e in events]


@app.delete("/incidents/{incident_id}/events/{event_id}", tags=["Events"])
async def delete_event(incident_id: str, event_id: str, db: AsyncSession = Depends(get_db)):
    deleted = await crud.delete_event(db, event_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Event not found")
    return {"deleted": event_id}


# ── Global Search ──────────────────────────────────────────────────────────────

@app.get("/search", response_model=list[dict], tags=["Search"])
async def search_events(
    q: str = Query(...),
    limit: int = Query(default=50, le=200),
    db: AsyncSession = Depends(get_db),
):
    if len(q.strip()) < 2:
        raise HTTPException(status_code=400, detail="Query must be at least 2 characters")
    results = await crud.global_search(db, q.strip(), limit)
    return [{**_event_dict(r["event"]), "incident_name": r["incident_name"]} for r in results]


# ── Per-incident Export ────────────────────────────────────────────────────────

@app.get("/incidents/{incident_id}/export", tags=["Export"])
async def export_incident(
    incident_id: str,
    format: str = Query(default="json", pattern="^(json|pdf)$"),
    db: AsyncSession = Depends(get_db),
):
    row = await crud.get_incident(db, incident_id)
    if not row:
        raise HTTPException(status_code=404, detail="Incident not found")
    events = sorted(row.events, key=lambda e: e.timestamp)
    if format == "pdf":
        data = export_pdf(row, events)
        return Response(content=data, media_type="application/pdf",
                        headers={"Content-Disposition": f'attachment; filename="incident_{incident_id[:8]}.pdf"'})
    data = export_json(row, events)
    return Response(content=data, media_type="application/json",
                    headers={"Content-Disposition": f'attachment; filename="incident_{incident_id[:8]}.json"'})


# ── Helpers ────────────────────────────────────────────────────────────────────

def _event_dict(e) -> dict:
    return {
        "id": e.id,
        "incident_id": e.incident_id,
        "timestamp": e.timestamp.isoformat(),
        "timestamp_raw": e.timestamp_raw,
        "event_type": e.event_type,
        "description": e.description,
        "severity": e.severity,
        "source_file": e.source_file,
        "source_type": e.source_type,
        "confidence": e.confidence,
    }


def _claim_dict(c, include_events: bool = False) -> dict:
    incidents = []
    for inc in (c.incidents or []):
        inc_dict = {
            "id": inc.id,
            "name": inc.name,
            "status": inc.status,
            "created_at": inc.created_at,
            "claim_id": inc.claim_id,
        }
        if include_events and hasattr(inc, "events"):
            inc_dict["events"] = [_event_dict(e) for e in sorted(inc.events, key=lambda e: e.timestamp)]
        incidents.append(inc_dict)

    return {
        "id": c.id,
        "claim_number": c.claim_number,
        "policyholder": c.policyholder,
        "policy_number": c.policy_number,
        "date_of_loss": c.date_of_loss,
        "description": c.description,
        "created_at": c.created_at,
        "status": c.status,
        "incidents": incidents,
    }
