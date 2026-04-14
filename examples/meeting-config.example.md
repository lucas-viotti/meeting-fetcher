# Meeting Fetch Configuration

## Gmail Source

- **Query:** `from:gemini-notes@google.com`
- **Subject format:** `Notes: "{Meeting Name}" {Mon DD, YYYY}`
- **Google Doc link:** Extracted from email HTML (raw format), pattern: `docs.google.com/document/d/{DOC_ID}/edit`

## Schedule

- **Cron:** Daily at 9:30 AM (adjust to your timezone)
- **Lookback:** 24h (Tue-Fri), 72h (Monday) — with 2h overlap buffer
- **Base path:** `~/meetings`

---

## Auto-Route Rules

Meeting name patterns are matched case-insensitively. First match wins.

### 1-on-1s

| Pattern | Folder | Filename |
| --- | --- | --- |
| `Alice / Bob` OR `Bob / Alice` OR `Weekly 1:1 - Alice / Bob` | `1-on-1s/alice-chen/` | `YYYY_MM_DD.md` |
| `Bob / Carol` OR `Carol / Bob` | `1-on-1s/carol-davis/` | `YYYY_MM_DD.md` |

### Team Ceremonies

| Pattern | Folder | Filename |
| --- | --- | --- |
| `Daily Standup` OR `Morning Standup` | `team/standups/` | `YYYY_MM_DD.md` |
| `Sprint Planning` OR `[Planning]` | `team/planning/` | `YYYY_MM_DD.md` |
| `Retro` OR `Sprint Retrospective` OR `Quarterly Retro` | `team/retros/` | `YYYY_MM_DD.md` |
| `Team Health Check` | `team/health-checks/` | `YYYY_MM_DD.md` |

### Team Syncs

| Pattern | Folder | Filename |
| --- | --- | --- |
| `Leadership Sync` OR `Bi-weekly Leadership` | `team/syncs/` | `YYYY_MM_DD_leadership.md` |
| `Tech Leads` OR `Engineering Leads` | `team/syncs/` | `YYYY_MM_DD_leads.md` |
| `Program Updates` OR `Weekly Program` | `team/syncs/` | `YYYY_MM_DD_program_updates.md` |
| `QPR` OR `Execution Review` | `team/syncs/` | `YYYY_MM_DD_qpr.md` |

### Leadership

| Pattern | Folder | Filename |
| --- | --- | --- |
| `Critical Path` OR `Risk Review` | `leadership/` | `YYYY_MM_DD.md` |
| `Launch Plan` OR `Go/No-Go` | `leadership/` | `YYYY_MM_DD.md` |

### Projects

| Pattern | Folder | Filename |
| --- | --- | --- |
| `API Migration` OR `API.*v2` | `projects/api-migration/` | `YYYY_MM_DD.md` |
| `Platform Redesign` OR `Design Review` | `projects/platform-redesign/` | `YYYY_MM_DD.md` |
| `Payment.*allocation` OR `Payment.*refund` | `projects/payments/` | `YYYY_MM_DD.md` |
| `Security Review` OR `Compliance` | `projects/security/` | `YYYY_MM_DD.md` |

### Forums

| Pattern | Folder | Filename |
| --- | --- | --- |
| `AI Office Hours` OR `ML Guild` | `forums/` | `YYYY_MM_DD.md` |
| `Technical Decisions Forum` OR `Architecture Review` | `forums/` | `YYYY_MM_DD.md` |

---

## Ignore List

Meetings matching these patterns are silently skipped (never fetched, never sent to inbox).

| Pattern | Reason |
| --- | --- |
| `All Hands Presentation` | Recorded separately, no transcript value |
| `Social Hour` OR `Coffee Chat` | No work content |

---

## Enhancement Rules

### Name Corrections Dictionary

| Heard As | Corrected To | Notes |
|----------|--------------|-------|
| Alise | Alice Johnson | Common ASR garble |
| Charli | Charlie Martinez | Dropped 'e' |
| Bobb | Bob Kim | Doubled consonant |
| Martinez | Charlie Martinez | Surname-only reference |
| Park | Dana Park | Surname-only reference |

### Domain Terms Dictionary

| Heard As | Corrected To | Notes |
|----------|--------------|-------|
| kay are | QR (code) | Phonetic expansion |
| dee bee | DB (database) | Acronym expansion |
| S3 bucket, s three bucket | S3 bucket | Cloud storage |
| eye pee eye | API | Three-letter acronyms are frequently expanded |
| CI CD, cicd | CI/CD | Common ASR separation |
| k8s, kubernetes | Kubernetes | Container orchestration |
| SLA, sla | SLA (Service Level Agreement) | Acronym normalization |

### Enhancement Instructions

1. **Name corrections** -- Replace transcript names using the dictionary above
2. **Domain terms** -- Replace misheard domain terms using the dictionary above
3. **Speaker labels** -- Normalize speaker labels to "**Full Name**" format
4. **Timestamps** -- Preserve any timestamps from the original transcript
5. **Action items** -- Extract and list action items at the end of the document
6. **Decisions** -- Extract and list decisions at the end of the document

---

## Diminutive Patterns (Optional)

Short name patterns for automatic name resolution (Strategy C). Customize this
table for your team's languages and naming conventions. The `/fetch-meetings`
skill reads this table during enhancement to resolve truncated first names.

### PT-BR / ES Examples

| Short Name | Full Name | Pattern |
|------------|-----------|---------|
| Mari | Mariana | First 4 chars |
| Rafa | Rafael, Rafaela | First 4 chars |
| Gui | Guilherme | First 3 chars |
| Cris | Cristina, Cristiano | First 4 chars |
| Gabi | Gabriela, Gabriel | First 4 chars |
| Thi | Thiago | First 3 chars |
| Isa | Isabella | First 3 chars |
| Edu | Eduardo | First 3 chars |
| Bru | Bruna, Bruno | First 3 chars |
| Fla | Flavia, Flavio | First 3 chars |
| Rod | Rodrigo | First 3 chars |

### EN Examples

| Short Name | Full Name | Pattern |
|------------|-----------|---------|
| Al | Alice, Alexander | First 2 chars |
| Rob | Robert, Robin | First 3 chars |
| Chris | Christine, Christopher | First 5 chars |
| Dan | Daniel, Daniela | First 3 chars |
| Sam | Samuel, Samantha | First 3 chars |
| Kat | Katherine, Katya | First 3 chars |
| Mike | Michael, Michelle | First 4 chars |

---

## Name Resolution Sources (Optional)

<!-- Uncomment and configure if you have a team directory for attendee-aware name resolution -->
<!-- - **Team directory:** ~/path/to/team-directory.md -->
<!-- - **People directory:** ~/path/to/People/*.md -->

Additional sources for resolving unknown names in future transcripts:

- Calendar attendees for the meeting date
- Previous transcripts from the same recurring meeting

---

## Inbox

Uncategorized meetings are saved to `_inbox/` with their original meeting name as filename.
Run `/triage-meetings` to route or discard them.
