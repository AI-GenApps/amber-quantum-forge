import type { ReactNode } from "react";

export const LUDO_APP_NAME = "Ludo Vortex";
export const LUDO_DEVELOPER = "w3akhilesh";
export const LUDO_SUPPORT_EMAIL = "proakxira@gmail.com";
export const LUDO_BASE_PATH = "/ludo";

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
        {LUDO_APP_NAME}
      </p>
      <h1 className="mt-1 text-3xl font-semibold text-neutral-900">{title}</h1>
      {updated ? <p className="mt-1 text-sm text-neutral-500">Last updated: {updated}</p> : null}
      <div className="mt-8 space-y-4 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-neutral-900 [&_li]:ml-5 [&_li]:list-disc [&_a]:underline">
        {children}
      </div>
      <footer className="mt-12 border-t border-neutral-200 pt-6 text-sm text-neutral-500">
        <a className="underline" href="/ludo">
          Home
        </a>
        {" · "}
        <a className="underline" href="/ludo/privacy">
          Privacy policy
        </a>
        {" · "}
        <a className="underline" href="/ludo/support">
          Support
        </a>
        {" · "}
        <a className="underline" href="/ludo/delete-account">
          Delete account
        </a>
        {" · "}
        {LUDO_DEVELOPER}
      </footer>
    </main>
  );
}

export function SupportEmail() {
  return <a href={`mailto:${LUDO_SUPPORT_EMAIL}`}>{LUDO_SUPPORT_EMAIL}</a>;
}
