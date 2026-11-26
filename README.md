# McKinsey AI Market Research & Strategy Engine

An end-to-end AI-assisted market research and strategy report prototype built with Node.js, vanilla HTML/CSS/JavaScript, Google Gemini, Firecrawl/Tavily web search, and automated PowerPoint/PDF export.

> **Disclaimer:** This is an independent educational capstone prototype and is **not** an official McKinsey & Company product. Automated evidence matching and citation checks do not establish independent factual truth; human review is mandatory before relying on generated reports.

---

## Live Application, Demo Video & Presentation

- **Live Web App**: https://mckinsey-ai-market-research.onrender.com/ *(hosted on Render — free-tier instances may take ~30 seconds to wake up on the first visit)*
- **Project Demo Video**: [Watch Demo Video (Google Drive)](https://drive.google.com/file/d/1YhSQFLutsMbTnn3Ynp4ksGoswCVmG2aZ/view?usp=sharing)
- **Capstone Presentation Deck (PPT)**: [`docs/McKinsey_Final_Visual_Presentation.pptx`](docs/McKinsey_Final_Visual_Presentation.pptx) — 12-slide visual walkthrough covering the problem statement, 7-stage research pipeline, technology stack, live interface screenshots, and next steps.

---

## Project Overview

The **McKinsey AI Market Research & Strategy Engine** streamlines structured market research from initial scope intake to executive-ready deliverables. Users define a research topic, geography, audience, and depth, generate an AI-backed research plan, execute bounded web searches and evidence extraction, validate citations against retrieved sources, and export the final findings as a formatted text report, printable PDF, or editable PowerPoint deck (`.pptx`).

### Key Capabilities
- **Structured Research Intake**: Guided intake form with readable request summary, example loader, and live backend health check.
- **Stage-Driven Dashboard**: Navy/steel-blue consulting-style UI with a stage-driven SVG workflow visualization showing source/evidence counts and stage durations.
- **Low-Quota Optimization**: Standard depth limits planning to 2 tasks and 3 queries (2 results per search, up to 6 sources) and batches extraction into a single Gemini call, targeting ~3 Gemini API calls per successful job (excluding retries). Detailed depth remains available for broader analysis.
- **Evidence Validation & Aggregation**: Cross-checks extracted evidence quotes and citation IDs against collected sources before allowing report generation (halts if no matched evidence is found).
- **Executive Visual Exports**:
  - **PDF Report**: Styled print cover and layout via browser Save as PDF.
  - **PowerPoint Deck (`.pptx`)**: Editable presentation generated server-side with `pptxgenjs`, including workflow metrics and charts based on actual job counts and stage durations.
  - **Text Report**: Plain-text download of the structured strategy report.

---

## Research Workflow

1. **Intake (`POST /api/research-jobs`)** — Validates and normalizes the research request and creates a job with a unique UUID.
2. **Planning (`POST /api/research-jobs/:id/plan`)** — Uses Gemini to generate a structured research plan with targeted tasks and search queries.
3. **Browsing (`POST /api/research-jobs/:id/run`)** — Executes bounded web searches via Firecrawl and/or Tavily, recording collected sources and any partial search failures.
4. **Extraction** — Extracts structured evidence and quotes from collected sources (batched in standard low-quota mode).
5. **Validation** — Verifies that extracted evidence matches collected source records and citation IDs.
6. **Aggregation** — Consolidates validated evidence across sources. Stops report generation if no matched evidence exists.
7. **Report Generation** — Synthesizes the strategy report with historical/forecast labeling and expired-policy flags.
8. **Human Review & Export (`GET /api/research-jobs/:id/result`, `GET /api/research-jobs/:id/pptx`)** — Displays evidence, workflow telemetry, and exports to PDF, `.pptx`, or text.

---

## Technology Stack

- **Runtime**: Node.js `>= 22` (uses native `node:http`, `node:test`, `node:process` `loadEnvFile`, and `fetch`)
- **Backend**: Zero-framework Node.js HTTP server (`backend/server.js`) with modular API routes, services, and local JSON job storage (`data/jobs/`)
- **Frontend**: Vanilla HTML5, CSS3, and JavaScript (`frontend/`)
- **AI & Search Providers**:
  - Google Gemini API (`GEMINI_API_KEY`, configurable `GEMINI_MODEL`, default `gemini-3.5-flash-lite`)
  - Firecrawl API (`FIRECRAWL_API_KEY`) and/or Tavily API (`TAVILY_API_KEY`)
- **Presentation Export**: `pptxgenjs` (`4.0.0`)
- **Testing**: Built-in Node.js test runner (`node --test`) with mocked provider tests

---

## Project Structure

```text
.
├── ai/
│   ├── aggregation/        # Evidence aggregation
│   ├── browser/            # Web search & source collection (Firecrawl / Tavily)
│   ├── extraction/         # Batched evidence extraction
│   ├── memory/             # Memory utilities
│   ├── planner/            # Research plan generation & prompts
│   ├── report/             # Strategy report synthesis
│   └── validation/         # Evidence & citation validation
├── backend/
│   ├── api/                # HTTP route handlers (jobs, plan, workflow, gemini test)
│   ├── database/           # Local job persistence (data/jobs/)
│   ├── services/           # Gemini client, quota scheduler, workflow runner, PPTX generator
│   └── server.js           # HTTP server entrypoint & static frontend serving
├── frontend/
│   ├── index.html          # Application shell & report print layout
│   ├── style.css           # Navy/steel-blue dashboard & print styles
│   └── app.js              # Intake, workflow polling, SVG visualizer & export controls
├── tests/                  # Automated unit & API tests (mocked providers)
├── data/                   # Runtime job output directory (ignored by Git)
├── deployment/             # Deployment configuration placeholder
├── docs/                   # Additional documentation placeholder
├── .env.example            # Environment variable template (names only)
├── .gitignore              # Git exclusion rules
└── package.json            # Scripts & dependencies
```

---

## Installation & Local Setup

### Prerequisites
- **Node.js 22 or newer** (`node -v`)
- A **Google Gemini API key** (from Google AI Studio)
- A **Firecrawl** and/or **Tavily** API key for web search

### 1. Clone the repository
```bash
git clone https://github.com/subodhdataworks/mckinsey-ai-market-research.git
cd mckinsey-ai-market-research
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Copy `.env.example` to `.env` and fill in your API keys:

**PowerShell (Windows):**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**
```bash
cp .env.example .env
```

Edit `.env` with your own values:
- `GEMINI_API_KEY` — Your Google Gemini API key
- `GEMINI_MODEL` — Optional model override (defaults to `gemini-3.5-flash-lite`)
- `FIRECRAWL_API_KEY` — Firecrawl API key for web search
- `TAVILY_API_KEY` — Tavily API key for web search
- `PORT` — Optional HTTP server port (defaults to `3000`)
- `NODE_ENV` — Environment mode (e.g., `development`)
- `ENABLE_GEMINI_TEST` — Set to `true` only when running the local `/api/gemini/test` diagnostic; set to `false` afterward

> **Security Note:** Never commit `.env` or any real API keys to version control. `.env` is excluded via `.gitignore`.

### 4. Start the application locally (optional)
To use the deployed online version directly, open **https://mckinsey-ai-market-research.onrender.com/**.

To run locally on your machine:
```bash
npm start
```
Then open `http://localhost:3000` in your browser.

### 5. Run automated tests
```bash
npm test
```
Automated tests run offline using mocked Gemini and search responses—no live API keys or external network calls are required.

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Backend health check (`{ "status": "ok" }`) |
| `POST` | `/api/research-jobs` | Create a new research job from intake request |
| `GET` | `/api/research-jobs/:id` | Retrieve job status, plan, and metadata |
| `POST` | `/api/research-jobs/:id/plan` | Generate or retrieve the AI research plan |
| `POST` | `/api/research-jobs/:id/run` | Execute the full research workflow |
| `GET` | `/api/research-jobs/:id/result` | Retrieve sources, evidence, telemetry, and report |
| `GET` | `/api/research-jobs/:id/pptx` | Download editable PowerPoint (`.pptx`) report |
| `POST` | `/api/gemini/test` | Local-only opt-in Gemini connectivity check |

---

## Notes Before Production Deployment

This prototype is designed for local development and educational use. Before exposing it publicly, add authentication, rate limiting, managed persistent storage, background job queues, and secret management via your hosting provider's environment settings.
