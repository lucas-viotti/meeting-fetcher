---
name: fetch-meetings
description: Fetch and enhance Google Meet transcripts from Gemini notes. Scans Gmail for Gemini note emails, extracts Google Doc transcripts, applies name corrections and enhancement, routes to configured folders. Run with no args for auto-detect, --last-48h/--last-7d for relative lookback, or YYYY-MM-DD to YYYY-MM-DD for explicit range.
argument-hint: "[--last-48h | --last-7d | YYYY-MM-DD to YYYY-MM-DD]"
---

# Fetch Meetings

Core pipeline skill that fetches Google Meet Gemini transcripts from Gmail,
enhances them with name corrections, domain term fixes, and structured
extraction, then routes to configured folders.

---

## Step 1 -- Load Configuration

Read the meeting configuration file at `{base_path}/meeting-config.md`.

**If the file does not exist:**

> **No configuration found.**
>
> Run `/setup` first to create your meeting-config.md with routing rules,
> name corrections, and folder structure.

Stop execution.

**If the file exists, parse all sections:**

| Section | Key Data |
|---------|----------|
| Auto-Route Rules | Pattern-to-folder mappings, grouped by category |
| Name Corrections Dictionary | Transcript name -> corrected full name |
| Domain Terms Dictionary | Misheard term -> correct term |
| Enhancement Instructions | Ordered list of enhancement steps |
| Ignore List | Patterns to skip (case-insensitive) |
| Name Resolution Sources | Optional external knowledge bases |
| Diminutive Patterns | Short name -> full name mapping table (optional) |

If the **Name Resolution Sources** section references external files or
knowledge bases, load those as supplementary dictionaries. These extend (never
override) the primary Name Corrections Dictionary.

If the **Diminutive Patterns** section exists, load it as the lookup table for
Strategy C in Step 6b.

Store the parsed configuration in memory for use in subsequent steps.

---

## Step 2 -- Determine Date Range

Parse the user's arguments to determine the Gmail search window.

### 2a. Get current date and time

Call `mcp__google-workspace__time_getCurrentDate` to get the current date. Use
this as the anchor for all relative calculations.

### 2b. Resolve the date range

| Input | Behavior |
|-------|----------|
| *(no args)* | Day-of-week defaults (see table below) |
| `--last-Nh` | N hours back from now |
| `--last-Nd` | N days back from now |
| `YYYY-MM-DD to YYYY-MM-DD` | Explicit start and end dates (inclusive) |
| `YYYY-MM-DD` | Single day (start = end = that date) |

**Day-of-week defaults (no args):**

| Day | Lookback | Rationale |
|-----|----------|-----------|
| Monday | 74 hours | Covers Friday afternoon + full weekend |
| Tuesday | 26 hours | Previous day + 2h buffer |
| Wednesday | 26 hours | Previous day + 2h buffer |
| Thursday | 26 hours | Previous day + 2h buffer |
| Friday | 26 hours | Previous day + 2h buffer |
| Saturday | 26 hours | Previous day + 2h buffer |
| Sunday | 26 hours | Previous day + 2h buffer |

The +2h buffer on every window catches late-arriving Gemini transcripts.

### 2c. Convert to Gmail search format

Gmail date filters are date-only (no time component) and `before:` is
exclusive. Calculate:

- `after:YYYY/MM/DD` -- the start date
- `before:YYYY/MM/DD` -- the day AFTER the end date

Example: to search April 10-12, use `after:2026/04/10 before:2026/04/13`.

---

## Step 3 -- Calendar Anchoring (Optional)

**Requires:** `mcp__google-workspace__calendar_listEvents`

If Calendar MCP is unavailable, skip this step entirely. The pipeline will
proceed using only the static Name Corrections Dictionary from
meeting-config.md.

### 3a. Fetch calendar events for the date range

```
mcp__google-workspace__calendar_listEvents
  calendarId: "primary"
  timeMin: <start of date range, ISO 8601>
  timeMax: <end of date range, ISO 8601>
  maxResults: 250
  singleEvents: true
```

### 3b. Build attendee lookup

For each calendar event, extract:

- **Meeting name** (event summary)
- **Attendee list** with full names and email addresses
- **Event time** (start/end)

Build a lookup table: `meeting name -> { attendees[], time }`.

This lookup serves two purposes:

1. **Name resolution** -- provides ground truth for resolving garbled or
   abbreviated names in transcripts (Step 6b)
2. **Frontmatter enrichment** -- populates the attendees field in enhanced
   transcript metadata (Step 6d)

If Calendar MCP is unavailable, both of these degrade gracefully: name
resolution relies solely on the static dictionary, and attendees are omitted
from frontmatter.

---

## Step 4 -- Scan Gmail

Search for Gemini transcript emails in the determined date range.

