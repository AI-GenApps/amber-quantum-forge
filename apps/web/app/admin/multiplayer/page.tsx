import { parseInsightRange } from "@repo/api/match-insights";
import { redirect } from "next/navigation";
import { getAdminSession } from "../../../lib/admin-session";
import { MultiplayerView } from "./components/MultiplayerView";
import { loadMultiplayerInsights } from "./data";

export const dynamic = "force-dynamic";

export default async function MultiplayerPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string | string[] }>;
}) {
  // proxy.ts already sends visitors without an admin session to the sign-in page; checking again
  // here keeps this page closed even if the matcher ever changes.
  if (!(await getAdminSession())) redirect("/admin/sign-in?next=/admin/multiplayer");

  const range = parseInsightRange((await searchParams).range);
  const insights = await loadMultiplayerInsights(range);

  return <MultiplayerView range={range} insights={insights} />;
}
