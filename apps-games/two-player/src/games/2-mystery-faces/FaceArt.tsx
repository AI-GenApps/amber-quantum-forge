import type { Face } from "@web-games/two-player-core/games/2-mystery-faces";

const SKIN = ["#f6d3b3", "#e0a97c", "#b9774a", "#7a4a2b"] as const;
const HAIR: Readonly<Record<Face["hairColor"], string>> = {
  black: "#1e1a24",
  brown: "#6b4226",
  red: "#c4472b",
  blond: "#e8c062",
  grey: "#b4b7c4",
  none: "#3b2a20",
};
const IRIS: Readonly<Record<Face["eyes"], string>> = {
  blue: "#3d7be0",
  brown: "#5a3418",
  green: "#3a9e4f",
};
const HAT = ["#2ec4b6", "#ff6b57", "#8a6cff"] as const;
const INK = "#1b1630";

/** Hair behind and in front of the head: long hair falls past the chin, curly hair is a ring of curls. */
function Hair({ face }: { face: Face }) {
  const fill = HAIR[face.hairColor];
  switch (face.hairShape) {
    case "long":
      return (
        <g fill={fill} data-hair="long">
          <path d="M10 34C8 8 52 8 50 34L53 59L7 59Z" />
        </g>
      );
    case "curly":
      return (
        <g fill={fill} data-hair="curly">
          {[
            [13, 32],
            [15, 22],
            [23, 15],
            [33, 14],
            [42, 18],
            [47, 27],
            [46, 35],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="7.5" />
          ))}
        </g>
      );
    default:
      return null;
  }
}

/** The front fringe: a cap of hair over the top of the head (none for a bald face). */
function Fringe({ face }: { face: Face }) {
  if (face.hairShape === "bald") return null;
  const fill = HAIR[face.hairColor];
  if (face.hairShape === "curly") {
    return (
      <g fill={fill}>
        {[22, 30, 38].map((x) => (
          <circle key={x} cx={x} cy="20" r="6" />
        ))}
      </g>
    );
  }
  return (
    <path d="M12.5 34C11 11 49 11 47.5 34C44 26 40 21 30 21C20 21 16 26 12.5 34Z" fill={fill} />
  );
}

function Hat({ index }: { index: number }) {
  const fill = HAT[index % 3] as string;
  if (index % 3 === 0) {
    return (
      <g data-hat="cap">
        <path d="M13 26C13 6 47 6 47 26Z" fill={fill} />
        <path
          d="M11 26H55L53 29.5H11Z"
          fill={fill}
          stroke={INK}
          stroke-width="1"
          stroke-opacity="0.35"
        />
      </g>
    );
  }
  if (index % 3 === 1) {
    return (
      <g data-hat="beanie">
        <path d="M13 26C13 8 47 8 47 26Z" fill={fill} />
        <rect x="12" y="22" width="36" height="6" rx="3" fill="#fff" fill-opacity="0.55" />
        <circle cx="30" cy="6.5" r="4" fill={fill} />
      </g>
    );
  }
  return (
    <g data-hat="brim">
      <ellipse cx="30" cy="25" rx="26" ry="5" fill={fill} />
      <path d="M17 25C17 8 43 8 43 25Z" fill={fill} />
      <rect x="17" y="20" width="26" height="4" fill="#14162b" fill-opacity="0.35" />
    </g>
  );
}

export interface FaceArtProps {
  face: Face;
  /** The face's id: it picks the hat style and the glasses shape, so neighbours differ. */
  index: number;
  size: number;
  title?: string;
}

/** One original face, assembled from our own shapes in a 60 by 64 box. */
export function FaceArt({ face, index, size, title }: FaceArtProps) {
  const skin = SKIN[face.skin];
  const hair = HAIR[face.hairColor];
  const round = index % 2 === 0;
  return (
    <svg
      class="mf-face"
      viewBox="0 0 60 64"
      width={(size * 60) / 64}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : "true"}
    >
      <Hair face={face} />
      <circle cx="13.5" cy="38" r="3.6" fill={skin} />
      <circle cx="46.5" cy="38" r="3.6" fill={skin} />
      {face.earrings ? (
        <g fill="#ffd166" stroke="#b78a22" stroke-width="0.8">
          <circle cx="13.5" cy="44.5" r="2.4" />
          <circle cx="46.5" cy="44.5" r="2.4" />
        </g>
      ) : null}
      <ellipse cx="30" cy="36" rx="17" ry="20" fill={skin} />
      <Fringe face={face} />
      <g>
        {[23, 37].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="36" rx="4.2" ry="3.4" fill="#fff" />
            <circle cx={x} cy="36" r="2.4" fill={IRIS[face.eyes]} />
            <circle cx={x} cy="36" r="1.1" fill={INK} />
          </g>
        ))}
      </g>
      <path
        d="M30 38V43Q30 44.5 32 44.5"
        fill="none"
        stroke={INK}
        stroke-opacity="0.45"
        stroke-width="1.3"
        stroke-linecap="round"
      />
      {face.facialHair === "beard" ? (
        <path
          d="M14 42Q14 62 30 62Q46 62 46 42Q43 53 30 53Q17 53 14 42Z"
          fill={hair}
          data-beard="true"
        />
      ) : null}
      {face.facialHair !== "none" ? (
        <path
          d="M20 47Q25 42 30 45.5Q35 42 40 47Q35 49 30 47.5Q25 49 20 47Z"
          fill={hair}
          data-moustache="true"
        />
      ) : null}
      <path
        d="M25 52Q30 56 35 52"
        fill="none"
        stroke={INK}
        stroke-opacity="0.65"
        stroke-width="1.6"
        stroke-linecap="round"
      />
      {face.glasses ? (
        <g fill="none" stroke={INK} stroke-width="1.8" data-glasses={round ? "round" : "square"}>
          {round ? (
            <>
              <circle cx="23" cy="36" r="6.4" />
              <circle cx="37" cy="36" r="6.4" />
            </>
          ) : (
            <>
              <rect x="16.5" y="30.5" width="13" height="10" rx="2.5" />
              <rect x="30.5" y="30.5" width="13" height="10" rx="2.5" />
            </>
          )}
          <path d="M29.4 35.5H30.6M16.5 34.5L12 33M43.5 34.5L48 33" />
        </g>
      ) : null}
      {face.hat ? <Hat index={index} /> : null}
      {title ? <title>{title}</title> : null}
    </svg>
  );
}
