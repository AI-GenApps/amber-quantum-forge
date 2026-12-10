---
epic: 25-web-chess
task: 06-art-integration
status: in-progress
commit_scope: chess
depends_on: [04, 05]
estimate: M
owner: agent
---

# Integrate reviewed art from the art inbox

## Goal

Integrate the generated art that passed the strict art review into the app, keeping the code-drawn
fallback for every slot that was rejected, skipped or not delivered. The board and Staunton pieces stay
code. Record every accepted file with its provenance and the review result.

## Context / Decisions

Read first: `content-plan.md` section 7 (the 13 slots, briefs and palette), `assets-index.md`, the
epic art notes, and the `lantern-loops` `src/art/` and its task 06 file as references. Key facts:

- The art inbox is `/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/` (read only). The orchestrator runs
  the configured image-generation subagent and the review rounds; this task only integrates what is
  accepted (a manifest in the inbox lists accepted files and their review notes). If `skipArt` is true
  or nothing is accepted, the task still completes: every slot keeps its fallback and the task records
  that in the evidence README.
- Budget: art in the web bundle <= 8 MB (WebP, portraits and medallion with alpha); `icon` and
  `feature-graphic` stay masters outside the web bundle (used by task 07 and the store).
- Never edit a generated image by hand beyond lossless resizing, cropping and WebP conversion; record
  the conversion commands.

## Implementation Checklist

- [x] Read the inbox manifest; copy each accepted PNG to a scratch folder, convert and resize to WebP (portraits 3:4 at most 960 px wide, backdrops 2:3 at most 1080 px wide, medallion at most 512 px) and place them in `apps-games/chess/src/art/files/<slot-id>.webp`; masters for `icon` and `feature-graphic` go to `apps-games/chess/resources/`.
- [x] Update `src/art/slots.ts` so each slot lists `file` when present and keeps its fallback otherwise; verify transparency on portraits and medallion with a header check in the test.
- [x] Wire backdrops per screen as in `content-plan.md` section 7, and the five portraits into the play-setup carousel, the game header and the result sheet; the medallion into the Daily screen and its tier overlays.
- [x] Write `.agents/resources/2026-12-10/web-games/chess/06/README.md`: per slot accepted or fallback, review round, file size, SHA-256, generator provider and model, conversion command.
- [x] Update `.agents/games/chess/assets-index.md` art table (status per slot) and `README.md` quick facts art line to the real numbers.
- [x] Delete scratch files.

Note: the art track delivered no accepted file (manifest is `[]`), so the first item was a no-op for conversion; masters and WebP files are absent and every slot keeps its fallback. Recorded in the evidence README.

## Files Touched

- `apps-games/chess/src/art/files/*.webp`, `src/art/slots.ts`, `apps-games/chess/resources/*` (masters)
- screens that use backdrops and portraits (small wiring edits)
- `apps-games/chess/test/{art,assets}.test.tsx`
- `.agents/games/chess/{assets-index,README}.md`
- `.agents/resources/2026-12-10/web-games/chess/06/README.md`

## Acceptance Criteria

- [x] Every slot has either an accepted file or a code-drawn fallback and renders in both cases (test mounts each screen with and without files).
- [x] Each shipped file exists, is valid WebP (magic bytes), matches the slot's aspect ratio within 2%, has an alpha channel where required, and its hash is recorded; total art size in the web bundle is at most 8 MB.
- [x] The five portraits share the same dimensions; the portrait carousel and result sheet use the right persona.
- [x] No generated image is committed under a path outside `src/art/files/`, `resources/` or the evidence folder; no file is larger than 2 MB.
- [x] The evidence README names every slot, its status and the review verdict; `assets-index.md` matches it.
- [x] All verification commands below pass.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bunx biome check apps-games/chess apps-games/chess-core
```

## Out of Scope

Generating or regenerating art, changing the art bible, drawing the board or pieces differently, Capacitor icons and splash generation (task 07), any visual QA by agents.

## Commit message

`feat(chess): integrate reviewed art and keep code-drawn fallbacks [25-web-chess/06]`
