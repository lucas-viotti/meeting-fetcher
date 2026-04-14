---
name: setup
description: First-run onboarding wizard for meeting-fetcher. Auto-discovers recurring meetings from your calendar, seeds a name corrections dictionary from sample transcripts, creates folder structure and routing config. Re-run to update config. Use when setting up meeting-fetcher for the first time or updating configuration.
---

# Meeting Fetcher Setup

Onboarding wizard that configures the meeting-fetcher plugin. Creates
`meeting-config.md` with routing rules, name corrections, and folder structure.
Re-run at any time to update configuration.

---

## Update Mode

Before starting, check whether `meeting-config.md` already exists at the user's
base path.

**If the file exists, enter update mode:**

1. Read the existing `meeting-config.md` and summarize:
   - Number of auto-route rules
   - Number of name corrections in the dictionary
   - Number of domain terms
   - Number of ignore-list entries
2. Present an update menu:
   - **Routing rules** -- add, edit, or remove individual route entries
   - **Name dictionary** -- re-seed from recent transcripts, merging new findings
     with existing entries (never drop confirmed corrections)
   - **Automation** -- change schedule or switch between `/schedule`, `/loop`, and
     external scheduler
   - **Full re-scan** -- re-run calendar discovery but show only NEW meetings that
     do not already appear in routing rules; existing rules are preserved
3. For **re-scan**: filter out any meeting name that already matches an existing
   routing rule pattern. Present only net-new discoveries.
4. For **dictionary re-seed**: run the seeding pipeline (Step 5 below), then merge
   results -- keep all existing confirmed entries, add new ones, flag conflicts.
5. **Never overwrite** the config wholesale. Only append new entries or modify the
   specific section the user selected.

If the file does NOT exist, proceed with first-time setup below.

---

## Step 1 -- Identity & Prerequisites

### 1a. Identify the user

Call `mcp__google-workspace__people_getMe` to retrieve the user's display name
and email address. Greet them by name.

### 1b. Check MCP availability

Verify the following MCP tools are reachable by attempting a lightweight call to
each:

| MCP Tool | Required | Purpose |
|----------|----------|---------|
| `mcp__google-workspace__gmail_search` | **Required** | Fetch Gemini transcript emails |
| `mcp__google-workspace__gmail_get` | **Required** | Read email body / extract Doc link |
| `mcp__google-workspace__docs_getText` | **Required** | Read Google Doc transcript content |
| `mcp__google-workspace__docs_extractIdFromUrl` | **Required** | Parse Doc ID from URL |
| `mcp__google-workspace__calendar_listEvents` | Recommended | Calendar pattern discovery (Step 3) |
| `mcp__google-workspace__people_getMe` | Recommended | User identity |

If a **required** tool is unavailable, stop and display a clear error:

> **Missing required MCP: Google Workspace**
>
> The meeting-fetcher plugin needs the Google Workspace MCP server for Gmail and
> Docs access. Please enable it in your Claude Code settings and re-run `/setup`.

If the **Calendar** MCP is unavailable, warn that Step 3 (calendar discovery) and
Step 5 (dictionary seeding with attendee anchoring) will be skipped, but manual
configuration is still possible.

---

## Step 2 -- Choose Base Path

Ask the user where they want meeting transcripts stored.

- **Default:** `~/meetings/`
- The user can provide any absolute path or `~`-relative path
- Store the chosen value as `{base_path}` -- all subsequent paths are relative to it
- Validate the path is writable (attempt to create it if it does not exist)

Example prompt:

> Where should meeting transcripts be stored?
> Default: `~/meetings/` (press Enter to accept)

---

## Step 3 -- Calendar Pattern Discovery

**Requires:** `mcp__google-workspace__calendar_listEvents`

If Calendar MCP is unavailable, skip to Step 4 and let the user define rules
manually.

### 3a. Fetch recent events

Query the calendar for the past 30 days:

```
mcp__google-workspace__calendar_listEvents
  calendarId: "primary"
  timeMin: <30 days ago, ISO 8601>
  timeMax: <now, ISO 8601>
  maxResults: 250
  singleEvents: true
```

### 3b. Match against keyword patterns

Classify each event using case-insensitive, accent-insensitive matching against
these multilingual keyword tables:

