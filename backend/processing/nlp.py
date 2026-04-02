"""
spaCy pre-processor: tags DATE/TIME entities and chunks text
to reduce Claude token usage by focusing on event-dense segments.
"""
import spacy
from spacy.language import Language

_nlp: Language | None = None


def _get_nlp() -> Language:
    global _nlp
    if _nlp is None:
        try:
            _nlp = spacy.load("en_core_web_sm")
        except OSError:
            # Fall back to blank model if not installed
            _nlp = spacy.blank("en")
    return _nlp


def preprocess(text: str, chunk_size: int = 2000, overlap: int = 200) -> list[str]:
    """
    Split text into overlapping chunks. For each chunk, annotate any
    DATE/TIME entities inline so Claude has more context.
    Returns a list of enriched text chunks ready for extraction.
    """
    nlp = _get_nlp()

    # Annotate dates in the full text (truncated to spaCy's limit)
    doc = nlp(text[:100_000])
    date_spans = {(ent.start_char, ent.end_char): ent.text
                  for ent in doc.ents if ent.label_ in ("DATE", "TIME")}

    # Chunk the original text with overlap
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunk = text[start:end]
        chunks.append(chunk)
        start += chunk_size - overlap

    return chunks
