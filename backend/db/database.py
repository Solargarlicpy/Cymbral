from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy import String, Float, DateTime, ForeignKey, Text, text
from datetime import datetime
from typing import Optional

DATABASE_URL = "sqlite+aiosqlite:///./incidents.db"

engine = create_async_engine(DATABASE_URL, echo=False)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


class Base(DeclarativeBase):
    pass


class ClaimRow(Base):
    __tablename__ = "claims"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    claim_number: Mapped[str] = mapped_column(String, unique=True)
    policyholder: Mapped[str] = mapped_column(String)
    policy_number: Mapped[str] = mapped_column(String, default="")
    date_of_loss: Mapped[str] = mapped_column(String, default="")
    description: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String, default="open")  # open | under_review | closed
    incidents: Mapped[list["IncidentRow"]] = relationship(back_populates="claim")


class IncidentRow(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String, default="processing")
    claim_id: Mapped[Optional[str]] = mapped_column(String, ForeignKey("claims.id"), nullable=True)
    claim: Mapped[Optional["ClaimRow"]] = relationship(back_populates="incidents")
    events: Mapped[list["EventRow"]] = relationship(back_populates="incident", cascade="all, delete-orphan")


class EventRow(Base):
    __tablename__ = "events"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    incident_id: Mapped[str] = mapped_column(String, ForeignKey("incidents.id"))
    timestamp: Mapped[datetime] = mapped_column(DateTime)
    timestamp_raw: Mapped[str] = mapped_column(String)
    event_type: Mapped[str] = mapped_column(String)
    description: Mapped[str] = mapped_column(Text)
    severity: Mapped[str] = mapped_column(String)
    source_file: Mapped[str] = mapped_column(String)
    source_type: Mapped[str] = mapped_column(String)
    confidence: Mapped[float] = mapped_column(Float)
    incident: Mapped["IncidentRow"] = relationship(back_populates="events")


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Migrate existing DB: add claim_id column if not present
        try:
            await conn.execute(text("ALTER TABLE incidents ADD COLUMN claim_id TEXT REFERENCES claims(id)"))
        except Exception:
            pass  # Column already exists


async def get_db():
    async with SessionLocal() as session:
        yield session
