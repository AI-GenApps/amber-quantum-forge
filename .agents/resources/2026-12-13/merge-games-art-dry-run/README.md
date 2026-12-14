# Merge-games art pipeline dry run, 2026-12-13

Brief ("Tide Tiles", original IP): A = app icon 1024x1024, no text, glossy rounded tile with stylized wave, teal + coral, solid background. B = one glossy teal tile with a small foam crest, 1024x1024, transparent PNG. Prompts: `prompt-A-icon.txt`, `prompt-B-piece.txt` (OpenArt used the same wording, minus the pixel-size/alpha sentence, which became form fields).

## Results

| Item | Generator | File | Time | Real size | Alpha | On-brief | Polish | Store-icon as-is |
|---|---|---|---|---|---|---|---|---|
| A icon | Codex `image-gen` (gpt-6-luna) | `codex-A-icon.png` | 56 s | 1254x1254 | no | 5 | 5 | yes (after resize to 1024; flat-bg tile reads well at small size) |
| A icon | OpenArt gpt-image-2-5-sunburst | `openart-A-gptimage25sunburst-icon.png` | ~21 s | 1024x1024 | no | 3 | 4 | no: wave scene fills the tile, sunset/horizon is busy, tile is not glossy-solid; no coral tile |
| A icon | OpenArt byte-plus-seedream-5-5 | `openart-A-seedream55-icon.png` | ~25 s | 1024x1024 | no | 4 | 3 | borderline: coral frame + teal tile ok, but wave is generic and soft, drop shadow bleeds into bg |
| B piece | Codex `image-gen` (gpt-6-luna) | `codex-B-piece-final-1024-alpha.png` (Codex's own cleaned+resized file, written into the cwd, NOT the path the wrapper prints; raw first candidate: `codex-B-piece-first-candidate.png`) | ~9 min to final file, process never exited (killed at ~12 min) | 1024x1024 (final), 1254x1254 (raw) | YES, clean | 5 | 5 | n/a (not an icon) |
| B piece | OpenArt byte-plus-seedream-5-5, `background:"transparent"` | `openart-B-seedream55-piece-transparent.png` | ~28 s | 1024x1024 | YES (46% transparent) | 2 | 4 | n/a |

Credits: OpenArt balance was 22426 before. Listed prices per image: seedream-5-5 9, gpt-image-2-5-sunburst 10. The generation results did not report creditsCharged. Codex cost is subscription, not metered per image here.

Artifacts / glitches:
- codex A: none. No text, clean edges, original (generic wave, no known brand). Output is 1254x1254, not 1024.
- codex B: the raw first candidate (1254) has real alpha but stray speckle pixels and slight green fringe near the top/left (chroma-key removal artifacts). Codex then self-corrected: it wrote `tile-teal-foam.png` (1024x1024 RGBA, clean edges, no speckle) into the cwd, but kept regenerating (6 images, only the first had alpha) and the `codex exec` process never exited; killed at ~12 min. So the wrapper would have printed an opaque/last image path, not the good file. `codex-B-piece-last-candidate-opaque.png` is the final opaque attempt, kept as evidence of the loop.
- openart gpt sunburst A: scene is a landscape (wave + sun) inside the tile, not a "tile with a wave"; fine otherwise.
- openart seedream A: ok, slightly mushy detail.
- openart seedream B: wrong object. Rendered a 3D cube on a pedestal base with a huge foam cap, not a single flat glossy tile with a small crest. Alpha is clean (no fringe).

## Reproducible commands

Codex (`image-gen` is a node script at `~/.nvm/versions/node/v22.12.0/bin/image-gen`, NOT in `~/.local/bin`; it runs `codex exec --model gpt-6-luna --skip-git-repo-check "<prompt>\n\nRespond only with the full path of the generated image."` and prints the PNG path under `~/.codex/generated_images/<session>/`):

```bash
image-gen --prompt "$(cat prompt-A-icon.txt)"      # 56 s, printed the path, copied to codex-A-icon.png
image-gen --prompt "$(cat prompt-B-piece.txt)"     # ran >12 min, killed; grab the first image with hasAlpha from ~/.codex/generated_images/
```

OpenArt via executor-dezi MCP (account id `acc_cf88d6a5-6c12-4060-b489-b75690c5ae2c`), flow: `tools.openart.openart_model_list` -> `tools.openart.openart_model_form_get` -> `tools.openart.openart_generate_image` -> `tools.openart.openart_creation_wait` -> curl the `resources[0].url`.

```jsonc
// transparent piece (B)
{"path":"tools.openart.openart_generate_image","input":{"accountId":"acc_cf88d6a5-6c12-4060-b489-b75690c5ae2c","input":{"model":"byte-plus-seedream-5-5","mode":"text2image","params":{"prompt":"<prompt>","aspectRatio":"1:1","resolution":"1K","background":"transparent","imageCount":1}}}}
// opaque icon (A), sunburst
{"path":"tools.openart.openart_generate_image","input":{"accountId":"acc_cf88d6a5-6c12-4060-b489-b75690c5ae2c","input":{"model":"gpt-image-2-5-sunburst","mode":"text2image","params":{"prompt":"<prompt>","aspectRatio":"1:1","resolutionTier":"1k","quality":"medium","outputFormat":"png"}}}}
// wait
{"path":"tools.openart.openart_creation_wait","input":{"accountId":"acc_cf88d6a5-6c12-4060-b489-b75690c5ae2c","input":{"historyId":"<historyId>","timeoutSeconds":90}}}
```
History ids: seedream A `wjCKVa5uKr0agBO0nL7G`, seedream B `MwW1cHCqBJee2Imli2oF`, sunburst A `zC78FHxIIFyovF87PtnK`. No approval pause occurred.

## Recommendation

- Codex `image-gen` is the better art generator for hero assets (icons, tiles): best style/on-brief score, fits the existing epic-16 pipeline. Use it for icons and opaque art. Run it with a hard timeout (`timeout 240 image-gen --prompt ...`), and always resize outputs (1254 -> 1024) afterwards.
- For transparent pieces, Codex gives the best look but is slow and flaky (loops for 10+ min, wrapper may print the wrong file): run from a dedicated empty cwd, give an explicit output filename in the prompt ("save the final transparent 1024x1024 PNG as ./name.png and print that path"), apply a timeout, and check `sips -g hasAlpha`. Fallback: despeckle the raw alpha candidate with Pillow. If a quick, reliable transparent PNG is needed, OpenArt Seedream 5.5 with `background:"transparent"` is clean and fast (~25 s, 9 credits) but needs a tighter prompt ("flat front view, single rounded-square tile, no base, no pedestal, small foam crest").
- OpenArt is better for parallel batches (`openart_generate_image_batch`, 2-16 requests in one call) and exact 1024x1024 output.
