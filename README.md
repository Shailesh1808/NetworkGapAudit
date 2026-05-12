# Network Gap Auditor

A full-stack web app that analyzes your LinkedIn network to surface the gaps blocking your target job applications - seniority coverage, company reach, industry spread, and more.

Upload your LinkedIn connections CSV, describe your target role and company, and get a prioritized gap report with AI-generated insights and warm-path recommendations.

## What it does

- Parses your exported LinkedIn connections CSV
- Classifies each connection by seniority (35+ rule-based patterns + Claude AI fallback)
- Enriches companies with industry/size data (Clearbit Autocomplete + rule-based fallback)
- Scores each connection for relevance to your target role
- Detects 8+ gap types: seniority gaps, company coverage, industry mismatch, department gaps, and more
- Generates AI insights with actionable next steps
- Suggests warm intro paths through your existing network
- Optionally surfaces real hiring manager names via Apollo.io

## Tech stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| CSV parsing | Papa Parse |
| Charts | Recharts |
| AI | Anthropic Claude API |
| Company enrichment | Clearbit Autocomplete (free, no auth) |
| Hiring manager lookup | Apollo.io (optional) |

No database - all data is in-memory per session using `sessionStorage`.

## Project structure

```
app/
  page.tsx                  # Upload + target input (orchestrates all API calls)
  results/page.tsx          # Dashboard: gaps, network map, AI insights
  api/
    parse-csv/              # LinkedIn CSV parsing
    enrich-companies/       # Company industry/size enrichment
    classify/               # Seniority classification
    analyze/                # Gap detection and scoring
    insights/               # AI-generated narrative insights
    find-contacts/          # Apollo.io hiring manager lookup

components/
  UploadZone.tsx            # CSV drag-and-drop
  TargetInput.tsx           # Role/company/level inputs
  QualityBanner.tsx         # Network quality score
  GapCard.tsx               # Individual gap display
  NetworkMap.tsx            # Recharts visualizations
  ConnectionTable.tsx       # Filterable connection list
  WarmPathCard.tsx          # Bridge contacts
  IntroRequestCard.tsx      # Insider intro suggestions

lib/
  types.ts                  # All shared TypeScript interfaces
  csv-parser.ts             # LinkedIn CSV edge-case handling
  seniority.ts              # Rule-based + Claude seniority classifier
  company-enricher.ts       # Multi-source company enrichment
  gap-analyzer.ts           # Gap detection and scoring logic
  scoring.ts                # Per-connection relevance scoring
  location.ts               # Location normalization utilities
```

## Requirements

- Node.js 18+
- An Anthropic API key (required) - [console.anthropic.com](https://console.anthropic.com)
- An Apollo.io API key (optional) - enables real hiring manager names

## Setup

1. Clone the repo and install dependencies:

```bash
git clone <repo-url>
cd NetworkGapAudit
npm install
```

2. Copy the example env file and fill in your key:

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:

```env
CLAUDE_API_KEY=your_anthropic_api_key_here
APOLLO_API_KEY=your_apollo_api_key_here   # optional
```

3. Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Usage

1. Export your LinkedIn connections: **LinkedIn -> Me -> Settings & Privacy -> Data Privacy -> Get a copy of your data -> Connections**
2. Upload `Connections.csv` on the home page
3. Enter your target role, company, and desired seniority level
4. Click **Analyze** - results appear in the dashboard

## LinkedIn CSV format

The parser handles the standard LinkedIn connections export format. The file should contain columns including `First Name`, `Last Name`, `Company`, `Position`, and `Connected On`. The parser tolerates missing columns, BOM characters, and varied header formats.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
