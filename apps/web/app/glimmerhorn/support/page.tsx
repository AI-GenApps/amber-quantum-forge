import { GLIMMERHORN_APP_NAME, LegalPage, SupportEmail } from "../legal-page";

export const metadata = {
  title: `Support · ${GLIMMERHORN_APP_NAME}`,
  description: `Help and contact for ${GLIMMERHORN_APP_NAME}.`,
};

export default function GlimmerhornSupportPage() {
  return (
    <LegalPage title="Support" updated="2026-12-16">
      <p>
        Need help with {GLIMMERHORN_APP_NAME}? Email <SupportEmail /> and tell us your device, the
        app version and what happened. We reply within two business days.
      </p>

      <h2>Common questions</h2>
      <ul>
        <li>
          <strong>Do I need an account?</strong> No. The whole game works offline with nothing to
          sign in to. Cloud save and the daily leaderboard sign you in as an anonymous guest the
          first time you use them.
        </li>
        <li>
          <strong>How do I keep my progress on another phone?</strong> Open Settings, then Account,
          and choose Continue with Apple or Continue with Google under &quot;Save your
          progress&quot;. On the new device choose &quot;Already saved a profile? Sign in&quot; and
          your cloud save is restored. Progress of a guest profile you leave is not moved.
        </li>
        <li>
          <strong>Why did my progress not sync?</strong> Cloud save needs a network connection and
          only runs after you turn it on in Account. If this device and the cloud both changed, the
          game asks which save to keep; choose the one with the most progress.
        </li>
        <li>
          <strong>Why was my daily result not on the leaderboard?</strong> The server plays your
          recorded controls again on that day&apos;s challenge and only accepts a result that
          replays exactly, so a result from an edited or cheating client is refused. The daily
          challenge changes at 00:00 UTC, and your phone&apos;s date and time must be right. Playing
          offline never loses your result on your device.
        </li>
        <li>
          <strong>Are there purchases or ads?</strong> No. Coins and gems are earned by playing, and
          nothing in the game costs money.
        </li>
        <li>
          <strong>How do I delete my online data?</strong> Open Settings, then Account, then{" "}
          <strong>Delete account</strong>. It removes your cloud save and daily results. If you
          cannot open the app, email <SupportEmail /> and see{" "}
          <a href="/glimmerhorn/delete-account">Delete your account and data</a> and the{" "}
          <a href="/glimmerhorn/privacy">privacy policy</a>.
        </li>
      </ul>
    </LegalPage>
  );
}
