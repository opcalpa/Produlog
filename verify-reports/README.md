# Verify reports — Cowork ↔ Claude Code handoff

Shared, file-based handoff between the two Claude "body parts" (the shared
brain is the filesystem, not any tool's private context).

**Flow (one round):**
1. Calle triggers Cowork (in the Produlog Claude Desktop project) with a concrete
   verification/review task — e.g. verifying a feature Claude Code can't test in
   its headless browser (client-side AI like @imgly cutout, visual QA), or a
   persona (Vanessa) product review.
2. Cowork runs it in a real browser and writes findings here as
   `cowork-YYYY-MM-DD-<topic>.md` — concrete, actionable bullets.
3. Next Claude Code session reads the latest report, fixes, and deploys.
4. Repeat.

**Report format** (keep it skimmable):
- What was tested + environment (URL, logged-in vs /demo)
- What worked / what didn't (with repro + timings)
- Console lines starting with `[studio]` or errors seen
- Verdict as Vanessa: does it look pro enough to publish / pay for?
- Screenshots if possible (link or describe)

No native scheduling exists across the two tools — each round is a ritual Calle
triggers; the human nudge between body parts happens through these files.
