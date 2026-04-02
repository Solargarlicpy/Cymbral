import email
from email import policy
from pathlib import Path


def extract_text(file_path: str) -> str:
    raw = Path(file_path).read_bytes()
    msg = email.message_from_bytes(raw, policy=policy.default)

    parts = []
    parts.append(f"From: {msg.get('From', '')}")
    parts.append(f"To: {msg.get('To', '')}")
    parts.append(f"Date: {msg.get('Date', '')}")
    parts.append(f"Subject: {msg.get('Subject', '')}")
    parts.append("")

    if msg.is_multipart():
        for part in msg.walk():
            ct = part.get_content_type()
            if ct == "text/plain":
                parts.append(part.get_content())
    else:
        parts.append(msg.get_content())

    return "\n".join(parts)
