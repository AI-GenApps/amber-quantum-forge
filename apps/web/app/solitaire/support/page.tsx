import { LegalPage, SOLITAIRE_APP_NAME, SupportEmail } from "../legal-page";

export const metadata = {
  title: `Support · ${SOLITAIRE_APP_NAME}`,
  description: `Help and contact for ${SOLITAIRE_APP_NAME}.`,
};

export default function SolitaireSupportPage() {
  return (
    <LegalPage title="Support" updated="2026-12-13">
      <p>
        Need help with {SOLITAIRE_APP_NAME}? Email <SupportEmail /> and tell us your device, the app
        version (Settings, then About) and what happened. We reply within two business days.
      </p>

      <h2>Common questions</h2>
      <ul>
        <li>
          <strong>Do I need an account?</strong> No. The whole game works offline with nothing to
          sign in to. Cloud save and the daily leaderboard sign you in as an anonymous guest the
          first time you use them.
        </li>
        <li>
          <strong>How do I keep my progress on another phone?</strong> Open Settings and choose Sign
          in with Apple or Sign in with Google under &quot;Save your profile&quot;. On the new
          device choose &quot;Already have a profile? Sign in&quot; and your cloud save is restored.
          We keep only your account id and the provider, never your email or name.
        </li>
        <li>
          <strong>Why did my progress not sync?</strong> Cloud save needs a network connection and
          only runs after you turn it on. The server never overwrites a newer cloud save blindly: if
          another device saved first, the app combines the two copies before saving.
        </li>
        <li>
          <strong>Why was my daily result not on the leaderboard?</strong> The server replays your
          moves on that day&apos;s deal and only accepts a legal winning game, once per variant per
          day. The daily deal changes at 00:00 UTC. A result submitted more than a day after the
          deal is not ranked. Playing offline never loses your result on your device.
        </li>
        <li>
          <strong>How do I change the look?</strong> Settings lets you pick the table, the card back
          and the card faces you have unlocked with stars.
        </li>
        <li>
          <strong>How do I delete my online data?</strong> Open Settings and choose Delete my online
          data. It removes your display name, your cloud save and your daily results. If you cannot
          open the app, email <SupportEmail /> with your display name. See the{" "}
          <a href="/solitaire/privacy">privacy policy</a> for details.
        </li>
      </ul>
    </LegalPage>
  );
}