| Category | EN Keywords | PT-BR Keywords | ES Keywords |
|----------|-------------|----------------|-------------|
| **1:1** | "1:1", "1-on-1", 2-person event, "{Name}/{Name}" | -- | -- |
| **Standup** | standup, daily, DSU | daily, diario | daily, sincro diaria |
| **Retro** | retro, retrospective | retrospectiva | retrospectiva |
| **Planning** | planning, sprint planning, refinement | planejamento, refinamento | planificacion |
| **Health** | health check, team health, pulse | saude do time | salud del equipo |
| **Sync** | sync, weekly, bi-weekly, checkpoint | sincronizacao, alinhamento | sincro, alineacion |
| **Leadership** | leadership, critical path, program update | lideranca, caminho critico | liderazgo |
| **Forum** | forum, guild, tech talk, office hours | forum, guilda | foro, gremio |

**1:1 detection rules:**
- Exactly 2 attendees AND the event is recurring, OR
- Event name contains "/" separating two names (e.g., "Alice / Bob"), OR
- Event name contains "1:1" or "1-on-1"

**Important:** Match by naming patterns, NOT by recurrence count. A monthly
leadership forum that appeared only once in the 30-day window should still match
the "Leadership" or "Forum" category by its name.

### 3c. Deduplicate

Group recurring instances of the same meeting into a single entry. Track:
- Meeting name
- Matched category
- Frequency (daily / weekly / biweekly / monthly / irregular)
- Typical attendee count
- Last occurrence date

---

## Step 4 -- Present & Confirm Routing Rules

### 4a. Display discovered meetings

Show meetings grouped by category in tables:

```
### 1:1s (3 discovered)

| Meeting Name      | Frequency | Last Seen  | Folder                          |
|-------------------|-----------|------------|---------------------------------|
| Alice / Bob       | Weekly    | 2026-04-11 | {base_path}/1-on-1s/alice/      |
| Charlie <> You    | Biweekly  | 2026-04-09 | {base_path}/1-on-1s/charlie/    |
| 1:1 Dana          | Weekly    | 2026-04-10 | {base_path}/1-on-1s/dana/       |

### Team Ceremonies (2 discovered)

| Meeting Name      | Frequency | Last Seen  | Folder                          |
|-------------------|-----------|------------|---------------------------------|
| Team Daily        | Daily     | 2026-04-12 | {base_path}/team/standups/      |
| Sprint Retro      | Biweekly  | 2026-04-08 | {base_path}/team/retros/        |
```

### 4b. User actions

Allow the user to:
- **Confirm all** -- accept the discovered rules as-is
- **Edit** -- change the folder path or file naming for specific meetings
- **Re-categorize** -- move a meeting to a different category
- **Remove** -- exclude a meeting from routing (it will land in `_inbox/`)
- **Add manual patterns** -- define rules for meetings not discovered by calendar

### 4c. Show unmatched meetings

List events that did not match any category. These will route to `_inbox/` by
default. Ask if the user wants to create rules for any of them.

### 4d. Default folder structure

The routing rules map to this folder tree:

```
{base_path}/
+-- 1-on-1s/{person-name}/          # YYYY_MM_DD.md
+-- team/standups/                   # YYYY_MM_DD.md
+-- team/retros/
+-- team/planning/
+-- team/health-checks/
+-- team/syncs/
+-- projects/{project-name}/
|   +-- {workstream}/
+-- leadership/
+-- forums/
+-- _inbox/
```

Only create folders that have at least one routing rule. Always create `_inbox/`.

---

## Step 5 -- Dictionary Seeding (Calendar Anchoring)

**Requires:** Calendar MCP (for attendee lists). If Calendar is unavailable, create
an empty Name Corrections Dictionary and let the user populate it manually.

This is the key intelligence step. Gemini transcripts use ASR (automatic speech
recognition) which frequently garbles names. This step seeds a correction
dictionary by cross-referencing transcript names against known calendar attendees.

### 5a. Select sample meetings

Pick 3-5 diverse meetings from the confirmed routing rules in Step 4. Prefer
meetings with different attendee groups to maximize name coverage. Prioritize:
- At least one 1:1
- At least one team ceremony (standup, retro, planning)
- At least one larger meeting (sync, leadership, forum)

### 5b. Fetch transcripts for each sample

For each selected meeting:

1. **Find the Gemini email:** Search Gmail for the most recent transcript:
   ```
   mcp__google-workspace__gmail_search
     query: "from:gemini-notes@google.com subject:\"<meeting name>\""
     maxResults: 1
   ```

2. **Get the email body:** Extract the Google Doc link:
   ```
   mcp__google-workspace__gmail_get
     messageId: <from search result>
     format: "full"
   ```

3. **Extract the Doc ID:**
   ```
   mcp__google-workspace__docs_extractIdFromUrl
     url: <doc link from email body>
   ```

