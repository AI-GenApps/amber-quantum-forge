---
epic: 28-web-solitaire
task: Art-generated-art
status: built
commit_scope: solitaire
depends_on: [M1-scaffold-and-plan]
estimate: M
owner: agent
---

# Art — Generated art, review and integration

## Goal

Produce and integrate the generated art with the Codex subagent, following
`.agents/games/solitaire/art-direction.md`. Generated art only for the app icon, card backs, table
backdrops, key art, variant tiles, daily medallion and the store feature graphic. Card faces, pips and
court cards stay code-drawn SVG. Every slot keeps a code-drawn fallback.

## Checklist

- Brief per slot from `art-direction.md` and the slot list in `assets-index.md`; prompts forbid text,
  logos, watermarks and any imitation of an existing solitaire product.
- Strict review per image (originality, legibility at 48 px for the icon, edge-safe card backs, no text,
  palette fit); rejected images are regenerated at most twice, then the slot stays `placeholder`.
- Accepted files as WebP in `apps-games/solitaire/src/art/files/` with a typed slot registry, lazy loading,
  and the code-drawn fallback used when a file is missing; masters for the icon and the feature graphic
  under `apps-games/solitaire/resources/` and the evidence folder.
- Provenance (prompt, model, date, reviewer, SHA-256) per file recorded in `assets-index.md`.

## Files owned

`apps-games/solitaire/src/art/**`, `apps-games/solitaire/resources/**` (masters), `apps-games/solitaire/test/art*`,
`.agents/games/solitaire/assets-index.md`, `.agents/resources/2026-12-13/solitaire/art/**`.

## Acceptance Criteria

- [ ] Every slot in `assets-index.md` is `shipped` or explicitly `placeholder` with a code-drawn fallback; none is left `planned`.
- [ ] No generated image contains text, a logo or a watermark (reviewer checklist per file under the evidence folder).
- [ ] No image comes from stock, downloads or an existing product's art; provenance is recorded for each file.
- [ ] The art loader falls back to the code-drawn version for any missing or failing file (test).
- [ ] Art total at most 8 MB (budget test); the icon reads clearly at 48 px (evidence image).
- [ ] The art review result and rejected attempts are logged in `.agents/resources/2026-12-13/solitaire/art/`.

## Verification Commands

```
bun run --filter '@web-games/solitaire' typecheck
bun run --filter '@web-games/solitaire' test
bun run --filter '@web-games/solitaire' build
```

## Out of Scope

Code-drawn card faces and suit glyphs (M3), native icon packaging (M6).

## Commit message

`feat(solitaire): generated art, review and code-drawn fallbacks [28-web-solitaire/Art]`
