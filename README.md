# Cymbral

**Cyber insurance claims tool** — automatically synthesize chronological incident timelines from emails, SOC alerts, and IR reports using Claude AI.

Built for claims adjusters to assess cyber incidents faster and more accurately.

---

## Features

- **Upload any artifact** — `.eml` emails, `.pdf`/`.docx` IR reports, `.csv`/`.json` SOC logs, `.txt` plain text
- **AI-powered extraction** — Claude reads unstructured documents and pulls out timestamped security events
- **Auto-sorted timeline** — all events normalized to UTC and sorted chronologically across all sources
- **Claims management** — group incidents under insurance claims with policyholder, policy number, and date of loss
- **Filter & search** — filter by severity/source, search within a specific claim or across all claims
- **Export** — download any incident or full claim as PDF or JSON for submission

---

## Setup

### Requirements
- Python 3.11+
- Node.js 18+
- An [Anthropic API key](https://console.anthropic.com) (~$0.03 per file processed)

### Backend

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
python -m spacy download en_core_web_sm
```

Copy the example env file and add your API key:
```bash
cp .env.example .env
```

Edit `backend/.env`:
```
ANTHROPIC_API_KEY=your_key_here
```

Start the API:
```bash
uvicorn main:app --reload
```
- API: http://localhost:8000
- Interactive docs: http://localhost:8000/docs

### Frontend

```bash
cd frontend
npm install
npm run dev
```
- App: http://localhost:5173

---

## Usage

1. Open **http://localhost:5173**
2. Click **+ New Claim** — enter policyholder, claim number, policy number, date of loss
3. Click **+ Add Incident** under the claim and give it a name
4. Drag and drop artifact files onto the upload zone
5. Processing runs in the background — watch the sidebar for live status
6. Click the incident to view the auto-built timeline
7. Filter, search, and analyze events
8. Export the full claim as **PDF** or **JSON**

---

## Architecture

```
Upload → Parser (detect file type)
       → spaCy (date/entity pre-tagging)
       → Claude API (extract structured events as JSON)
       → dateparser (normalize timestamps → UTC)
       → Deduplicate → Sort → SQLite
       → FastAPI REST → React + Tailwind UI
```

**Stack:** Python · FastAPI · SQLite · spaCy · Anthropic Claude · React · Tailwind CSS

---

## API

Full REST API — visit **http://localhost:8000/docs** for interactive Swagger documentation.

Optional API key auth: set `API_KEY=your_secret` in `backend/.env` and pass `X-API-Key: your_secret` in request headers.

---

## License

MIT
