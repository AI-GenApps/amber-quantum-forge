/** Conventional pip layouts for ranks 2 to 10 on the 100 x 140 card grid. */
export interface Pip {
  readonly x: number;
  readonly y: number;
  readonly flip: boolean;
}

export const PIP_SIZE = 16;
const LEFT = 33;
const MID = 50;
const RIGHT = 67;
const TOP = 49;
const BOTTOM = 95;
const CENTRE = (TOP + BOTTOM) / 2;

const row = (t: number): number => TOP + (BOTTOM - TOP) * t;

const pip = (x: number, y: number): Pip => ({ x, y, flip: y > CENTRE });

export const pipLayout = (rank: number): readonly Pip[] => {
  switch (rank) {
    case 2:
      return [pip(MID, TOP), pip(MID, BOTTOM)];
    case 3:
      return [pip(MID, TOP), pip(MID, CENTRE), pip(MID, BOTTOM)];
    case 4:
      return [pip(LEFT, TOP), pip(RIGHT, TOP), pip(LEFT, BOTTOM), pip(RIGHT, BOTTOM)];
    case 5:
      return [...pipLayout(4), pip(MID, CENTRE)];
    case 6:
      return [
        pip(LEFT, TOP),
        pip(RIGHT, TOP),
        pip(LEFT, CENTRE),
        pip(RIGHT, CENTRE),
        pip(LEFT, BOTTOM),
        pip(RIGHT, BOTTOM),
      ];
    case 7:
      return [...pipLayout(6), pip(MID, row(0.25))];
    case 8:
      return [...pipLayout(6), pip(MID, row(0.25)), pip(MID, row(0.75))];
    case 9:
      return [
        pip(LEFT, row(0)),
        pip(RIGHT, row(0)),
        pip(LEFT, row(1 / 3)),
        pip(RIGHT, row(1 / 3)),
        pip(LEFT, row(2 / 3)),
        pip(RIGHT, row(2 / 3)),
        pip(LEFT, row(1)),
        pip(RIGHT, row(1)),
        pip(MID, CENTRE),
      ];
    case 10:
      return [
        pip(LEFT, row(0)),
        pip(RIGHT, row(0)),
        pip(LEFT, row(1 / 3)),
        pip(RIGHT, row(1 / 3)),
        pip(LEFT, row(2 / 3)),
        pip(RIGHT, row(2 / 3)),
        pip(LEFT, row(1)),
        pip(RIGHT, row(1)),
        pip(MID, row(1 / 6)),
        pip(MID, row(5 / 6)),
      ];
    default:
      return [];
  }
};
