import { ArtImage } from "../art/ArtImage";
import { TileFace } from "../board/Tile";

const SHOWCASE = [1, 2, 3, 5, 8, 10];

/** Key art slot; until the art lands, a row of tier tiles climbing the ladder. */
export function HomeHero() {
  return (
    <div class="df-hero" aria-hidden="true">
      <ArtImage slot="key-art" class="df-hero-art">
        {SHOWCASE.map((tier, index) => (
          <div
            key={tier}
            class="df-chip df-hero-tile"
            style={{
              "--bg": `var(--df-t${tier})`,
              "--fg": `var(--df-l${tier})`,
              "--i": index,
            }}
          >
            <TileFace tier={tier} />
          </div>
        ))}
      </ArtImage>
    </div>
  );
}
