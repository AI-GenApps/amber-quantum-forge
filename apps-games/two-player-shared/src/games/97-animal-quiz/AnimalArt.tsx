import * as land from "./animalsLand";
import * as water from "./animalsWater";
import * as wild from "./animalsWild";
import type { Drawing } from "./drawKit";
import { text } from "./messages";

export type Habitat = "land" | "water" | "sky" | "snow";

/** Every animal of the roster by its name; a test checks the table covers all 24. */
export const DRAWINGS: Readonly<Record<string, Drawing>> = {
  fox: land.fox,
  wolf: land.wolf,
  bear: land.bear,
  rabbit: land.rabbit,
  mouse: land.mouse,
  cow: land.cow,
  horse: land.horse,
  sheep: land.sheep,
  elephant: wild.elephant,
  giraffe: wild.giraffe,
  zebra: wild.zebra,
  monkey: wild.monkey,
  bat: wild.bat,
  owl: wild.owl,
  eagle: wild.eagle,
  penguin: wild.penguin,
  dolphin: water.dolphin,
  shark: water.shark,
  goldfish: water.goldfish,
  frog: water.frog,
  snake: water.snake,
  crocodile: water.crocodile,
  tortoise: water.tortoise,
  duck: water.duck,
};

const HABITATS: Readonly<Record<string, Habitat>> = {
  wolf: "snow",
  penguin: "snow",
  bear: "snow",
  dolphin: "water",
  shark: "water",
  goldfish: "water",
  frog: "water",
  crocodile: "water",
  duck: "water",
  owl: "sky",
  eagle: "sky",
  bat: "sky",
};

export const habitatOf = (name: string): Habitat => HABITATS[name] ?? "land";

const TILE: Readonly<Record<Habitat, string>> = {
  land: "#A8D98E",
  water: "#7CC8E8",
  sky: "#A9D4F7",
  snow: "#E3EEF7",
};

export const tileColor = (name: string): string => TILE[habitatOf(name)];

/** The pale tile behind an animal: green land, blue water, open sky or snow. */
function HabitatTile({ kind }: { kind: Habitat }) {
  return (
    <g>
      <rect width={48} height={40} fill={TILE[kind]} />
      {kind === "land" ? <rect y={34} width={48} height={6} fill="#86C16F" /> : null}
      {kind === "water" ? (
        <path
          d="M0 35 Q6 32 12 35 T24 35 T36 35 T48 35 L48 40 L0 40 Z"
          fill="#5BB0D6"
          fill-opacity={0.7}
        />
      ) : null}
      {kind === "sky" ? (
        <g fill="#FFFFFF" fill-opacity={0.8}>
          <ellipse cx={8} cy={7} rx={7} ry={3} />
          <ellipse cx={42} cy={34} rx={8} ry={3} />
        </g>
      ) : null}
      {kind === "snow" ? (
        <g fill="#FFFFFF">
          <circle cx={6} cy={8} r={1.4} />
          <circle cx={42} cy={6} r={1.4} />
          <circle cx={44} cy={32} r={1.4} />
          <circle cx={4} cy={30} r={1.4} />
        </g>
      ) : null}
    </g>
  );
}

export interface AnimalArtProps {
  name: string;
  /** Pixel height; the width follows the 48 by 40 canvas. */
  height?: number;
  /** Draw the habitat tile behind the animal. */
  tile?: boolean;
  testId?: string;
}

/** The animal's name in the player's language; `name` is the roster's English id. */
export const animalName = (name: string): string =>
  (text.animals as Readonly<Record<string, string>>)[name] ?? name;

/** One animal drawn in code on its habitat tile. */
export function AnimalArt({ name, height = 40, tile = true, testId }: AnimalArtProps) {
  const draw = DRAWINGS[name];
  return (
    <svg
      class="aq-art"
      viewBox="0 0 48 40"
      width={(height * 48) / 40}
      height={height}
      role="img"
      aria-label={animalName(name)}
      data-animal={name}
      {...(testId ? { "data-testid": testId } : {})}
    >
      {tile ? <HabitatTile kind={habitatOf(name)} /> : null}
      {draw ? draw() : null}
    </svg>
  );
}
