# meeting-fetcher

Fetch, enhance, and organize Google Meet transcripts from Gemini notes. Automatically discovers your meeting patterns, builds a self-improving name corrections dictionary, and routes transcripts to organized folders. Handles multi-cultural name conventions (surname references, diminutives), detects shared-room speaker attribution issues, and extracts structured action items with owner attribution.

## Install

```
/install meeting-fetcher
```

Or clone and register as a local plugin:

```bash
git clone https://github.com/<your-username>/meeting-fetcher.git
```

Add to your Claude Code settings (`~/.claude/settings.json`):

```json
{
  "plugins": {
    "local": ["<path-to>/meeting-fetcher"]
  }
}
```

## Prerequisites

- **Google Workspace MCP** (Gmail + Docs) — required
- **Google Calendar MCP** — recommended (enables smart name detection and calendar anchoring)
- **Gemini note-taking** enabled in Google Meet settings ("Take notes for me")
- **Claude Code CLI**

## Quick Start

1. Run `/setup` — guided wizard discovers your recurring meetings and seeds your name dictionary
2. Run `/fetch-meetings` — fetches and enhances your first transcripts
3. Set up automation:
   ```
   /schedule create --name "meeting-fetch" --cron "30 9 * * 1-5" --command "/fetch-meetings"
   ```

## Skills

| Skill | Description |
|-------|-------------|
| `setup` | Onboarding wizard — calendar discovery, dictionary seeding, folder creation, automation setup |
| `fetch-meetings` | Core pipeline — Gmail scan, Doc fetch, enhancement, routing, action item extraction |
| `triage-meetings` | Route, discard, or skip inbox meetings and update routing config |

## Key Features

- **Self-improving name dictionary** — learns from each run by comparing transcript names against calendar attendees
- **Multi-cultural name resolution** — handles surname-only references and diminutives (configurable per language; ships with PT-BR/ES and EN examples)
- **Shared-room speaker disambiguation** — detects when multiple people share one mic and annotates likely speakers
- **Structured action items** — table format with Owner, Action, Deadline, Context + Decisions Made section
- **Calendar anchoring** — uses calendar attendees as ground truth for name resolution
- **Configurable routing** — pattern-based rules auto-file meetings to the right folder
- **Multilingual pattern matching** — calendar discovery keywords in English, Portuguese, and Spanish

## Automation

| Method | Use Case |
|--------|----------|
| `/schedule` (recommended) | Persistent daily automation — runs even without an active session |
| `/loop` | In-session periodic runs — good for busy meeting days |
| External cron | Standard cron job or CI/CD task |

## Data Storage

All data lives in a single configurable base path (default: `~/meetings/`):

| Path | Purpose |
|------|---------|
| `meeting-config.md` | Routing rules, dictionaries, enhancement settings |
| `1-on-1s/{person}/` | 1:1 meeting transcripts |
| `team/{ceremony}/` | Team standups, retros, planning, health checks, syncs |
| `projects/{project}/` | Project-specific meetings, optional workstream nesting |
| `leadership/` | Cross-team leadership syncs |
| `forums/` | Guilds, tech talks, office hours |
| `_inbox/` | Unrouted meetings — triage with `/triage-meetings` |
| `extractions/` | Structured JSON extractions (decisions, commitments, blockers) |

## TypeScript Utilities

The `lib/` directory contains TypeScript utilities for downstream consumers:

| File | Purpose |
|------|---------|
| `types.ts` | Zod schemas for extraction data (event subtypes, meeting extractions, manifest) |
| `pending-manifest.ts` | Atomic read/write/append for extraction manifests |
| `chunkers/meeting-chunker.ts` | Section-based transcript chunking for search indexing |

These enable building pipelines on top of the extracted meeting data (search indexes, dashboards, knowledge graphs). Build with `cd lib && npm run build`.

## References

| File | Purpose |
|------|---------|
| `references/meeting-config-example.md` | Complete example configuration with all sections |
| `examples/people/` | Example people directory for name resolution |

## License

MIT
