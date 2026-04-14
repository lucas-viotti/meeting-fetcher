---
name: triage-meetings
description: |
  Route, discard, or enhance meetings sitting in the _inbox/ folder.
  Invoke with: "/triage-meetings"
argument-hint: ""
---

# Triage Meetings

You process meetings that landed in `_inbox/` because they didn't match any auto-route rule.

---

## Step 1 — Find Inbox Meetings

Glob `<meetings_base_path>/_inbox/*.md` to find all unrouted meetings.

If no files found, report "Inbox is empty — all meetings are routed." and stop.

---

## Step 2 — Present Options

For each inbox meeting, read the frontmatter and first 200 chars.

Present a numbered list:
```
Meetings in _inbox/:

1. Product Design Review — 2026-03-13 (enhanced: false)
2. Q1 Planning Offsite — 2026-03-14 (enhanced: true)
3. Ad-hoc Sync with External Partner — 2026-03-14 (enhanced: false)

Options for each:
  (r) route — move to a folder and create an auto-route rule
  (e) enhance — enhance in place (if not already enhanced)
  (d) discard — delete the file
  (i) ignore — add to ignore list (won't be fetched again)
  (s) skip — leave in inbox for now

Reply with numbers and actions (e.g., "1r, 2s, 3d") or "all skip"
```

---

## Step 3 — Execute Actions

### Route (r)
1. List existing meeting folders from base path
2. Ask which folder (or create new)
3. Suggest a routing pattern from the meeting name
4. Ask for filename convention (default: `YYYY_MM_DD.md`)
5. Update `meeting-config.md` with the new auto-route rule
6. Move the file to the target folder with correct filename
7. If not enhanced, offer to enhance now

### Enhance (e)
1. Read the full content
2. Apply enhancement rules from config (name corrections, domain terms, clarity)
3. Update frontmatter: `enhanced: true`
4. Write back to the same file

### Discard (d)
1. Delete the file
2. Confirm deletion

### Ignore (i)
1. Delete the file
2. Add the meeting name pattern to the ignore list in `meeting-config.md`
3. Report: "Added to ignore list. Future transcripts matching this pattern will be skipped."

### Skip (s)
1. Leave the file as-is

---

## Step 4 — Report

```
## Triage Results

| Meeting | Action | Details |
|---------|--------|---------|
| Product Design Review | Routed | → projects/design/ (new rule added) |
| Q1 Planning Offsite | Skipped | Still in _inbox/ |
| Ad-hoc Sync | Discarded | File deleted |

New routing rules: 1 added to meeting-config.md
```

---

## Tools

- `Read`, `Write`, `Glob`, `Bash` — file operations
