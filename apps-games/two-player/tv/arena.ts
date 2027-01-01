import type { PictureFrame, StreamGame } from "@repo/duo-protocol/stream";
import { fill } from "../../two-player-shared/src/i18n";
import { tvText } from "../../two-player-shared/src/messages/tv";

const lanes = new Set<StreamGame>(["cup-toss", "block-hop", "stampede", "flow-hoops", "wheelie"]);
export const across = new Set<StreamGame>([
  "splat-race",
  "flick-soccer",
  "sling-puck",
  "tank-duel",
  "shield-fleet",
  "brick-rally",
  "table-tennis",
  "pinball-duel",
  "star-catcher",
  "beach-ball",
  "hoops-duel",
  "blade-toss",
  "ice-waddle",
  "frog-flies",
  "beetle-ball",
  "crown-chase",
  "cop-and-robber",
  "crab-volley",
  "rag-kick",
  "cracking-ice",
  "bumper-arena",
  "bamboo-slice",
  "cheese-dash",
  "rocket-barrage",
]);

export function audienceView(f: PictureFrame, seat: "p1" | "p2") {
  switch (f.game) {
    case "splat-race":
      return {
        ...f.view,
        board: Uint8Array.from(f.view.board, Number),
        stamp: [],
        shares: { p1: f.view.cells.p1 / 1008, p2: f.view.cells.p2 / 1008 },
      };
    case "hammer-strike": {
      const v = f.view[seat];
      return { ...v, angle: v.angle ?? 0, struck: v.ownHit !== null, rivalHit: null };
    }
    case "fish-dash": {
      const v = f.view[seat];
      return { ...v, target: v.x };
    }
    case "castle-smash": {
      const v = f.view[seat];
      return { ...v, cannon: { ...v.cannon, held: false, power: 0, charge: 0, range: 0 } };
    }
    case "snow-fight":
      return { ...f.view, aim: null, pull: null, preview: [], last: null, yourTurn: false };
    case "cannon-duel":
      return {
        ...f.view,
        angle: null,
        power: null,
        marker: null,
        last: null,
        lastOwn: null,
        yourTurn: false,
      };
    case "flick-soccer":
      return { ...f.view, pull: null, myTurn: false };
    case "sling-puck":
      return { ...f.view, held: null, last: null, yourTurn: true };
    case "putt-shot":
    case "mini-golf":
    case "power-kick-golf":
      return {
        ...f.view,
        shot: null,
        pull: null,
        charge: null,
        holding: false,
        preview: [],
        history: [],
        last: null,
        yourTurn: false,
      };
    case "spot-kicks":
      return { ...f.view, mine: null, role: "kicker", history: [] };

    case "critter-stack":
    case "wobble-stack":
      return { ...f.view, hover: null, next: "cub", events: [] };
    case "beetle-ball":
    case "crown-chase":
    case "cop-and-robber":
      return { ...f.view, stick: { x: 0, y: 0 } };
    case "shield-fleet":
      return { ...f.view, aims: f.view.shields, telegraphs: { p1: null, p2: null } };
    case "flow-hoops":
      return seat === "p2" ? { ...f.view, you: seat, me: f.view.rival, rival: f.view.me } : f.view;
    default:
      if ("p1" in f.view) return f.view[seat];
      return seat === "p2" ? { ...f.view, you: seat } : f.view;
  }
}
export function arenaScore(f: PictureFrame, side: "p1" | "p2") {
  const own = side === "p1" ? "own" : "rival",
    me = side === "p1" ? "me" : "rival",
    you = side === "p1" ? "you" : "rival";
  switch (f.game) {
    case "splat-race":
      return [Math.round((f.view.cells[side] * 100) / 1008) + "%", tvText.painted];
    case "snow-fight":
      return [f.view.health[side], tvText.health];
    case "putt-shot":
    case "mini-golf":
    case "power-kick-golf":
      return [f.view.score[side], f.game === "putt-shot" ? tvText.strokes : tvText.pointsLabel];
    case "flick-soccer":
    case "spot-kicks":
      return [f.view.goals[side], tvText.goals];
    case "sling-puck":
      return [f.view.home[side], tvText.atHome];
    case "hammer-strike":
      return [f.view[side].totals[side], tvText.pointsLabel];
    case "flip-runner":
      return [Math.floor(f.view[side].distance / 40), tvText.metres];
    case "mole-pop":
      return [f.view[side].scores[side], tvText.pointsLabel];
    case "fish-dash":
      return [(f.view[side].distance / 10).toFixed(1), tvText.metres];
    case "timber-tap":
      return [f.view[side].chopped[side], tvText.chops];
    case "cab-dash":
      return [Math.floor(f.view[side].own.distance), tvText.metres];
    case "reel-race":
    case "castle-smash":
      return [f.view[side].points[side], tvText.pointsLabel];
    case "spike-flap":
    case "road-dodge":
      return [(f.view[side].survival[side] / 60).toFixed(1), tvText.seconds];
    case "hoop-flap":
      return [f.view[side].baskets[side], tvText.baskets];
    case "beat-match":
      return [f.view[side].points[side], tvText.pointsLabel];
    case "cup-toss":
      return [f.view.cupsLeft[side], tvText.cupsLeft];
    case "bullseye-bow":
    case "bag-toss":
      return [f.view.totals[side], tvText.pointsLabel];
    case "critter-stack":
    case "wobble-stack":
      return [f.view.dropped[side], tvText.drops];
    case "bamboo-slice":
      return [f.view.left[side], tvText.canesLeft];
    case "block-hop":
      return [f.view.pads[side].points, tvText.pointsLabel];
    case "wheelie":
      return [(f.view.bikes[side].held / 60).toFixed(1), tvText.seconds];
    case "flow-hoops":
      return [f.view[me].count, tvText.hoops];
    case "stampede":
      return [f.view.runners[side].cleared, tvText.cleared];
    case "court-hop":
      return [f.view.score[side], tvText.pointsLabel];
    case "cracking-ice":
      return [f.view.reach[side], tvText.tilesLeft];
    case "spike-grid":
      return [f.view.survived, tvText.waves];
    case "spinner-bowl": {
      const { x, y } = f.view[own];
      return [Math.max(0, f.view.radius - Math.hypot(x, y)).toFixed(1), tvText.toRim];
    }
    case "tank-duel":
      return [f.view[own].hp, tvText.health];
    case "shield-fleet":
    case "rocket-barrage":
      return [f.view.hits[side], tvText.hits];
    case "car-clash":
      return [f.view.hits[own], tvText.hits];
    case "crab-volley":
    case "table-tennis":
    case "blade-toss":
      return [f.view.points[side], tvText.pointsLabel];
    case "cop-and-robber":
      return [
        f.view.totals[you],
        (f.view.role === "cop") === (side === "p1") ? tvText.copCoins : tvText.thiefCoins,
      ];
    case "frog-flies":
      return [f.view.points[you], tvText.flies];
    case "crown-chase":
      return [(f.view.banked[you] / 60).toFixed(1), tvText.seconds];
    case "cheese-dash":
      return [f.view.scores[side], tvText.cheese];
    case "brick-rally":
    case "pinball-duel":
      return [f.view.points[own], tvText.pointsLabel];
    case "star-catcher":
      return [f.view[own].stars, tvText.stars];
    case "hoops-duel":
      return [f.view.baskets[side], tvText.baskets];
    case "ice-waddle":
      return [f.view.count[own], tvText.fish];
    case "beach-ball":
    case "beetle-ball":
      return [f.scores[side], tvText.roundsWon];
    case "rag-kick":
      return [f.scores[side], tvText.goals];
    default:
      return [f.scores[side], tvText.wins];
  }
}

export function paired(f: PictureFrame) {
  return "p1" in f.view || lanes.has(f.game);
}
export function progress(f: PictureFrame) {
  switch (f.game) {
    case "splat-race":
      return fill(tvText.secondsLeft, { n: Math.ceil(f.view.remaining / 60) });
    case "bag-toss":
      return fill(tvText.round, { n: f.view.round });
    case "spot-kicks":
      return fill(tvText.kick, { n: f.view.kickIndex + 1 });
    case "hammer-strike":
      return fill(tvText.swing, { n: f.view.p1.swing });
    case "putt-shot":
    case "mini-golf":
    case "power-kick-golf":
      return fill(tvText.hole, { n: f.view.holeNo });
    case "cop-and-robber":
      return fill(tvText.leg, { n: f.view.leg });
    case "bullseye-bow":
      return f.view.sudden ? tvText.suddenDeath : fill(tvText.end, { n: f.view.end });
    default:
      return fill(tvText.round, { n: f.round });
  }
}
export function locked(f: PictureFrame, side: "p1" | "p2") {
  if (f.game === "spot-kicks") return f.view.phase === "commit" && f.view.locked[side];
  if (f.game === "hammer-strike") return f.view[side].phase === "swinging" && f.view[side].struck;
  return false;
}
