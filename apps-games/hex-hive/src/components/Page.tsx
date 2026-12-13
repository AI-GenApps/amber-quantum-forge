import { Screen } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useApp } from "../app/AppContext";
import { ScreenHeader } from "./ScreenHeader";

/** A screen with a header and a centred column that grows on desktop widths. */
export function Page({
  name,
  title,
  children,
}: {
  name: string;
  title: string;
  children: ComponentChildren;
}) {
  const { router } = useApp();
  return (
    <Screen name={name} class="hh-screen">
      <ScreenHeader title={title} onBack={() => router.handleBack()} />
      <main class="hh-column">{children}</main>
    </Screen>
  );
}
