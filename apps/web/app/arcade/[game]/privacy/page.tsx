import { notFound } from "next/navigation";
import { ARCADE_LEGAL_GAMES, arcadeLegalGame } from "../../games";
import { PrivacyContent } from "../../privacy-content";

export const dynamicParams = false;

export function generateStaticParams() {
  return ARCADE_LEGAL_GAMES.map((game) => ({ game: game.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ game: string }> }) {
  const game = arcadeLegalGame((await params).game);
  if (!game) return {};
  return {
    title: `Privacy Policy · ${game.name}`,
    description: `How ${game.name} handles your data.`,
  };
}

export default async function ArcadePrivacyPage({ params }: { params: Promise<{ game: string }> }) {
  const game = arcadeLegalGame((await params).game);
  if (!game) notFound();
  return <PrivacyContent game={game} />;
}