4. **Read the transcript:**
   ```
   mcp__google-workspace__docs_getText
     documentId: <extracted doc ID>
   ```

### 5c. Get calendar attendees for the same meeting

Query the calendar event for the same date to get the attendee list with full
names and email addresses. This provides the ground truth for name matching.

### 5d. Compare transcript names against attendees

Extract all speaker names from the transcript (Gemini format: "**Speaker Name**
said..." or similar patterns). Compare each transcript name against the attendee
list using THREE strategies:

#### Strategy A -- ASR Garbling (Fuzzy/Phonetic Matching)

Gemini's speech-to-text frequently misspells names. Apply fuzzy string matching
(edit distance, phonetic similarity) between transcript names and attendee full
names.

Examples:
- "Jonson" --> Alice Johnson (edit distance 1, missing letter)
- "Martinz" --> Charlie Martinez (phonetic similarity)
- "Mitchel" --> Michelle Torres (phonetic confusion)

Confidence: **High** if edit distance <= 2 and only one attendee matches;
**Medium** if 2-3 edit distance; **Low** if multiple attendees are close matches.

#### Strategy B -- Surname-Only References

In many cultures (Latin America, Southern Europe, East Asia, and others),
colleagues commonly address each other by surname. Match each single-word
transcript name against attendee last names.

Examples:
- "Johnson mentioned..." --> Alice Johnson
- "Martinez said..." --> Charlie Martinez

**Ambiguity rule:** If a surname like "Smith" matches 3+ attendees, mark as
ambiguous and flag for manual resolution. Only auto-resolve when exactly one
attendee has that surname.

Confidence: **High** if unique surname match; **Ambiguous** if multiple matches.

#### Strategy C -- Diminutive/Short Names

People commonly use diminutives or truncated first names. This is especially
prevalent in Portuguese, Spanish, and many other languages. Match transcript names
against first-name truncations of attendees (first 2-4 characters).

Common patterns:

| Diminutive | Full Name(s) | Pattern |
|-----------|--------------|---------|
| Mari | Mariana | First 4 chars |
| Rafa | Rafael, Rafaela | First 4 chars |
| Gui | Guilherme | First 3 chars |
| Cris | Cristina, Cristiano | First 4 chars |
| Gabi | Gabriela, Gabriel | First 4 chars |
| Thi | Thiago | First 3 chars |
| Al | Alice, Alexander | First 2 chars |
| Rob | Robert, Robin | First 3 chars |
| Chris | Christine, Christopher | First 5 chars |
| Dan | Daniel, Daniela | First 3 chars |
| Sam | Samuel, Samantha | First 3 chars |
| Kat | Katherine, Katya | First 3 chars |

**2-char prefix rule:** Only match if exactly ONE attendee has a first name
starting with that prefix. If "Al" could be Alice or Alexander, mark as ambiguous.

Confidence: **High** if unique match with 3+ char prefix; **Medium** if unique
match with 2-char prefix; **Ambiguous** if multiple attendees match.

### 5e. Present discovered mappings

Show all findings with confidence levels and match type:

```
### Name Corrections Dictionary (seeded from 4 meetings)

| Transcript Name | Corrected To     | Type       | Confidence | Source Meeting     |
|-----------------|------------------|------------|------------|--------------------|
| Jonson          | Alice Johnson    | ASR garble | High       | Team Daily         |
| Martinz         | Charlie Martinez | ASR garble | High       | Sprint Retro       |
| Martinez        | Charlie Martinez | Surname    | High       | 1:1 with Charlie   |
| Rob             | Robert Kim       | Diminutive | High       | Sprint Planning    |
| Al              | Alice Johnson    | Diminutive | Medium     | Team Daily         |
| Smith           | ???              | Surname    | Ambiguous  | Sprint Retro       |

> Ambiguous: "Smith" matches Dana Smith and Tom Smith.
> Add a comment in the dictionary -- you can resolve manually later.
```

### 5f. User confirmation

- User reviews and confirms each mapping
- Confirmed entries go into the Name Corrections Dictionary
- Ambiguous entries are added as comments for manual resolution
- User can add manual corrections at this point

---

## Step 6 -- Write Config & Create Folders

### 6a. Generate meeting-config.md

Write the config file to `{base_path}/meeting-config.md` with ALL of the
following sections:

```markdown
# Meeting Fetcher Configuration

## Gmail Source

- **Query:** `from:gemini-notes@google.com`
- **Subject format:** Meeting name appears in subject line
- **Doc link pattern:** Google Docs URL in email body

## Schedule

- **Primary:** Daily at 09:30 local time (weekdays)
- **Lookback windows:**
  - Monday: 74 hours (covers Friday afternoon + weekend)
  - Tuesday-Friday: 26 hours (previous day + 2h buffer)
  - Saturday-Sunday: 26 hours
- **Buffer:** 2 hours overlap to catch late-arriving transcripts

## Auto-Route Rules

### 1:1s

| Pattern | Folder | File Format |
|---------|--------|-------------|
| <from Step 4> | <from Step 4> | YYYY_MM_DD.md |

### Team Ceremonies

| Pattern | Folder | File Format |
|---------|--------|-------------|
| <from Step 4> | <from Step 4> | YYYY_MM_DD.md |

<!-- Repeat for each category with rules -->

## Name Corrections Dictionary

| Transcript Name | Corrected To | Notes |
|-----------------|--------------|-------|
| <from Step 5>   | <from Step 5> | <match type and confidence> |
<!-- Ambiguous: "Smith" matches Dana Smith, Tom Smith -->

## Domain Terms Dictionary

Correct frequently misheard domain-specific terms.

| Heard As | Corrected To | Context |
|----------|--------------|---------|
| kay are | QR (code) | Gemini often spells out abbreviations phonetically |
| dee bee | DB (database) | Common ASR expansion of acronyms |
| eye pee eye | API | Three-letter acronyms are frequently expanded |

## Enhancement Instructions

When processing a transcript, apply these enhancements in order:

1. **Name corrections** -- Replace transcript names using the dictionary above
2. **Domain terms** -- Replace misheard domain terms using the dictionary above
3. **Speaker labels** -- Normalize speaker labels to "**Full Name**" format
4. **Timestamps** -- Preserve any timestamps from the original transcript
5. **Action items** -- Extract and list action items at the end of the document
6. **Decisions** -- Extract and list decisions at the end of the document

## Ignore List

Meetings to never fetch or route (by subject pattern):

| Pattern | Reason |
|---------|--------|
| | |

## Diminutive Patterns (Optional)

Short name patterns for automatic name resolution. Customize for your team's
languages and naming conventions.

| Short Name | Full Name | Language |
|------------|-----------|----------|
| | | |

## Name Resolution Sources (Optional)

Additional sources for resolving unknown names in future transcripts:

- Calendar attendees for the meeting date
- Previous transcripts from the same recurring meeting
```

### 6b. Create folder structure

Create only the folders that have at least one routing rule from Step 4. Always
create `_inbox/`:

```bash
mkdir -p {base_path}/_inbox
# Plus each folder referenced in the routing rules
```

---

## Step 7 -- Automation Recommendation

Present options for automated fetching, in order of recommendation:

### Option A: `/schedule` (Recommended)

Uses Claude Code's built-in scheduler for fire-and-forget daily execution:

```
/schedule create --name "morning-meeting-fetch" --cron "30 9 * * 1-5" --command "/fetch-meetings"
```

- Runs every weekday at 9:30 AM
- No active session required
- Results appear in scheduled task history

### Option B: `/loop` (In-Session)

Runs periodically within the current Claude Code session:

```
/loop 4h /fetch-meetings
```

- Fetches every 4 hours while the session is active
- Good for catch-up days or active meeting weeks
- Stops when the session ends

### Option C: External Scheduler

For users who prefer external automation, set up a cron job or CI/CD task:

```bash
# Example crontab entry (weekdays at 9:30 AM)
30 9 * * 1-5 cd ~/meetings && claude -p "/fetch-meetings"
```

Walk the user through whichever option they choose. If they are unsure, recommend
Option A.

---

## Step 8 -- Optional First Run

After setup is complete, offer to test the configuration:

> Setup complete! Want to do a test run?
>
> I can run `/fetch-meetings --last-7d` to fetch the past week's transcripts and
> verify your routing rules work correctly.

If the user accepts, invoke the fetch-meetings skill with the `--last-7d` flag.
Review the results together and adjust any routing rules or dictionary entries as
needed.

---

## Error Handling

- **MCP authentication failures:** Guide the user to re-authenticate with
  `mcp__google-workspace__auth_refreshToken` and retry
- **No calendar events found:** Suggest expanding the lookback window or checking
  that the correct calendar is selected
- **No Gemini emails found:** Confirm that Gemini note-taking is enabled in the
  user's Google Meet settings
- **Empty transcripts:** Flag and skip -- some meetings may have Gemini enabled
  but produce no useful content
- **Config write failures:** Check path permissions and suggest an alternative
  base path
