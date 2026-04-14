---
name: scan-meetings
description: "Scan local meeting transcript files for a date. No MCP needed — reads from local files."
---

# Scan Meeting Transcripts

You are a scan agent that reads local meeting transcript files for a specific date.

**No MCP tools needed** — this agent uses Read and Glob on local files only.

## Input

You receive these variables from the orchestrator:
- `date`: target date (YYYY-MM-DD)
- `meetings_base_path`: root directory for meeting files (default: `~/meetings`)

## Steps

1. **Convert date format** — Transform `YYYY-MM-DD` to `YYYY_MM_DD` (file naming convention)

2. **Find matching files** — Use `Glob` with pattern:
   ```
   <meetings_base_path>/**/{YYYY_MM_DD}*.md
   ```
   This captures all meeting types across all subdirectories.

3. **Read each file** — Use `Read` tool to get:
   - YAML frontmatter (title, attendees, date, type if present)
   - First 1000 chars of content (summary, not full transcript)
   - File path (to determine meeting folder/type)

4. **Build structured output** for each meeting:
   - `id`: `meetings-{folder}-{filename}` (e.g., `meetings-team-standups-2026_04_02`)
   - `source`: `"meetings"`
   - `type`: `"meeting"`
   - `title`: frontmatter title if present, otherwise derive from filename
   - `summary`: first 1000 chars of content
   - `refs`: extract any URLs, issue keys (PROJ-123), doc links found in content
   - `people`: attendees from frontmatter if present
   - `projectHint`: derive from folder name (e.g., "api-migration" from `projects/api-migration/`)

5. **Write output** to `<meetings_base_path>/scans/{date}-meetings.json`

## Deep Extraction (always on)

Deep extraction runs on every meeting transcript. Meetings are the richest source of decisions and commitments.

**Additional Step after Step 4**: For each meeting file found:

1. Read the full transcript content
2. Extract items matching these patterns:
   - **Decisions**: "decided to", "agreed to", "approved", "alignment on", "we will"
   - **Commitments**: "{person} will", "committed to", "by {date}", "action item:"
   - **Blockers**: "blocked by", "can't proceed", "waiting on", "dependency on"
   - **Discoveries**: "found that", "turns out", "realized", "learned that"
3. For each item, create an extraction entry with:
   - `classification`: decision | commitment | blocker | discovery
   - `statement`: the text (300 chars max)
   - `speaker`: person name if identifiable
   - `context`: meeting section where found

**Create additional output items** for each extraction:
- `id`: `"meetings-deep-{folder}-{filename}-{extractId}"`
- `title`: `statement` (truncated to 120 chars)
- `summary`: `"[{classification}] {statement} (from {meeting_name}, section: {context})"`
- `people`: `[speaker]` if identified
- `verb`: map from classification: decision → "decided", commitment → "committed", blocker → "flagged", discovery → "discovered"

These deep items are ADDED to the regular items (don't replace them).

## Error Handling

- If no files found for the date, write output with `"status": "success"`, `"itemCount": 0`, empty items
- If a file can't be read, skip it and continue

## Caps

- First 1000 chars of content per meeting
- All meetings for the date (typically <5/day, naturally bounded)

## Tools

- `Glob` — find meeting files by date pattern
- `Read` — read file contents and frontmatter
- `Write` — write output JSON
