# Drop & Fuse G3 art generation log (2026-12-13)

Work dir (outside the repo): `/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games/drop-fuse/` with `r1`, `r2`, `r3`
round folders (prompt, log, raw Codex output), `accepted/` (manifest + the accepted PNGs) and `art-bible.md`
(copy: `.agents/games/drop-fuse/art-bible.md`). Prompts used are in `prompts/`.

Generator: Codex `image-gen` (gpt-6-luna) for every accepted file. OpenArt was NOT used: Codex was accepted for all
nine slots within 3 rounds, and the executor-dezi MCP named in the dry-run README is not connected in this session
(`executor-w3dev` has no openart tools), so the fallback was also unavailable.

| Slot | Round 1 | Round 2 | Round 3 | Accepted |
|---|---|---|---|---|
| icon | accepted | | | codex r1 |
| icon-foreground (alpha) | rejected: chroma-key halo and speckle (`rejected/r1-icon-foreground.jpg`) | accepted (clean on light and dark) | | codex r2 |
| splash, splash-dark | accepted | | | codex r1 |
| key-art | rejected: five identical 10-tile columns, spreadsheet look, no focal point (`rejected/r1-keyart.jpg`) | accepted | | codex r2 |
| backdrop | accepted (calm centre, 852x1846) | | | codex r1 |
| tile-sheet (12 tiers, one sheet, sliced) | accepted | | | codex r1 |
| daily-medallion (alpha) | rejected: speckle and yellow fringe (`rejected/r1-medallion.jpg`) | rejected: yellow fringe on the rim (`rejected/r2-medallion.jpg`) | accepted: generated on a flat background, then cut to a disc in `scripts/post.ts` | codex r3 |
| feature-graphic | accepted | | | codex r1 |

Codex notes: in this session the Codex workspace is read-only, so a request to save `./name.png` fails; the
wrapper then prints no path (rc 1) or an unusable path. The raw generated PNG is still in `~/.codex/generated_images/<session>/`
(session id in the `.err` file) and was taken from there. Raw output sizes: 1254x1254 square, 1586x992, 1774x887, 852x1846.

Post-processing (all in `apps-games/drop-fuse/scripts`, deterministic): resize with lanczos3 (splash 1254 to 2732 is an
upscale of a deliberately low-detail image; backdrop 852 to 1290 likewise); tile sheet sliced into 12 tiles and cut to
rounded squares (radius 22%); medallion cut to a disc; adaptive-icon foreground scaled so the subject fills 60% of the
canvas (safe zone); feature graphic and key art cover-cropped to the slot aspect. `icon-background.png` is a flat
`#1F1236` square drawn in code (not generated art).
