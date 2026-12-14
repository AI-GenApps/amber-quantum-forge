import type { VariantId } from "@web-games/solitaire-core";

export interface HowToSection {
  readonly heading: string;
  readonly points: readonly string[];
}

export interface HowToVariant {
  readonly goal: string;
  readonly sections: readonly HowToSection[];
  /** Cards for the little example: [suit, rank] with suit 0 clubs, 1 diamonds, 2 hearts, 3 spades. */
  readonly example: readonly (readonly [suit: number, rank: number])[];
  readonly exampleCaption: string;
}

export const HOWTO: Readonly<Record<VariantId, HowToVariant>> = {
  klondike: {
    goal: "Move all 52 cards onto the four foundations, each built up by suit from ace to king.",
    example: [
      [3, 8],
      [2, 7],
      [3, 6],
    ],
    exampleCaption: "Build down in alternating colours: a red 7 goes on a black 8.",
    sections: [
      {
        heading: "The table",
        points: [
          "Seven columns hold face-down cards with the top card face up.",
          "The stock turns over one or three cards at a time onto the waste. The top waste card can be played.",
          "A number on the stock shows how many cards are left, and how many redeals if they are limited.",
          "When the stock runs out, tap its empty outline to turn the waste back over.",
        ],
      },
      {
        heading: "Moving cards",
        points: [
          "Columns build down in alternating colours. Any face-up run moves as one.",
          "Only a king, or a run that starts with a king, may fill an empty column.",
          "Foundations build up by suit from the ace. You may bring a card back down from a foundation.",
          "Moving the last face-up card off a column turns the next one over.",
        ],
      },
      {
        heading: "Scoring and stars",
        points: [
          "Score is for fun and never changes your stars.",
          "A win without hints earns 3 stars, one or two hints 2 stars, three or more 1 star.",
        ],
      },
    ],
  },
  spider: {
    goal: "Build eight runs from king down to ace in a single suit. Each finished run leaves the table.",
    example: [
      [3, 9],
      [3, 8],
      [3, 7],
    ],
    exampleCaption: "Build down by rank. Only a run of one suit moves as a group.",
    sections: [
      {
        heading: "The table",
        points: [
          "Ten columns hold face-down cards with the top card face up.",
          "The stock holds five rows. Tap it to deal one card onto every column. The number on it is how many deals are left.",
          "When the only moves left just shuffle cards sideways, dealing from the stock is usually the right play. The game will say so.",
          "You cannot deal while a column is empty, so fill every column first.",
        ],
      },
      {
        heading: "Moving cards",
        points: [
          "A card may go on any card one rank higher, whatever its suit.",
          "Only a descending run of the same suit moves together.",
          "Any card or run may go into an empty column.",
          "A finished king-to-ace run of one suit is removed automatically.",
        ],
      },
      {
        heading: "Difficulty",
        points: [
          "One suit is the gentlest. Two suits asks for planning. Four suits is a real test.",
          "Winnable deals are proven by the solver; random deals may not be.",
        ],
      },
    ],
  },
  freecell: {
    goal: "Move all 52 cards onto the four foundations, each built up by suit from ace to king.",
    example: [
      [0, 9],
      [1, 8],
      [3, 7],
    ],
    exampleCaption: "All cards are face up. Build down in alternating colours.",
    sections: [
      {
        heading: "The table",
        points: [
          "Eight columns, all face up. Four free cells each hold one card.",
          "Every deal is checked by the solver and can be won.",
        ],
      },
      {
        heading: "Moving cards",
        points: [
          "Columns build down in alternating colours.",
          "Park a card in a free cell to uncover another. Empty cells and columns let you move longer runs.",
          "You may move several cards at once if you have enough free cells and empty columns to carry them.",
          "Any card or run may fill an empty column.",
        ],
      },
      {
        heading: "Tips",
        points: [
          "Keep free cells empty as long as you can.",
          "Empty a column early: it is worth more than a free cell.",
        ],
      },
    ],
  },
};

export const CONTROLS: readonly HowToSection[] = [
  {
    heading: "Controls",
    points: [
      "Drag a card or a run onto where it should go. Illegal drops snap back.",
      "Tap a card to move it to the best place. Double-tap to send it to a foundation.",
      "Tap the stock to draw or deal. Undo, redo and hint sit under the table.",
      "If no move makes progress, a prompt offers the stock, undo or a new deal. Close it and play on if you disagree.",
      "Keyboard: arrow keys move the cursor, Enter picks up and places, Space moves a card for you, U undo, R redo, H hint, F finish.",
    ],
  },
];
