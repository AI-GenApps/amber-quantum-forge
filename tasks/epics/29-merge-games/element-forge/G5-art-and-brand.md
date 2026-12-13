---
epic: 29-merge-games
task: G5-art-and-brand
status: not-started
commit_scope: element-forge
depends_on: [element-forge/G4]
estimate: L
owner: agent
---

# G5 — Art generation, review and integration, brand (Element Forge)

## Goal

Generate, review and integrate the art with Codex `image-gen` first and OpenArt as the fallback (commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`), for every slot in
`.agents/games/element-forge/assets-index.md` (app icon 1024 opaque, icon foreground transparent, splash 2732, key art 1600x1000, board backdrop 1290x2796, tile or piece set transparent,
daily medallion 512 transparent, store feature graphic 1024x500). No text, logos, watermarks or stock images; originality review against existing games. Convert with sharp, keep code-drawn fallbacks
for rejected slots, and confirm the final working name in `src/brand.ts` after the owner approval gate. Motif: a glossy ember-orange tile with a small crystal facet.

## Owned files

`apps-games/element-forge/src/art/**`, `apps-games/element-forge/src/brand.ts`, `apps-games/element-forge/resources/**`, `apps-games/element-forge/scripts/**`, `.agents/games/element-forge/**`, `.agents/resources/2026-12-13/merge-games/element-forge/**`

## Acceptance criteria

- Every art slot is generated or has a code-drawn fallback; rejected outputs are logged with the reason and the fallback generator (OpenArt) used.
- Images are converted with sharp to the sizes in `assets-index.md`, have the right alpha, and contain no text, logo or watermark.
- Art budget recorded; the brand name is read only from `src/brand.ts`.
- `bun run --filter '@web-games/element-forge*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/element-forge/{milestone}/`; `.agents/games/element-forge/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/element-forge/G5/`