```
mcp__google-workspace__gmail_search
  query: "from:gemini-notes@google.com after:YYYY/MM/DD before:YYYY/MM/DD"
  maxResults: 50
```

**If no results:** Report "No new transcripts found for the date range." and
stop.

**If results found:** Proceed to process each email in Step 5.

---

## Step 5 -- Process Each Email

Iterate over each email returned by the Gmail search. For each email:

### 5a. Parse subject line

```
mcp__google-workspace__gmail_get
  messageId: <email ID from search>
  format: "metadata"
```

Extract the meeting name and date from the subject line. Expected format:

```
Notes: "{Meeting Name}" {Mon DD, YYYY}
```

Parse both the meeting name (inside quotes) and the date.

### 5b. Check ignore list

Compare the meeting name against each pattern in the Ignore List from
meeting-config.md. Matching is **case-insensitive** and supports substring
patterns.

If the meeting matches an ignore pattern: skip it, log as "ignored".

### 5c. Check for duplicates

Determine the target file path using routing rules (Step 5d logic). Then use
`Glob` to check whether a file already exists at that path.

If the file exists: skip it, log as "skipped (duplicate)".

### 5d. Route to folder

Match the meeting name against the Auto-Route Rules from meeting-config.md:

- Matching is **case-insensitive**
- **First match wins** -- if a meeting matches multiple rules, use the first
- Rules are checked in the order they appear in the config

If no rule matches: route to `{base_path}/_inbox/`.

Determine the full file path:
`{matched_folder}/{file_format}` where file format is typically
`YYYY_MM_DD.md` using the meeting date.

### 5e. Fetch transcript content

1. **Get email body with Doc link:**

   ```
   mcp__google-workspace__gmail_get
     messageId: <email ID>
     format: "raw"
   ```

2. **Extract Google Doc URL** from the email body. Look for the pattern:
   `docs.google.com/document/d/{DOC_ID}/edit`

3. **Read the transcript from the Doc:**

   ```
   mcp__google-workspace__docs_getText
     documentId: <DOC_ID extracted from URL>
   ```

4. **Fallback:** If the Google Doc fetch fails (404, permissions, etc.), use the
   email body text as the transcript content. This happens ~10% of the time and
   is normal.

### 5f. Inbox triage confirmation

After processing ALL emails, if any meetings were routed to `_inbox/`, present
a numbered list asking the user which to enhance:

```
These meetings don't have auto-route rules and will go to `_inbox/`:

1. Meeting Name A -- 2026-04-10
2. Meeting Name B -- 2026-04-09

By default, inbox meetings are saved without enhancement.
Would you like me to enhance any of them? Reply with numbers (e.g., "1, 3") or "none".
```

Wait for the user's response before proceeding. Mark selected meetings for
enhancement in Step 6.

---

## Step 6 -- Enhance Transcript

Apply enhancement to:
- All auto-routed meetings (matched a routing rule)
- User-approved inbox meetings (from Step 5f)

Unenhanced inbox meetings skip directly to Step 7 with raw content.

### 6a. Static dictionary corrections

Apply corrections from meeting-config.md in this order:

1. **Name Corrections Dictionary** -- case-insensitive find-and-replace of each
   transcript name with its corrected full name
2. **Domain Terms Dictionary** -- case-insensitive find-and-replace of each
   misheard term with its correct form

These are applied first and take absolute priority. Any name already corrected
by the static dictionary must NOT be further modified by subsequent resolution
steps.

### 6b. Calendar-anchored name resolution

**Requires:** Calendar data from Step 3. If unavailable, skip to 6c.

Build the **attendee circle** for this meeting from the calendar lookup. For
each unresolved name remaining after static corrections, attempt resolution
using three strategies in order:

#### Strategy A -- ASR Garbling (Fuzzy/Phonetic Matching)

Gemini's speech-to-text frequently misspells names. Apply fuzzy matching
(edit distance, phonetic similarity) between unresolved transcript names and
attendee full names from the calendar.

Examples:
- "Jonson" -> Alice Johnson (edit distance 1)
- "Martinz" -> Charlie Martinez (dropped letter)
- "Mitchel" -> Michelle Torres (phonetic confusion)

#### Strategy B -- Surname-Only References

In many cultures (Latin America, Southern Europe, East Asia, and others),
colleagues commonly refer to each other by surname only. Match each
single-word unresolved name against attendee last names.

Examples:
- "Johnson mentioned..." -> Alice Johnson
- "Martinez said..." -> Charlie Martinez

**Ambiguity rule:** If a surname matches multiple attendees (e.g., "Smith"
matches 3 people), do NOT auto-resolve. Leave as-is.

#### Strategy C -- Diminutive/Short Names

People commonly use diminutives or truncated first names. If a **Diminutive
Patterns** table is present in meeting-config.md, use it to match unresolved
names. Otherwise, fall back to matching the first 2-4 characters of attendee
first names.

