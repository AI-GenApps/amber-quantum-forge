import type { ReactNode } from "react";

/** Store name; keep in step with `GAME_TITLE` in apps-games/crowd-cannon/src/brand.ts. */
export const GLIMMERHORN_APP_NAME = "Glimmerhorn";
export const GLIMMERHORN_PACKAGE = "com.zyberstudio.games.glimmerhorn";
export const GLIMMERHORN_DEVELOPER = "ZyberStudio";
/** The one place the public contact address lives for every Glimmerhorn page (open question: confirm it receives mail). */
const GLIMMERHORN_SUPPORT_EMAIL = "support@games.w3dev.app";

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12 text-[15px] leading-7 text-neutral-800">
      <p className="text-sm font-medium uppercase tracking-wide text-neutral-500">
        {GLIMMERHORN_APP_NAME}
      </p>
      <h1 className="mt-1 text-3xl font-semibold text-neutral-900">{title}</h1>
      {updated ? <p className="mt-1 text-sm text-neutral-500">Last updated: {updated}</p> : null}
      <div className="mt-8 space-y-4 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-neutral-900 [&_li]:ml-5 [&_li]:list-disc [&_a]:underline">
        {children}
      </div>
      <footer className="mt-12 border-t border-neutral-200 pt-6 text-sm text-neutral-500">
        <a className="underline" href="/glimmerhorn">
          Home
        </a>
        {" · "}
        <a className="underline" href="/glimmerhorn/privacy">
          Privacy policy
        </a>
        {" · "}
        <a className="underline" href="/glimmerhorn/support">
          Support
        </a>
        {" · "}
        <a className="underline" href="/glimmerhorn/delete-account">
          Delete account
        </a>
        {" · "}
        {GLIMMERHORN_DEVELOPER}
      </footer>
    </main>
  );
}

export function SupportEmail() {
  return <a href={`mailto:${GLIMMERHORN_SUPPORT_EMAIL}`}>{GLIMMERHORN_SUPPORT_EMAIL}</a>;
}
