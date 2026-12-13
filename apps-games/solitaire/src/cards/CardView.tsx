import { memo } from "preact/compat";
import { CardBackArt } from "./CardBack";
import { CardFaceArt } from "./CardFace";

export interface CardViewProps {
  readonly card: number;
  readonly faceUp: boolean;
  readonly back: string;
  readonly largeIndex: boolean;
}

/** One card's art, face or back, sized by its parent box. */
export const CardView = memo(function CardView({ card, faceUp, back, largeIndex }: CardViewProps) {
  return faceUp ? (
    <CardFaceArt card={card} largeIndex={largeIndex} />
  ) : (
    <CardBackArt design={back} />
  );
});
