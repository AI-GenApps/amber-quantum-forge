import { notFound } from "next/navigation";
import { ARCADE_LEGAL_GAMES, arcadeLegalGame } from "../../games";
import { SupportContent } from "../../support-content";

export const dynamicParams = false;

export function generateStaticParams() {
  return ARCADE_LEGAL_GAMES.map((game) => ({ game: game.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ game: string }> }) {
  const game = arcadeLegalGame((await params).game);
  if (!game) return {};
  return { title: `Support · ${game.name}`, description: `Help and contact for ${game.name}.` };
}

export default async function ArcadeSupportPage({ params }: { params: Promise<{ game: string }> }) {
  const game = arcadeLegalGame((await params).game);
  if (!game) notFound();
  return <SupportContent game={game} />;
}
