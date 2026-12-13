import { MAX_TIER, WIN_TIER } from "@web-games/drop-fuse-core";

/** From a first spark to a supernova: the 12 tiers of the fuse ladder. */
export const TIER_NAMES: readonly string[] = [
  "Spark",
  "Ember",
  "Flicker",
  "Flame",
  "Blaze",
  "Flare",
  "Comet",
  "Meteor",
  "Nova",
  "Star",
  "Pulsar",
  "Supernova",
];

export const tierName = (tier: number): string => TIER_NAMES[tier - 1] ?? `Tier ${tier}`;

export const clampTier = (tier: number): number =>
  Math.min(MAX_TIER, Math.max(1, Math.round(tier)));

export { MAX_TIER, WIN_TIER };

const STAR_INNER = 0.4;
const STAR_OUTER = 0.46;

/** Number of spikes of a tier's star glyph: more spikes, higher tier. */
export const spikesOf = (tier: number): number => Math.min(tier + 2, 12);

/** SVG path (viewBox 0 0 100 100) of the starburst drawn behind a tile's number. */
export const glyphPath = (tier: number): string => {
  const spikes = spikesOf(tier);
  const points: string[] = [];
  for (let i = 0; i < spikes * 2; i += 1) {
    const radius = i % 2 === 0 ? STAR_OUTER : STAR_INNER;
    const angle = (Math.PI * i) / spikes - Math.PI / 2;
    points.push(
      `${(50 + 100 * radius * Math.cos(angle)).toFixed(1)},${(50 + 100 * radius * Math.sin(angle)).toFixed(1)}`,
    );
  }
  return `M${points.join("L")}Z`;
};
