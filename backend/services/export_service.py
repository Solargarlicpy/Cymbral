"""
Export incident timeline as JSON or PDF.
"""
import json
from datetime import datetime
from io import BytesIO

from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.enums import TA_LEFT

from db.database import EventRow, IncidentRow, ClaimRow

SEVERITY_COLORS = {
    "critical": colors.HexColor("#DC2626"),
    "high": colors.HexColor("#EA580C"),
    "medium": colors.HexColor("#CA8A04"),
    "low": colors.HexColor("#16A34A"),
}


def export_json(incident: IncidentRow, events: list[EventRow]) -> bytes:
    data = {
        "incident_id": incident.id,
        "incident_name": incident.name,
        "exported_at": datetime.utcnow().isoformat() + "Z",
        "event_count": len(events),
        "events": [
            {
                "id": e.id,
                "timestamp": e.timestamp.isoformat(),
                "timestamp_raw": e.timestamp_raw,
                "event_type": e.event_type,
                "description": e.description,
                "severity": e.severity,
                "source_file": e.source_file,
                "source_type": e.source_type,
                "confidence": e.confidence,
            }
            for e in events
        ],
    }
    return json.dumps(data, indent=2).encode("utf-8")


def export_pdf(incident: IncidentRow, events: list[EventRow]) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, topMargin=0.75 * inch)
    styles = getSampleStyleSheet()

    elements = []

    # Title
    title_style = ParagraphStyle("Title", parent=styles["Heading1"], fontSize=16)
    elements.append(Paragraph(f"Cymbral — Incident Timeline: {incident.name}", title_style))
    elements.append(Paragraph(
        f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')} | Events: {len(events)}",
        styles["Normal"],
    ))
    elements.append(Spacer(1, 0.25 * inch))

    # Events table
    table_data = [["Timestamp (UTC)", "Type", "Severity", "Source", "Description"]]
    for e in events:
        table_data.append([
            e.timestamp.strftime("%Y-%m-%d\n%H:%M:%S"),
            e.event_type,
            e.severity.upper(),
            e.source_file[:20],
            Paragraph(e.description[:200], styles["Normal"]),
        ])

    col_widths = [1.3 * inch, 1.1 * inch, 0.8 * inch, 1.2 * inch, 3.0 * inch]
    table = Table(table_data, colWidths=col_widths, repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A5F")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("FONTSIZE", (0, 1), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F3F4F6")]),
    ]))
    elements.append(table)

    doc.build(elements)
    return buffer.getvalue()


# ── Claim exports ──────────────────────────────────────────────────────────────

def export_claim_json(claim: ClaimRow) -> bytes:
    incidents_data = []
    for inc in sorted(claim.incidents, key=lambda i: i.created_at):
        events = sorted(inc.events, key=lambda e: e.timestamp) if hasattr(inc, "events") else []
        incidents_data.append({
            "incident_id": inc.id,
            "incident_name": inc.name,
            "status": inc.status,
            "event_count": len(events),
            "events": [
                {
                    "id": e.id,
                    "timestamp": e.timestamp.isoformat(),
                    "timestamp_raw": e.timestamp_raw,
                    "event_type": e.event_type,
                    "description": e.description,
                    "severity": e.severity,
                    "source_file": e.source_file,
                    "source_type": e.source_type,
                    "confidence": e.confidence,
                }
                for e in events
            ],
        })

    data = {
        "claim_number": claim.claim_number,
        "policyholder": claim.policyholder,
        "policy_number": claim.policy_number,
        "date_of_loss": claim.date_of_loss,
        "description": claim.description,
        "status": claim.status,
        "exported_at": datetime.utcnow().isoformat() + "Z",
        "total_incidents": len(claim.incidents),
        "total_events": sum(len(i.get("events", [])) for i in incidents_data),
        "incidents": incidents_data,
    }
    return json.dumps(data, indent=2).encode("utf-8")


def export_claim_pdf(claim: ClaimRow) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, topMargin=0.75 * inch, bottomMargin=0.75 * inch)
    styles = getSampleStyleSheet()

    elements = []

    # Cover header
    title_style = ParagraphStyle("ClaimTitle", parent=styles["Heading1"], fontSize=18, spaceAfter=4)
    sub_style = ParagraphStyle("ClaimSub", parent=styles["Normal"], fontSize=10, textColor=colors.HexColor("#6B7280"))

    elements.append(Paragraph(f"Cymbral — Cyber Incident Claim Report", title_style))
    elements.append(Paragraph(f"Claim #{claim.claim_number}", ParagraphStyle("CN", parent=styles["Heading2"], fontSize=14)))
    elements.append(Spacer(1, 0.1 * inch))

    # Claim metadata table
    meta = [
        ["Policyholder", claim.policyholder],
        ["Policy Number", claim.policy_number or "—"],
        ["Date of Loss", claim.date_of_loss or "—"],
        ["Claim Status", claim.status.replace("_", " ").title()],
        ["Generated", datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")],
    ]
    if claim.description:
        meta.append(["Description", claim.description])

    meta_table = Table(meta, colWidths=[1.5 * inch, 5.5 * inch])
    meta_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#1E3A5F")),
        ("TEXTCOLOR", (0, 0), (0, -1), colors.white),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D1D5DB")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (1, 0), (1, -1), [colors.white, colors.HexColor("#F9FAFB")]),
    ]))
    elements.append(meta_table)
    elements.append(Spacer(1, 0.3 * inch))

    # Each incident
    for inc in sorted(claim.incidents, key=lambda i: i.created_at):
        events = sorted(inc.events, key=lambda e: e.timestamp) if hasattr(inc, "events") else []

        inc_style = ParagraphStyle("IncTitle", parent=styles["Heading2"], fontSize=12, spaceBefore=12)
        elements.append(Paragraph(f"Incident: {inc.name}", inc_style))
        elements.append(Paragraph(
            f"Status: {inc.status} · {len(events)} events",
            sub_style,
        ))
        elements.append(Spacer(1, 0.1 * inch))

        if not events:
            elements.append(Paragraph("No events extracted.", styles["Normal"]))
            elements.append(Spacer(1, 0.15 * inch))
            continue

        table_data = [["Timestamp (UTC)", "Type", "Severity", "Source", "Description"]]
        for e in events:
            table_data.append([
                e.timestamp.strftime("%Y-%m-%d\n%H:%M:%S"),
                e.event_type.replace("_", " "),
                e.severity.upper(),
                e.source_file[:18],
                Paragraph(e.description[:180], styles["Normal"]),
            ])

        col_widths = [1.2 * inch, 1.1 * inch, 0.8 * inch, 1.2 * inch, 3.1 * inch]
        table = Table(table_data, colWidths=col_widths, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A5F")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, 0), 8),
            ("FONTSIZE", (0, 1), (-1, -1), 7),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F3F4F6")]),
        ]))
        elements.append(table)
        elements.append(Spacer(1, 0.2 * inch))

    doc.build(elements)
    return buffer.getvalue()
