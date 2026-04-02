from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class TimelineEvent(BaseModel):
    id: str
    incident_id: str
    timestamp: datetime
    timestamp_raw: str
    event_type: str
    description: str
    severity: str  # "low" | "medium" | "high" | "critical"
    source_file: str
    source_type: str  # "email" | "pdf" | "log" | "docx" | "text"
    confidence: float

    class Config:
        from_attributes = True


class TimelineEventCreate(BaseModel):
    incident_id: str
    timestamp: datetime
    timestamp_raw: str
    event_type: str
    description: str
    severity: str
    source_file: str
    source_type: str
    confidence: float


class Incident(BaseModel):
    id: str
    name: str
    created_at: datetime
    status: str  # "processing" | "complete" | "error"
    claim_id: Optional[str] = None
    events: list[TimelineEvent] = []

    class Config:
        from_attributes = True


class IncidentCreate(BaseModel):
    name: str
    claim_id: Optional[str] = None


class UploadResponse(BaseModel):
    incident_id: str
    files_queued: int
    status: str


class EventFilter(BaseModel):
    severity: Optional[list[str]] = None
    source_type: Optional[list[str]] = None
    from_date: Optional[datetime] = None
    to_date: Optional[datetime] = None


class ClaimCreate(BaseModel):
    claim_number: str
    policyholder: str
    policy_number: str = ""
    date_of_loss: str = ""
    description: str = ""


class ClaimUpdate(BaseModel):
    status: Optional[str] = None
    claim_number: Optional[str] = None
    policyholder: Optional[str] = None
    policy_number: Optional[str] = None
    date_of_loss: Optional[str] = None
    description: Optional[str] = None


class Claim(BaseModel):
    id: str
    claim_number: str
    policyholder: str
    policy_number: str
    date_of_loss: str
    description: str
    created_at: datetime
    status: str  # "open" | "under_review" | "closed"
    incidents: list[Incident] = []

    class Config:
        from_attributes = True
