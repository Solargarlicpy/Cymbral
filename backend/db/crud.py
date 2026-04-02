from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from sqlalchemy.orm import selectinload
from .database import IncidentRow, EventRow, ClaimRow
from models.timeline import TimelineEventCreate, ClaimCreate, ClaimUpdate
import uuid
from datetime import datetime, timezone
from typing import Optional


# ── Claims ─────────────────────────────────────────────────────────────────────

async def create_claim(db: AsyncSession, data: ClaimCreate) -> ClaimRow:
    claim = ClaimRow(
        id=str(uuid.uuid4()),
        claim_number=data.claim_number,
        policyholder=data.policyholder,
        policy_number=data.policy_number,
        date_of_loss=data.date_of_loss,
        description=data.description,
        created_at=datetime.now(timezone.utc),
        status="open",
    )
    db.add(claim)
    await db.commit()
    # Re-fetch with relationship loaded (refresh doesn't load relationships in async)
    result = await db.execute(
        select(ClaimRow)
        .where(ClaimRow.id == claim.id)
        .options(selectinload(ClaimRow.incidents))
    )
    return result.scalar_one()


async def list_claims(db: AsyncSession) -> list[ClaimRow]:
    result = await db.execute(
        select(ClaimRow)
        .options(selectinload(ClaimRow.incidents))
        .order_by(ClaimRow.created_at.desc())
    )
    return list(result.scalars().all())


async def get_claim(db: AsyncSession, claim_id: str) -> ClaimRow | None:
    result = await db.execute(
        select(ClaimRow)
        .where(ClaimRow.id == claim_id)
        .options(selectinload(ClaimRow.incidents).selectinload(IncidentRow.events))
    )
    return result.scalar_one_or_none()


async def update_claim(db: AsyncSession, claim_id: str, data: ClaimUpdate) -> ClaimRow | None:
    result = await db.execute(select(ClaimRow).where(ClaimRow.id == claim_id))
    claim = result.scalar_one_or_none()
    if not claim:
        return None
    if data.status is not None:
        claim.status = data.status
    if data.claim_number is not None:
        claim.claim_number = data.claim_number
    if data.policyholder is not None:
        claim.policyholder = data.policyholder
    if data.policy_number is not None:
        claim.policy_number = data.policy_number
    if data.date_of_loss is not None:
        claim.date_of_loss = data.date_of_loss
    if data.description is not None:
        claim.description = data.description
    await db.commit()
    result = await db.execute(
        select(ClaimRow)
        .where(ClaimRow.id == claim_id)
        .options(selectinload(ClaimRow.incidents))
    )
    return result.scalar_one()


async def delete_claim(db: AsyncSession, claim_id: str) -> bool:
    # Unlink incidents (don't delete them — they may still be useful)
    incidents_result = await db.execute(
        select(IncidentRow).where(IncidentRow.claim_id == claim_id)
    )
    for inc in incidents_result.scalars().all():
        inc.claim_id = None
    result = await db.execute(delete(ClaimRow).where(ClaimRow.id == claim_id))
    await db.commit()
    return result.rowcount > 0


async def assign_incident_to_claim(
    db: AsyncSession, incident_id: str, claim_id: str | None
) -> IncidentRow | None:
    result = await db.execute(select(IncidentRow).where(IncidentRow.id == incident_id))
    incident = result.scalar_one_or_none()
    if not incident:
        return None
    incident.claim_id = claim_id
    await db.commit()
    await db.refresh(incident)
    return incident


# ── Incidents ──────────────────────────────────────────────────────────────────

async def create_incident(
    db: AsyncSession, name: str, claim_id: str | None = None
) -> IncidentRow:
    incident = IncidentRow(
        id=str(uuid.uuid4()),
        name=name,
        created_at=datetime.now(timezone.utc),
        status="processing",
        claim_id=claim_id,
    )
    db.add(incident)
    await db.commit()
    await db.refresh(incident)
    return incident


async def get_incident(db: AsyncSession, incident_id: str) -> IncidentRow | None:
    result = await db.execute(
        select(IncidentRow)
        .where(IncidentRow.id == incident_id)
        .options(selectinload(IncidentRow.events))
    )
    return result.scalar_one_or_none()


async def list_incidents(db: AsyncSession) -> list[IncidentRow]:
    result = await db.execute(
        select(IncidentRow).order_by(IncidentRow.created_at.desc())
    )
    return list(result.scalars().all())


async def update_incident_status(db: AsyncSession, incident_id: str, status: str):
    result = await db.execute(select(IncidentRow).where(IncidentRow.id == incident_id))
    incident = result.scalar_one_or_none()
    if incident:
        incident.status = status
        await db.commit()


# ── Events ─────────────────────────────────────────────────────────────────────

async def add_events(db: AsyncSession, events: list[TimelineEventCreate]) -> list[EventRow]:
    rows = [
        EventRow(
            id=str(uuid.uuid4()),
            incident_id=e.incident_id,
            timestamp=e.timestamp,
            timestamp_raw=e.timestamp_raw,
            event_type=e.event_type,
            description=e.description,
            severity=e.severity,
            source_file=e.source_file,
            source_type=e.source_type,
            confidence=e.confidence,
        )
        for e in events
    ]
    db.add_all(rows)
    await db.commit()
    return rows


async def delete_event(db: AsyncSession, event_id: str) -> bool:
    result = await db.execute(delete(EventRow).where(EventRow.id == event_id))
    await db.commit()
    return result.rowcount > 0


async def get_events(
    db: AsyncSession,
    incident_id: str,
    severity: list[str] | None = None,
    source_type: list[str] | None = None,
    from_date=None,
    to_date=None,
    search: str | None = None,
) -> list[EventRow]:
    q = select(EventRow).where(EventRow.incident_id == incident_id)
    if severity:
        q = q.where(EventRow.severity.in_(severity))
    if source_type:
        q = q.where(EventRow.source_type.in_(source_type))
    if from_date:
        q = q.where(EventRow.timestamp >= from_date)
    if to_date:
        q = q.where(EventRow.timestamp <= to_date)
    if search:
        term = f"%{search}%"
        q = q.where(
            EventRow.description.ilike(term)
            | EventRow.event_type.ilike(term)
            | EventRow.source_file.ilike(term)
            | EventRow.timestamp_raw.ilike(term)
        )
    q = q.order_by(EventRow.timestamp.asc())
    result = await db.execute(q)
    return list(result.scalars().all())


async def global_search(
    db: AsyncSession,
    query: str,
    limit: int = 50,
) -> list[dict]:
    """Search events across all incidents."""
    term = f"%{query}%"
    q = (
        select(EventRow, IncidentRow.name.label("incident_name"))
        .join(IncidentRow, EventRow.incident_id == IncidentRow.id)
        .where(
            EventRow.description.ilike(term)
            | EventRow.event_type.ilike(term)
            | EventRow.source_file.ilike(term)
            | EventRow.timestamp_raw.ilike(term)
        )
        .order_by(EventRow.timestamp.asc())
        .limit(limit)
    )
    result = await db.execute(q)
    rows = result.all()
    return [
        {
            "event": row.EventRow,
            "incident_name": row.incident_name,
        }
        for row in rows
    ]
