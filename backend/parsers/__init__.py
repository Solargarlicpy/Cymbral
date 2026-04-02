from pathlib import Path
from .email_parser import extract_text as email_extract
from .pdf_parser import extract_text as pdf_extract
from .docx_parser import extract_text as docx_extract
from .log_parser import extract_text as log_extract
from .text_parser import extract_text as text_extract

_PARSERS = {
    ".eml": ("email", email_extract),
    ".pdf": ("pdf", pdf_extract),
    ".docx": ("docx", docx_extract),
    ".json": ("log", log_extract),
    ".csv": ("log", log_extract),
    ".txt": ("text", text_extract),
    ".log": ("text", text_extract),
}


def parse_file(file_path: str) -> tuple[str, str]:
    """Returns (source_type, extracted_text)."""
    ext = Path(file_path).suffix.lower()
    if ext not in _PARSERS:
        raise ValueError(f"Unsupported file type: {ext}")
    source_type, extractor = _PARSERS[ext]
    return source_type, extractor(file_path)
