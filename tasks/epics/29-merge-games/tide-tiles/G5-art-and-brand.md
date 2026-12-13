---
epic: 29-merge-games
task: G5-art-and-brand
status: art-built-awaiting-review
commit_scope: tide-tiles
depends_on: [tide-tiles/G4]
estimate: L
owner: agent
---

# G5 — Art generation, review and integration, brand (Tide Tiles)

## Goal

Generate, review and integrate the art with Codex `image-gen` first and OpenArt as the fallback (commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`), for every slot in
`.agents/games/tide-tiles/assets-index.md` (app icon 1024 opaque, icon foreground transparent, splash 2732, key art 1600x1000, board backdrop 1290x2796, tile or piece set transparent,
daily medallion 512 transparent, store feature graphic 1024x500). No text, logos, watermarks or stock images; originality review against existing games. Convert with sharp, keep code-drawn fallbacks
for rejected slots, and confirm the final working name in `src/brand.ts` after the owner approval gate. Motif: a glossy rounded tile with a small foam crest (see the art dry run: teal and coral).

## Owned files

`apps-games/tide-tiles/src/art/**`, `apps-games/tide-tiles/src/brand.ts`, `apps-games/tide-tiles/resources/**`, `apps-games/tide-tiles/scripts/**`, `.agents/games/tide-tiles/**`, `.agents/resources/2026-12-13/merge-games/tide-tiles/**`

## Acceptance criteria

- Every art slot is generated or has a code-drawn fallback; rejected outputs are logged with the reason and the fallback generator (OpenArt) used.
- Images are converted with sharp to the sizes in `assets-index.md`, have the right alpha, and contain no text, logo or watermark.
- Art budget recorded; the brand name is read only from `src/brand.ts`.
- `bun run --filter '@web-games/tide-tiles*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/tide-tiles/{milestone}/`; `.agents/games/tide-tiles/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/tide-tiles/G5/`

## Progress notes (workflow milestone G3, 2026-12-13)

Art is done for every slot: all accepted from Codex `image-gen` (OpenArt not needed); three slots took a second round. Per-slot generator, round, size and
status are in `.agents/games/tide-tiles/assets-index.md`; direction and rubric in `.agents/resources/2026-12-13/merge-games/tide-tiles/G3/generation/art-bible.md`;
`bun apps-games/tide-tiles/scripts/convert-art.ts` regenerates every shipped file from the accepted inbox. Still open in this task: confirming the final
brand name in `src/brand.ts` (waits for the owner approval gate).
