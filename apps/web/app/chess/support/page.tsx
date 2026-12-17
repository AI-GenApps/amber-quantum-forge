import { CHESS_APP_NAME, LegalPage, SupportEmail } from "../legal-page";

export const metadata = {
  title: `Support · ${CHESS_APP_NAME}`,
  description: `Help and contact for ${CHESS_APP_NAME}.`,
};

export default function ChessSupportPage() {
  return (
    <LegalPage title="Support" updated="2026-12-17">
      <p>
        Need help with {CHESS_APP_NAME}? Email <SupportEmail /> and tell us your device, the app
        version (Settings, then About) and what happened. We reply within two business days.
      </p>

      <h2>Common questions</h2>
      <ul>
        <li>
          <strong>Do I need an account?</strong> No. Offline modes need nothing. Online play signs
          you in as an anonymous guest and asks for a nickname.
        </li>
        <li>
          <strong>How do I keep my rating and games on another phone?</strong> Open Online and
          choose Sign in with Apple or Sign in with Google under &quot;Save your profile&quot;. On
          the new device, open Online and choose &quot;Already have a profile? Sign in&quot;. We
          keep only your account id and the provider, never your email or name. If the Apple ID or
          Google account already has a saved profile, the app offers to switch to it. The rating and
          games of the guest profile you leave are not moved.
        </li>
        <li>
          <strong>Who will I play in a quick match?</strong> Online matches may include AI opponents
          when no other player is available. They only appear in casual (unrated) games, never in
          rated games or private rooms.
        </li>
        <li>
          <strong>How do I play a friend?</strong> Open Online, choose Private room, and share the
          room code or invite link. Your friend opens Online and joins with the code.
        </li>
        <li>
          <strong>Why did my clock keep running?</strong> Online clocks run on the server, so they
          keep going if the app is closed or loses its connection. Reopen the app to reconnect to
          your game.
        </li>
        <li>
          <strong>How do I change the look?</strong> Settings lets you pick the app design (Studio
          or Classic), the colour theme, the board, the piece set and the app icon.
        </li>
        <li>
          <strong>How do I delete my online data?</strong> Open Settings and choose Delete my online
          profile. It removes your nickname, rating and online game history, and your opponents see
          &quot;Deleted player&quot;. If you cannot open the app, email <SupportEmail /> with your
          nickname. See the <a href="/chess/privacy">privacy policy</a> for details.
        </li>
      </ul>
    </LegalPage>
  );
}
