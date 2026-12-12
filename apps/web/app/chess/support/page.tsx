import { CHESS_APP_NAME, LegalPage, SupportEmail } from "../legal-page";

export const metadata = {
  title: `Support · ${CHESS_APP_NAME}`,
  description: `Help and contact for ${CHESS_APP_NAME}.`,
};

export default function ChessSupportPage() {
  return (
    <LegalPage title="Support" updated="2026-12-12">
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
          <strong>How do I delete my online data?</strong> Email <SupportEmail /> with your
          nickname. See the <a href="/chess/privacy">privacy policy</a> for details.
        </li>
      </ul>
    </LegalPage>
  );
}
