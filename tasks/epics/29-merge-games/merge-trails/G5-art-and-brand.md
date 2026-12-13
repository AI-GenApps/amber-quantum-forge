---
epic: 29-merge-games
task: G5-art-and-brand
status: art-done-brand-pending
commit_scope: merge-trails
depends_on: [merge-trails/G4]
estimate: L
owner: agent
---

# G5 — Art generation, review and integration, brand (Merge Trails)

## Goal

Generate, review and integrate the art with Codex `image-gen` first and OpenArt as the fallback (commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`), for every slot in
`.agents/games/merge-trails/assets-index.md` (app icon 1024 opaque, icon foreground transparent, splash 2732, key art 1600x1000, board backdrop 1290x2796, tile or piece set transparent,
daily medallion 512 transparent, store feature graphic 1024x500). No text, logos, watermarks or stock images; originality review against existing games. Convert with sharp, keep code-drawn fallbacks
for rejected slots, and confirm the final working name in `src/brand.ts` after the owner approval gate. Motif: a glossy green tile on a forest trail with a thin ice crack.

## Owned files

`apps-games/merge-trails/src/art/**`, `apps-games/merge-trails/src/brand.ts`, `apps-games/merge-trails/resources/**`, `apps-games/merge-trails/scripts/**`, `.agents/games/merge-trails/**`, `.agents/resources/2026-12-13/merge-games/merge-trails/**`

## Acceptance criteria

- Every art slot is generated or has a code-drawn fallback; rejected outputs are logged with the reason and the fallback generator (OpenArt) used.
- Images are converted with sharp to the sizes in `assets-index.md`, have the right alpha, and contain no text, logo or watermark.
- Art budget recorded; the brand name is read only from `src/brand.ts`.
- `bun run --filter '@web-games/merge-trails*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/merge-trails/{milestone}/`; `.agents/games/merge-trails/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/merge-trails/G5/`

## Result (workflow milestone G3, 2026-12-13)

All eight slots are generated with Codex and integrated; no OpenArt fallback was needed. Direction and rubric: `.agents/games/merge-trails/art-bible.md`;
per-slot generator, round, size and status: `.agents/games/merge-trails/assets-index.md`; review log and contact sheets: `.agents/resources/2026-12-13/merge-games/merge-trails/G3/`.
The brand name is unchanged (`src/brand.ts`) until the owner approval gate.