Examples (from a PT-BR/ES configured table):
- "Mari" -> Mariana (first 4 chars, unique match)
- "Rafa" -> Rafael (first 4 chars, unique match)

Examples (from an English-configured table):
- "Al" -> Alice (first 2 chars, unique match)
- "Rob" -> Robert (first 3 chars, unique match)

**Ambiguity rule:** If a diminutive matches multiple attendees (e.g., "Chris"
matches both Christine and Christopher), leave as-is.

#### Confidence tiers and actions

| Confidence | Criteria | Action |
|------------|----------|--------|
| **High** | Exact surname match (unique among attendees), known diminutive (unique match), strong phonetic ASR match against a single attendee | Replace silently with full name |
| **Medium** | Extended circle match (person not in this meeting's attendees but in other recent meetings), weak phonetic match | Replace with bracket annotation: `Mari [Mariana Costa]` |
| **Low** | Multiple plausible matches, completely unknown person | Leave as-is, do not modify |

#### Resolution rules

- **Static dictionary priority:** If a name was already corrected by the static
  dictionary in 6a, do NOT further modify it under any circumstance.
- **Consistency:** Once a name is resolved (e.g., "Rafa" -> "Rafael Costa"),
  apply the same resolution to EVERY occurrence of that name throughout the
  entire document.

### 6c. Clarity improvement

Rewrite garbled Gemini sentences for clarity while preserving the original
meaning. Gemini transcripts frequently contain:

- Broken sentence fragments
- Duplicated phrases from ASR retries
- Missing punctuation and paragraph breaks

Rules:
- Preserve the speaker attribution structure
- Keep non-English content as-is (only fix name and term errors within it)
- Do not translate or summarize -- improve readability of the existing content
- Maintain the chronological flow of the conversation

### 6d. Structure preservation and YAML frontmatter

Add YAML frontmatter to the beginning of the transcript:

```yaml
---
meeting_name: "{Meeting Name}"
date: "YYYY-MM-DD"
attendees:
  - "Full Name 1"
  - "Full Name 2"
source: "https://docs.google.com/document/d/{DOC_ID}/edit"
fetched_at: "YYYY-MM-DDTHH:MM:SS"
enhanced: true
---
```

- `meeting_name`: from the email subject (Step 5a)
- `date`: parsed from the email subject
- `attendees`: from calendar data (Step 3) if available; omit field if not
- `source`: the Google Doc URL
- `fetched_at`: current timestamp
- `enhanced`: `true` for enhanced transcripts, `false` for raw inbox saves

Preserve the original transcript structure (headers, speaker labels, timestamps)
below the frontmatter.

### 6e. Shared-room speaker disambiguation

When multiple people join a Google Meet from one physical room (shared
camera/microphone), Gemini attributes all speech to a single speaker. This is
common in hybrid meetings.

#### Detection heuristics

Flag a transcript for shared-room review when ANY of these are true:

- A single speaker is attributed >80% of the dialogue
- Calendar shows significantly more attendees than distinct speakers in the
  transcript (e.g., 6 attendees but only 1-2 speakers)
- Dialogue content implies multiple people from the "same" speaker (e.g.,
  "I agree with what you said" attributed to the person who just spoke)

#### When detected

1. **Add a callout section** immediately after the frontmatter:

   ```markdown
   ## Speaker Attribution Note

   > **Note:** This meeting likely had multiple people sharing a single
   > microphone. Speaker attribution may be inaccurate.
   > Calendar attendees: Name1, Name2, Name3.
   ```

2. **Apply contextual inference** where possible:
   - Self-identification: "I'll take that as the PM" -> likely the PM
   - Direct address: "Bob, what do you think?" -> next utterance is likely Bob
   - Domain expertise shifts: pricing discussion -> likely the finance person
   - Turn-taking patterns: "I agree with you" implies a different speaker

3. **Annotate inferred speakers:**
   ```
   [likely Bob Jones] I think we should move forward with the migration.
   ```

4. **When inference is impossible**, leave the attribution as-is. The Speaker
   Attribution Note ensures the reader is aware.

This is best-effort. The goal is awareness and reasonable inference, not perfect
speaker diarization.

### 6f. Action items and decisions extraction

Add a structured section at the end of the enhanced transcript:

```markdown
## Action Items

| # | Owner | Action | Deadline | Context |
|---|-------|--------|----------|---------|
| 1 | Alice Johnson | Send updated pricing model to the team | By Friday | Discussed during pricing review |
| 2 | Bob Jones | Schedule follow-up with legal | Next week | Compliance flagged concerns |
| 3 | Team | Review migration checklist before next standup | -- | Agreed during planning section |

### Decisions Made

- **Approved:** Moving forward with Option B for migration
- **Deferred:** API versioning -- revisit next sprint
- **Rejected:** Switching to vendor X due to cost concerns
```

#### Rules for action items

- **Owner:** Use resolved full names from enhancement steps. Use "Team" if
  assigned to the group, "TBD" if owner is unclear.
- **Action:** Start with an imperative verb. Be specific enough that the action
  is understandable WITHOUT reading the full transcript.
- **Deadline:** Use explicit dates or relative timeframes from the transcript.
  Use "--" if no deadline was mentioned.
- **Context:** One-line reference to the meeting topic or discussion where this
  action was raised.
- **Deduplication:** If the same action is mentioned multiple times, keep only
  the most specific version.
- **Ordering:** Explicit deadlines first, then by urgency, then by order
  mentioned in the transcript.

#### Rules for decisions

- Categorize as **Approved**, **Deferred**, or **Rejected**
- Include enough context to understand the decision without reading the
  transcript
- If no decisions were made, omit the Decisions Made section entirely

---

## Step 7 -- Save File

Write each processed transcript to disk.

### Enhanced transcripts (auto-routed + user-approved inbox)

Save the full enhanced content including:
- YAML frontmatter (Step 6d)
- Speaker Attribution Note if applicable (Step 6e)
- Enhanced transcript body (Steps 6a-6c)
- Action Items and Decisions (Step 6f)

### Unenhanced inbox transcripts

Save with minimal frontmatter and the raw transcript:

```yaml
---
meeting_name: "{Meeting Name}"
date: "YYYY-MM-DD"
source: "https://docs.google.com/document/d/{DOC_ID}/edit"
fetched_at: "YYYY-MM-DDTHH:MM:SS"
enhanced: false
---
```

Followed by the raw transcript text without any modifications.

### File operations

- Use the `Write` tool to create the file at the determined path
- Run `mkdir -p` on the parent directory before writing to ensure it exists
- File paths come entirely from meeting-config.md routing rules -- no
  hardcoded paths

---

## Step 8 -- Continuous Learning

**Requires:** Calendar data from Step 3. If unavailable, skip this step.

After ALL meetings have been processed and saved, review the name resolutions
made during this run to detect patterns worth persisting.

### 8a. Compare resolutions against dictionary

For each name resolution made in Step 6b:
- Was this name already in the static dictionary? (Skip if yes)
- Was this a high-confidence resolution? (Only suggest high-confidence)
- Was this pattern seen in multiple meetings? (Higher priority if yes)

### 8b. Present new patterns

If any new high-confidence resolutions were made, present them:

```
### New Name Patterns Detected

| Transcript Name | Resolved To | Type | Confidence | Seen In |
|-----------------|-------------|------|------------|---------|
| Rob | Robert Martinez | Diminutive | High | 2 meetings |
| Jonson | Alice Johnson | ASR garble | High | 1 meeting |

Would you like to add these to your Name Corrections Dictionary?
Reply "yes" to add all, or specify numbers to add selectively.
```

### 8c. Update config

If the user confirms:
- Append new entries to the Name Corrections Dictionary section of
  meeting-config.md
- Read the existing file first, then use Edit to append to the dictionary table
- Never overwrite existing entries

---

## Step 9 -- Report Summary

After all processing is complete, display a summary table:

```
## Fetch Results

| Date | Meeting | Destination | Status |
|------|---------|-------------|--------|
| 2026-04-11 | Team Daily | team/standups/ | Enhanced |
| 2026-04-11 | 1:1 with Alice | 1-on-1s/alice/ | Enhanced |
| 2026-04-10 | Vendor Demo | _inbox/ | Saved (raw) |
| 2026-04-10 | All Hands | -- | Skipped (duplicate) |
| 2026-04-10 | Social Hour | -- | Ignored |

**Summary:** 2 new (enhanced), 1 inbox (raw), 1 skipped, 1 ignored
```

If any meetings were routed to `_inbox/`, add:

> Tip: Run `/triage-meetings` to review inbox items and create routing rules
> for next time.

---

## Error Handling

| Failure | Behavior |
|---------|----------|
| **Gmail search fails** | Stop execution. Report the error and suggest checking MCP authentication with `mcp__google-workspace__auth_refreshToken`. |
| **Single email fails** | Log the error for that email, continue processing remaining emails. Include in summary as "Error: {reason}". |
| **Google Doc 404** | Fall back to email body text. This happens ~10% of the time and is normal -- Gemini sometimes delays Doc creation or restricts access. |
| **File write fails** | Report the error for that file, continue processing remaining meetings. Include in summary as "Write failed: {reason}". |
| **Calendar MCP unavailable** | Skip Step 3 (calendar anchoring), Step 6b (calendar-based name resolution), and Step 8 (continuous learning). All other steps proceed normally using the static dictionary. |
| **Config parse error** | Report which section failed to parse and suggest running `/setup` to regenerate. |
