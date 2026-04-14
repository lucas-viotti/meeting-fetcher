# Extraction Patterns

Rules for extracting structured information from meeting transcripts.

## Signal Classification

### High-Signal (always extract)

| Pattern | Event Subtype | Examples |
|---------|--------------|----------|
| Explicit decision language | decision | "we decided", "agreed to", "the call is", "going with" |
| Shipped / delivered / launched | milestone | "shipped", "merged to prod", "went live", "released" |
| Blocked / waiting / stuck | blocker | "blocked by", "can't proceed until", "waiting on", "dependency on" |
| Promised deliverable with timeline | commitment | "I'll have X by Friday", "committed to delivering", "will send by EOD" |
| New insight or finding | discovery | "turns out", "we found that", "the data shows", "interesting — " |
| Identified risk | risk | "risk of", "concerned about", "if X happens then Y", "might break" |

### Medium-Signal (extract as task suggestions)

| Pattern | Action |
|---------|--------|
| Action language directed at user | Task suggestion: "I need to", "TODO", "follow up on", "circle back" |
| Delegated work | Task suggestion: "Can you", "please handle", "assigned to" |
| Open question requiring research | Task suggestion: "need to figure out", "investigate", "look into" |

### Low-Signal (skip)

| Pattern | Why Skip |
|---------|----------|
| Status updates with no new info | "still working on X" (no state change) |
| Social/greeting messages | "hey!", "thanks!", "sounds good" |
| Bot notifications without action | CI passed, deploy succeeded (unless it unblocks something) |
| Calendar acceptances | No information content |

## Attribution Rules

- **Always preserve who said what.** "Alice proposed X" and "Bob decided Y" are distinct signals.
- **Never merge distinct voices.** "The team agreed" is only valid if unanimous agreement is explicit.
- **Use exact verbs from source.** "Discussed" is not "decided". "Mentioned" is not "committed to". "Raised a concern" is not "blocked".
- **Distinguish proposal from decision.** "I think we should" = proposal. "We're going with" = decision.

## Deduplication Rules

- **Same event, multiple sources**: If a decision appears in both a chat thread and a meeting transcript, keep the richer version. Reference the other source.
- **Progressive refinement**: A blocker mentioned Monday that was resolved Wednesday = update the existing entry, don't create a second one.
- **Title similarity threshold**: If two items share >80% of significant words and are within 3 days, they're likely duplicates.

## Commitment Tracking

Commitments require three components to be actionable:
1. **Who** — the person who committed (not "someone will")
2. **What** — specific deliverable (not "look into it")
3. **When** — deadline, even if approximate ("by end of sprint", "next week")

If any component is missing, extract as a discovery or task suggestion instead.
